import { Temporal } from 'temporal-polyfill';

import { ServerHealthCode, ServerHealthListener, ServerHealthStatus } from 'src/app/shared/definitions/serverHealth.definitions';
import { ServerHealth } from 'src/app/shared/models/serverHealth/serverHealth.models';
import { TryGetResult } from 'src/app/shared/models/common/tryGetResult.models';
import { DataAccessService } from 'src/app/shared/services/dataAccess.service';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { ErrorUtils } from 'src/app/shared/utils/error.utils';
import { HttpRequestCanceller } from 'src/app/shared/utils/httpRequestCanceller.utils';
import { RequestUtils } from 'src/app/shared/utils/request.utils';

/**
 * Sigue el estado de salud del servidor: lo comprueba cada cierto tiempo y avisa a quien escucha cuando cambia.
 *
 * Además adelanta la comprobación cuando hay indicios de que algo ha cambiado: el navegador pierde o recupera la red, o
 * llegan varias llamadas al API seguidas que fallan por no poder contactar con él. Así se sabe si los fallos de las
 * llamadas vienen de que el servidor no responde.
 */
export class ServerHealthMonitor {
	//#region PRIVATE CONSTANTS

	/**
	 * Códigos HTTP que indican que no se ha podido contactar con el servidor, y no que el servidor haya respondido con un error:
	 * 0 (la llamada no obtuvo respuesta), 408 (tiempo agotado), 502 (pasarela no válida), 503 (servicio no disponible) y 504 (tiempo agotado en la pasarela).
	 */
	private static readonly _COMMUNICATION_ERROR_STATUSES: number[] = [0, 408, 502, 503, 504];

	/** Llamadas seguidas que fallan por no poder contactar con el servidor, a partir de las cuales se comprueba al momento su estado. */
	private static readonly _COMMUNICATION_ERRORS_THRESHOLD: number = 5;

	/** Milisegundos entre una comprobación y la siguiente. */
	private static readonly _POLLING_MS: number = 30000;

	/** Primer código HTTP de los errores del servidor (5xx). */
	private static readonly _SERVER_ERROR_MIN_STATUS: number = 500;

	//#endregion PRIVATE CONSTANTS

	//#region PRIVATE STATIC PROPERTIES

	/** Corta la comprobación en curso cuando llega una nueva: solo hay una pendiente a la vez. */
	private static readonly _Canceller: HttpRequestCanceller = new HttpRequestCanceller();

	/** Código del último resultado; `null` si no hay respuesta del servidor. */
	private static _Code: ServerHealthCode | null = null;

	/** Llamadas seguidas que han fallado por no poder contactar con el servidor. */
	private static _CommunicationErrors: number = 0;

	/** Acceso al API; `null` mientras el monitor no está en marcha. */
	private static _DataAccess: DataAccessService | null = null;

	/** Identificador del temporizador de las comprobaciones periódicas; `null` si no está en marcha. */
	private static _IntervalId: number | null = null;

	/** Cuándo terminó la última comprobación; `null` si todavía no ha terminado ninguna. */
	private static _LastCheck: Temporal.ZonedDateTime | null = null;

	/** Quienes quieren saber cuándo cambia el estado. */
	private static _Listeners: ServerHealthListener[] = [];

	/** Estado actual del servidor. Hasta la primera respuesta no se sabe cómo está, así que se da por sin conexión. */
	private static _Status: ServerHealthStatus = ServerHealthStatus.DISCONNECTED;

	/** Se llama cuando el navegador recupera la red: comprueba el servidor al momento. */
	private static readonly _OnlineListener: () => void = (): void => {
		ServerHealthMonitor.checkInBackground();
	};

	/** Se llama cuando el navegador pierde la red: sin red no se puede contactar con el servidor. */
	private static readonly _OfflineListener: () => void = (): void => {
		ServerHealthMonitor.setResult(ServerHealthStatus.DISCONNECTED, null);
	};

	//#endregion PRIVATE STATIC PROPERTIES

	//#region PUBLIC STATIC METHODS

	/**
	 * Pide que se avise cuando cambie el estado del servidor o termine una comprobación.
	 * @param listener Función a la que se avisa.
	 */
	public static AddListener(listener: ServerHealthListener): void {
		ServerHealthMonitor._Listeners.push(listener);
	}

	/**
	 * Devuelve el código del último resultado.
	 * @returns El código, o `null` si el servidor no ha respondido a la última comprobación.
	 */
	public static GetCode(): ServerHealthCode | null {
		return ServerHealthMonitor._Code;
	}

	/**
	 * Devuelve cuándo terminó la última comprobación.
	 * @returns La fecha, o `null` si todavía no ha terminado ninguna.
	 */
	public static GetLastCheck(): Temporal.ZonedDateTime | null {
		return ServerHealthMonitor._LastCheck;
	}

	/**
	 * Devuelve el estado actual del servidor.
	 * @returns El estado; `DISCONNECTED` mientras no se sabe cómo está.
	 */
	public static GetStatus(): ServerHealthStatus {
		return ServerHealthMonitor._Status;
	}

	/**
	 * Indica si el fallo de una llamada al API se debe al servidor y no a la propia llamada: no se ha podido contactar con
	 * él o, estando el servidor mal, ha respondido con un error suyo (5xx).
	 * @param statusCode Código HTTP del fallo (0 si la llamada ni siquiera ha obtenido respuesta).
	 * @returns `true` si la causa es el servidor.
	 */
	public static IsServerFailure(statusCode: number): boolean {
		const isServerError: boolean = statusCode >= ServerHealthMonitor._SERVER_ERROR_MIN_STATUS;

		return (
			ServerHealthMonitor._COMMUNICATION_ERROR_STATUSES.includes(statusCode) ||
			(isServerError && ServerHealthMonitor._Status !== ServerHealthStatus.HEALTHY)
		);
	}

	/**
	 * Avisa de que una llamada al API ha fallado. Si el fallo indica que no se ha podido contactar con el servidor y se
	 * repite varias veces seguidas, se comprueba al momento su estado en vez de esperar a la siguiente comprobación.
	 * @param statusCode Código HTTP del fallo (0 si la llamada ni siquiera ha obtenido respuesta).
	 */
	public static NotifyHttpError(statusCode: number): void {
		if (
			!CheckUtils.IsNull(ServerHealthMonitor._DataAccess) &&
			ServerHealthMonitor._COMMUNICATION_ERROR_STATUSES.includes(statusCode)
		) {
			ServerHealthMonitor._CommunicationErrors++;

			if (ServerHealthMonitor._CommunicationErrors >= ServerHealthMonitor._COMMUNICATION_ERRORS_THRESHOLD) {
				ServerHealthMonitor._CommunicationErrors = 0;
				ServerHealthMonitor.checkInBackground();
			} else {
				// Todavía no son suficientes para dudar del servidor
			}
		} else {
			// El servidor sí ha respondido (aunque sea con un error), o el monitor no está en marcha
		}
	}

	/**
	 * Deja de avisar a quien se había apuntado.
	 * @param listener Función que se había pasado a `AddListener`.
	 */
	public static RemoveListener(listener: ServerHealthListener): void {
		ServerHealthMonitor._Listeners = ServerHealthMonitor._Listeners.filter(
			(item: ServerHealthListener): boolean => item !== listener
		);
	}

	/**
	 * Pone el monitor en marcha: comprueba el servidor al momento y después cada cierto tiempo.
	 * @param dataAccess Acceso al API.
	 */
	public static Start(dataAccess: DataAccessService): void {
		if (CheckUtils.IsNull(ServerHealthMonitor._DataAccess)) {
			ServerHealthMonitor._DataAccess = dataAccess;
			window.addEventListener('online', ServerHealthMonitor._OnlineListener);
			window.addEventListener('offline', ServerHealthMonitor._OfflineListener);
			ServerHealthMonitor._IntervalId = window.setInterval((): void => {
				ServerHealthMonitor.checkInBackground();
			}, ServerHealthMonitor._POLLING_MS);
			ServerHealthMonitor.checkInBackground();
		} else {
			console.warn('ServerHealthMonitor.Start() => el monitor ya está en marcha');
		}
	}

	/** Para el monitor: deja de comprobar y de escuchar la red, y descarta la comprobación en curso. */
	public static Stop(): void {
		window.removeEventListener('online', ServerHealthMonitor._OnlineListener);
		window.removeEventListener('offline', ServerHealthMonitor._OfflineListener);

		if (!CheckUtils.IsNull(ServerHealthMonitor._IntervalId)) {
			window.clearInterval(ServerHealthMonitor._IntervalId);
			ServerHealthMonitor._IntervalId = null;
		} else {
			// No había temporizador
		}

		ServerHealthMonitor._Canceller.Cancel();
		ServerHealthMonitor._CommunicationErrors = 0;
		ServerHealthMonitor._DataAccess = null;
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PRIVATE STATIC METHODS

	/** Comprueba el servidor sin esperar el resultado: quien llama no depende de él. */
	private static checkInBackground(): void {
		ServerHealthMonitor.check().catch((error: unknown): void => {
			console.warn(`ServerHealthMonitor.checkInBackground() => ${ErrorUtils.GetMessage(error)}`);
		});
	}

	/** Pregunta al servidor por su salud y guarda el resultado. Si había otra pregunta pendiente, la cancela. */
	private static async check(): Promise<void> {
		const dataAccess: DataAccessService | null = ServerHealthMonitor._DataAccess;

		if (!CheckUtils.IsNull(dataAccess)) {
			ServerHealthMonitor._Canceller.Cancel();

			try {
				const result: TryGetResult<ServerHealth> = await RequestUtils.AwaitRequest(
					dataAccess.ServerHealth.GetHealth(),
					ServerHealthMonitor._Canceller
				);

				if (result.Success) {
					ServerHealthMonitor._CommunicationErrors = 0;
					const health: ServerHealth = result.Result as ServerHealth;

					ServerHealthMonitor.setResult(health.Status, health.Code);
				} else {
					// Cancelada por una comprobación más reciente: la que la cancela guardará su resultado
				}
			} catch (error) {
				console.warn(`ServerHealthMonitor.check() => ${ErrorUtils.GetMessage(error)}`);
				ServerHealthMonitor.setResult(ServerHealthStatus.DISCONNECTED, null);
			}
		} else {
			console.warn('ServerHealthMonitor.check() => el monitor no está en marcha');
		}
	}

	/** Guarda el resultado de una comprobación y avisa a quien escucha. */
	private static setResult(status: ServerHealthStatus, code: ServerHealthCode | null): void {
		ServerHealthMonitor._Code = code;
		ServerHealthMonitor._LastCheck = Temporal.Now.zonedDateTimeISO();
		ServerHealthMonitor._Status = status;

		for (const listener of ServerHealthMonitor._Listeners) {
			listener();
		}
	}

	//#endregion PRIVATE STATIC METHODS
}

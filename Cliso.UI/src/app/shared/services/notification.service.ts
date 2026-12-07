import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import {
	NOTIFICATION_DURATION_MS,
	NOTIFICATION_PANEL_CLASS,
	NotificationLevel
} from 'src/app/shared/definitions/notifications.definitions';
import { ServerHealthListener, ServerHealthStatus } from 'src/app/shared/definitions/serverHealth.definitions';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { ServerHealthMonitor } from 'src/app/shared/utils/serverHealth/serverHealthMonitor.utils';

/**
 * Avisa al usuario con un toast arriba y en el centro, de un color según su nivel. Un aviso nuevo sustituye al que
 * hubiera en pantalla.
 *
 * Uso: `this._Notification.Send('No se ha podido guardar', NotificationLevel.DANGER);`
 *
 * Si el fallo viene de una llamada al API, se usa `SendApiError`: cuando la causa es el servidor, avisa de que el
 * servidor falla en lugar de dar el error de la llamada.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
	//#region PRIVATE CONSTANTS

	/** Identificador del aviso de servidor sin conexión. */
	private static readonly _SERVER_DISCONNECTED_ID: string = 'server-disconnected';

	/** Identificador del aviso de servidor con problemas. */
	private static readonly _SERVER_UNHEALTHY_ID: string = 'server-unhealthy';

	//#endregion PRIVATE CONSTANTS

	//#region PRIVATE PROPERTIES

	/** Identificador del aviso que está en pantalla; `null` si no hay ninguno o no tiene identificador. */
	private _CurrentId: string | null = null;

	/** Hasta cuándo (milisegundos desde 1970) sigue en pantalla el aviso actual. */
	private _CurrentUntil: number = 0;

	/** Estado del servidor del que ya se ha avisado; `null` si el servidor estaba bien (o no se sabía). */
	private _NotifiedServerStatus: ServerHealthStatus | null = null;

	/** Función con la que se escucha al monitor; se guarda para poder dejar de escucharlo. */
	private readonly _ServerListener: ServerHealthListener = (): void => {
		this.onServerHealthChanged();
	};

	/** Servicio de avisos de Angular Material. */
	private readonly _SnackBar: MatSnackBar;

	/** Pantallas que han pedido avisos del servidor y aún no los han dejado: mientras haya alguna, se sigue escuchando. */
	private _Watchers: number = 0;

	//#endregion PRIVATE PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param snackBar Servicio de avisos de Angular Material.
	 */
	constructor(snackBar: MatSnackBar) {
		this._SnackBar = snackBar;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	/**
	 * Muestra un aviso.
	 * @param message Texto del aviso.
	 * @param level Nivel del aviso, que decide su color. Los de peligro se anuncian con prioridad a los lectores de pantalla.
	 * @param id Identificador del aviso: si el que está en pantalla tiene el mismo, no se vuelve a mostrar. `null` si no lo necesita.
	 */
	public Send(message: string, level: NotificationLevel, id: string | null = null): void {
		if (!CheckUtils.IsNull(id) && id === this._CurrentId && Date.now() < this._CurrentUntil) {
			// Ya está en pantalla: no se repite ni se reinicia su tiempo
		} else {
			this._CurrentId = id;
			this._CurrentUntil = Date.now() + NOTIFICATION_DURATION_MS;
			this._SnackBar.open(message, STRING_UNDEFINED, {
				duration: NOTIFICATION_DURATION_MS,
				horizontalPosition: 'center',
				panelClass: [NOTIFICATION_PANEL_CLASS, NOTIFICATION_PANEL_CLASS + '-' + level],
				politeness: level === NotificationLevel.DANGER ? 'assertive' : 'polite',
				verticalPosition: 'top'
			});
		}
	}

	/**
	 * Avisa del fallo de una llamada al API. Si el fallo se debe a que el servidor no responde o tiene problemas, no
	 * muestra el mensaje de la llamada y avisa de lo que le pasa al servidor (sin repetir el aviso si ya está en pantalla).
	 * @param error Error que ha lanzado la llamada.
	 * @param message Texto del aviso cuando el fallo no es del servidor.
	 * @param level Nivel de ese aviso.
	 */
	public SendApiError(error: unknown, message: string, level: NotificationLevel): void {
		if (error instanceof HttpErrorResponse && ServerHealthMonitor.IsServerFailure(error.status)) {
			this.sendServerAlert(ServerHealthMonitor.GetStatus());
		} else {
			this.Send(message, level);
		}
	}

	/** Deja de avisar de los problemas del servidor: quien llamó a `WatchServer` lo llama al destruirse. */
	public UnwatchServer(): void {
		this._Watchers = Math.max(0, this._Watchers - 1);

		if (this._Watchers === 0) {
			ServerHealthMonitor.RemoveListener(this._ServerListener);
			this._NotifiedServerStatus = null;
		} else {
			// Otra pantalla sigue necesitando los avisos (al navegar, la nueva se crea antes de destruir la anterior)
		}
	}

	/**
	 * Empieza a avisar cuando el servidor deja de estar bien, aunque el usuario no haga ninguna llamada. Avisa una vez
	 * por cada empeoramiento, no en cada comprobación.
	 */
	public WatchServer(): void {
		this._Watchers++;

		if (this._Watchers === 1) {
			ServerHealthMonitor.AddListener(this._ServerListener);
		} else {
			// Ya se está escuchando por otra pantalla
		}

		if (!CheckUtils.IsNull(ServerHealthMonitor.GetLastCheck())) {
			// Ya hay un resultado (la comprobación terminó antes de empezar a escuchar): se avisa sin esperar a la siguiente
			this.onServerHealthChanged();
		} else {
			// Todavía no ha respondido ninguna comprobación: el aviso llegará con la primera
		}
	}

	//#endregion PUBLIC METHODS

	//#region PRIVATE METHODS

	/** Reacciona a una comprobación del servidor: avisa si ha empeorado y reinicia el aviso cuando se recupera. */
	private onServerHealthChanged(): void {
		const status: ServerHealthStatus = ServerHealthMonitor.GetStatus();

		if (status === ServerHealthStatus.HEALTHY) {
			this._NotifiedServerStatus = null;
		} else if (status !== this._NotifiedServerStatus) {
			this._NotifiedServerStatus = status;
			this.sendServerAlert(status);
		} else {
			// Ya se avisó de este estado: no se repite en cada comprobación
		}
	}

	/**
	 * Muestra el aviso de que el servidor falla.
	 * @param status Estado conocido del servidor. Si todavía figura como correcto (aún no se ha detectado), se avisa de que no responde.
	 */
	private sendServerAlert(status: ServerHealthStatus): void {
		if (status === ServerHealthStatus.UNHEALTHY) {
			this.Send(
				LanguageManager.GetText('WEB_SERVER_UNHEALTHY_ALERT'),
				NotificationLevel.WARNING,
				NotificationService._SERVER_UNHEALTHY_ID
			);
		} else {
			this.Send(
				LanguageManager.GetText('WEB_SERVER_DISCONNECTED_ALERT'),
				NotificationLevel.DANGER,
				NotificationService._SERVER_DISCONNECTED_ID
			);
		}
	}

	//#endregion PRIVATE METHODS
}

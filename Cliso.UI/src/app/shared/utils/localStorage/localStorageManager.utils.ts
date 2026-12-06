import { LanguageCode } from 'src/app/shared/definitions/language.definitions';
import {
	LAST_BIM_MODEL_CONFIGURATION,
	LAST_BIM_MODEL_USER_ID,
	LOGIN_LANGUAGE
} from 'src/app/shared/definitions/localStorage.definitions';
import { BimModelViewerConfiguration } from 'src/app/shared/models/bimModelViewer/bimModelViewerConfiguration.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { ErrorUtils } from 'src/app/shared/utils/error.utils';
import { LoggedUserManager } from 'src/app/shared/utils/session/loggedUserManager.utils';

/** Guarda en el almacenamiento local del navegador lo que hay que recordar entre recargas de la página, sin cifrar. */
export class LocalStorageManager {
	//#region PUBLIC STATIC METHODS

	/** Borra la configuración guardada del último modelo BIM abierto y el usuario al que pertenecía. */
	public static ClearLastBimModelConfiguration(): void {
		try {
			window.localStorage.removeItem(LAST_BIM_MODEL_CONFIGURATION);
			window.localStorage.removeItem(LAST_BIM_MODEL_USER_ID);
		} catch (error) {
			console.warn(`LocalStorageManager.ClearLastBimModelConfiguration() => ${ErrorUtils.GetMessage(error)}`);
		}
	}

	/**
	 * Recupera la configuración del último modelo BIM abierto por el usuario de la sesión. Si la guardó otro usuario, no la
	 * devuelve y la borra.
	 * @returns La configuración guardada, o `null` si no hay ninguna, no es válida o es de otro usuario.
	 */
	public static GetLastBimModelConfiguration(): BimModelViewerConfiguration | null {
		let result: BimModelViewerConfiguration | null = null;

		try {
			const json: string | null = window.localStorage.getItem(LAST_BIM_MODEL_CONFIGURATION);
			const userId: string | null = window.localStorage.getItem(LAST_BIM_MODEL_USER_ID);

			if (CheckUtils.IsNull(json)) {
				// No hay nada guardado
			} else if (userId !== String(LoggedUserManager.GetUserId())) {
				// Lo guardó otro usuario (o no se sabe de quién): no se le ofrece a este
				LocalStorageManager.ClearLastBimModelConfiguration();
			} else {
				result = BimModelViewerConfiguration.Convert(JSON.parse(json) as Partial<BimModelViewerConfiguration>);
			}
		} catch (error) {
			console.warn(`LocalStorageManager.GetLastBimModelConfiguration() => ${ErrorUtils.GetMessage(error)}`);
		}

		return result;
	}

	/**
	 * Recupera el idioma elegido en el inicio de sesión.
	 * @returns El idioma guardado, o `null` si no hay ninguno o no es uno de los admitidos.
	 */
	public static GetLoginLanguage(): LanguageCode | null {
		let result: LanguageCode | null = null;

		try {
			const text: string | null = window.localStorage.getItem(LOGIN_LANGUAGE);

			for (const code of Object.values(LanguageCode)) {
				if (code === text) {
					result = code;
				} else {
					// No es este idioma
				}
			}
		} catch (error) {
			console.warn(`LocalStorageManager.GetLoginLanguage() => ${ErrorUtils.GetMessage(error)}`);
		}

		return result;
	}

	/**
	 * Guarda la configuración del modelo BIM abierto, junto con el usuario de la sesión, para poder recuperarla si se recarga
	 * la página sin ofrecérsela a otro usuario.
	 * @param configuration Configuración del visor.
	 */
	public static SetLastBimModelConfiguration(configuration: BimModelViewerConfiguration): void {
		try {
			window.localStorage.setItem(LAST_BIM_MODEL_CONFIGURATION, JSON.stringify(configuration));
			window.localStorage.setItem(LAST_BIM_MODEL_USER_ID, String(LoggedUserManager.GetUserId()));
		} catch (error) {
			console.warn(`LocalStorageManager.SetLastBimModelConfiguration() => ${ErrorUtils.GetMessage(error)}`);
		}
	}

	/**
	 * Guarda el idioma elegido en el inicio de sesión, para ofrecerlo la próxima vez.
	 * @param code Código del idioma.
	 */
	public static SetLoginLanguage(code: LanguageCode): void {
		try {
			window.localStorage.setItem(LOGIN_LANGUAGE, code);
		} catch (error) {
			console.warn(`LocalStorageManager.SetLoginLanguage() => ${ErrorUtils.GetMessage(error)}`);
		}
	}

	//#endregion PUBLIC STATIC METHODS
}

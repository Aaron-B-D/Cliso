import { ApplicationSettingsParameterBase } from 'src/app/shared/models/applicationSettings/applicationSettingsParameterBase.models';
import { BimModelsDirectorySettingsParameter } from 'src/app/shared/models/applicationSettings/bimModelsDirectorySettingsParameter.models';
import { BimModelMaxFileSizeSettingsParameter } from 'src/app/shared/models/applicationSettings/bimModelMaxFileSizeSettingsParameter.models';
import { BimModelsRefreshIntervalSettingsParameter } from 'src/app/shared/models/applicationSettings/bimModelsRefreshIntervalSettingsParameter.models';
import { LanguageSettingsParameter } from 'src/app/shared/models/applicationSettings/languageSettingsParameter.models';
import { SessionTimeoutSettingsParameter } from 'src/app/shared/models/applicationSettings/sessionTimeoutSettingsParameter.models';
import {
	ApplicationSettingsDefault,
	ApplicationSettingsParameter
} from 'src/app/shared/definitions/applicationSettings.definitions';
import { LanguageCode } from 'src/app/shared/definitions/language.definitions';
import { ApplicationSettingsUtils } from 'src/app/shared/utils/applicationSettings/applicationSettings.utils';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/**
 * Guarda los parámetros de la aplicación. Arranca con los valores por defecto de `ApplicationSettingsUtils` y se
 * actualiza con `SetParameters` cuando se recuperan del API.
 */
export class ApplicationSettingsManager {
	//#region PRIVATE CONSTANTS

	/** Carpeta de los modelos BIM que se usa si no se encuentra el parámetro. */
	private static readonly _DEFAULT_BIM_MODELS_DIRECTORY: string = 'data/models';

	/** Intervalo (en milisegundos) de comprobación de modelos BIM nuevos que se usa si no se encuentra el parámetro. */
	private static readonly _DEFAULT_BIM_MODELS_REFRESH_INTERVAL: number = 30000;

	/** Tamaño máximo (en megabytes) del fichero de un modelo BIM que se usa si no se encuentra el parámetro. */
	private static readonly _DEFAULT_BIM_MODEL_MAX_FILE_SIZE_MEGABYTES: number = 10240;

	//#endregion PRIVATE CONSTANTS

	//#region PRIVATE STATIC PROPERTIES

	/** Un parámetro por cada valor de `ApplicationSettingsParameter`. */
	private static _Parameters: ApplicationSettingsParameterBase[] = ApplicationSettingsManager.createDefaults();

	//#endregion PRIVATE STATIC PROPERTIES

	//#region PUBLIC STATIC METHODS

	/**
	 * Devuelve el tamaño máximo, en megabytes, del fichero IFC de un modelo BIM.
	 * @returns El tamaño en megabytes; el de por defecto si no se encuentra el parámetro.
	 */
	public static GetBimModelMaxFileSizeMegabytes(): number {
		let result: number = ApplicationSettingsManager._DEFAULT_BIM_MODEL_MAX_FILE_SIZE_MEGABYTES;
		const parameter: ApplicationSettingsParameterBase | null = ApplicationSettingsManager.GetParameter(
			ApplicationSettingsParameter.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES
		);

		if (parameter instanceof BimModelMaxFileSizeSettingsParameter) {
			result = parameter.GetValue();
		} else {
			console.warn('ApplicationSettingsManager.GetBimModelMaxFileSizeMegabytes() => no se encuentra el parámetro');
		}

		return result;
	}

	/**
	 * Devuelve la carpeta donde el API guarda los ficheros IFC de los modelos BIM.
	 * @returns La carpeta; la de por defecto si no se encuentra el parámetro.
	 */
	public static GetBimModelsDirectory(): string {
		let result: string = ApplicationSettingsManager._DEFAULT_BIM_MODELS_DIRECTORY;
		const parameter: ApplicationSettingsParameterBase | null = ApplicationSettingsManager.GetParameter(
			ApplicationSettingsParameter.BIM_MODELS_DIRECTORY
		);

		if (parameter instanceof BimModelsDirectorySettingsParameter) {
			result = parameter.GetValue();
		} else {
			console.warn('ApplicationSettingsManager.GetBimModelsDirectory() => no se encuentra el parámetro');
		}

		return result;
	}

	/**
	 * Devuelve cada cuántos milisegundos se comprueba si hay modelos BIM nuevos.
	 * @returns El intervalo en milisegundos; el de por defecto si no se encuentra el parámetro.
	 */
	public static GetBimModelsRefreshInterval(): number {
		let result: number = ApplicationSettingsManager._DEFAULT_BIM_MODELS_REFRESH_INTERVAL;
		const parameter: ApplicationSettingsParameterBase | null = ApplicationSettingsManager.GetParameter(
			ApplicationSettingsParameter.BIM_MODELS_REFRESH_INTERVAL
		);

		if (parameter instanceof BimModelsRefreshIntervalSettingsParameter) {
			result = parameter.GetValue();
		} else {
			console.warn('ApplicationSettingsManager.GetBimModelsRefreshInterval() => no se encuentra el parámetro');
		}

		return result;
	}

	/**
	 * Devuelve el código del idioma de la aplicación.
	 * @returns El código del idioma; castellano si no se encuentra el parámetro.
	 */
	public static GetLanguage(): LanguageCode {
		let result: LanguageCode = LanguageCode.ES_ES;
		const parameter: ApplicationSettingsParameterBase | null = ApplicationSettingsManager.GetParameter(
			ApplicationSettingsParameter.LANGUAGE
		);

		if (parameter instanceof LanguageSettingsParameter) {
			result = parameter.GetValue();
		} else {
			console.warn('ApplicationSettingsManager.GetLanguage() => no se encuentra el parámetro');
		}

		return result;
	}

	/**
	 * Devuelve un parámetro de la aplicación.
	 * @param parameter Identifica de qué parámetro se trata.
	 * @returns El parámetro, o `null` si no existe.
	 */
	public static GetParameter(parameter: ApplicationSettingsParameter): ApplicationSettingsParameterBase | null {
		let result: ApplicationSettingsParameterBase | null = null;

		for (const item of ApplicationSettingsManager._Parameters) {
			if (item.Parameter === parameter) {
				result = item;
			} else {
				// No es el parámetro buscado
			}
		}

		return result;
	}

	/**
	 * Sustituye los parámetros por los recuperados del API. Los que el API no envía conservan su valor por defecto.
	 * @param parameters Parámetros recuperados del API, con su valor actual.
	 */
	public static SetParameters(parameters: ApplicationSettingsParameterBase[]): void {
		for (const parameter of parameters) {
			let isReplaced: boolean = false;

			for (let index: number = 0; index < ApplicationSettingsManager._Parameters.length; index++) {
				if (ApplicationSettingsManager._Parameters[index].Parameter === parameter.Parameter) {
					ApplicationSettingsManager._Parameters[index] = parameter;
					isReplaced = true;
				} else {
					// No es el parámetro que se sustituye
				}
			}

			if (!isReplaced) {
				ApplicationSettingsManager._Parameters.push(parameter);
			} else {
				// Ya estaba y se ha sustituido
			}
		}
	}

	/**
	 * Cambia el valor de un parámetro.
	 * @param parameter Identifica de qué parámetro se trata.
	 * @param value Nuevo valor, como texto.
	 */
	public static SetValue(parameter: ApplicationSettingsParameter, value: string): void {
		const item: ApplicationSettingsParameterBase | null = ApplicationSettingsManager.GetParameter(parameter);

		if (!CheckUtils.IsNull(item)) {
			item.Value = value;
		} else {
			console.warn('ApplicationSettingsManager.SetValue() => no se encuentra el parámetro ' + parameter);
		}
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PRIVATE STATIC METHODS

	/**
	 * Crea los parámetros con sus valores por defecto.
	 * @returns Un parámetro por cada elemento de los valores por defecto.
	 */
	private static createDefaults(): ApplicationSettingsParameterBase[] {
		const result: ApplicationSettingsParameterBase[] = [];

		for (const item of ApplicationSettingsUtils.DEFAULTS) {
			const parameter: ApplicationSettingsParameterBase | null = ApplicationSettingsManager.createParameter(item);

			if (!CheckUtils.IsNull(parameter)) {
				result.push(parameter);
			} else {
				// Ya se ha avisado en createParameter
			}
		}

		return result;
	}

	/**
	 * Crea la clase propia de un parámetro con su valor por defecto (que es también su valor actual hasta que llegue
	 * el del API). Su nombre, descripción y observaciones los pone la propia clase en el idioma activo.
	 * @param item Valor por defecto del parámetro.
	 * @returns El parámetro, o `null` si no hay clase para él.
	 */
	private static createParameter(item: ApplicationSettingsDefault): ApplicationSettingsParameterBase | null {
		let result: ApplicationSettingsParameterBase | null = null;

		switch (item.Parameter) {
			case ApplicationSettingsParameter.BIM_MODELS_DIRECTORY:
				result = new BimModelsDirectorySettingsParameter(item.Value, item.Value);
				break;
			case ApplicationSettingsParameter.BIM_MODELS_REFRESH_INTERVAL:
				result = new BimModelsRefreshIntervalSettingsParameter(item.Value, item.Value);
				break;
			case ApplicationSettingsParameter.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES:
				result = new BimModelMaxFileSizeSettingsParameter(item.Value, item.Value);
				break;
			case ApplicationSettingsParameter.LANGUAGE:
				result = new LanguageSettingsParameter(item.Value, item.Value);
				break;
			case ApplicationSettingsParameter.SESSION_TIMEOUT_MILLISECONDS:
				result = new SessionTimeoutSettingsParameter(item.Value, item.Value);
				break;
			default:
				console.warn('ApplicationSettingsManager.createParameter() => parámetro sin clase: ' + String(item.Parameter));
				break;
		}

		return result;
	}

	//#endregion PRIVATE STATIC METHODS
}

import { ApplicationSettingsParameter } from 'src/app/shared/definitions/applicationSettings.definitions';
import { ApplicationSettingsParameterBase } from 'src/app/shared/models/applicationSettings/applicationSettingsParameterBase.models';

/** Parámetro del tamaño máximo del fichero IFC de un modelo BIM. */
export class BimModelMaxFileSizeSettingsParameter extends ApplicationSettingsParameterBase {
	//#region PUBLIC CONSTANTS

	/** Tamaño mínimo, en megabytes. */
	public static readonly MIN_VALUE: number = 1;

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	/** Tamaño que se usa si el valor por defecto tampoco es válido, en megabytes. */
	private static readonly _FALLBACK_VALUE: number = 10240;

	//#endregion PRIVATE CONSTANTS

	//#region CONSTRUCTOR

	/**
	 * @param defaultValue Tamaño con el que se creó el parámetro, en megabytes y como texto.
	 * @param value Tamaño, en megabytes y como texto.
	 */
	constructor(defaultValue: string, value: string) {
		super(
			ApplicationSettingsParameter.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES,
			'AS_BIM_MODEL_MAX_FILE_SIZE_NAME',
			'AS_BIM_MODEL_MAX_FILE_SIZE_DESCRIPTION',
			'AS_BIM_MODEL_MAX_FILE_SIZE_OBSERVATIONS',
			defaultValue,
			value
		);
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	/**
	 * Devuelve el tamaño máximo del fichero de un modelo.
	 * @returns El tamaño en megabytes; el de por defecto si el texto no es un entero igual o mayor que el mínimo.
	 */
	public override GetValue(): number {
		let result: number = Number(this.DefaultValue);
		const value: number = Number(this.Value);

		if (!Number.isInteger(result) || result < BimModelMaxFileSizeSettingsParameter.MIN_VALUE) {
			console.warn('BimModelMaxFileSizeSettingsParameter.GetValue() => valor por defecto no válido: ' + this.DefaultValue);
			result = BimModelMaxFileSizeSettingsParameter._FALLBACK_VALUE;
		} else {
			// El valor por defecto es válido
		}

		if (Number.isInteger(value) && value >= BimModelMaxFileSizeSettingsParameter.MIN_VALUE) {
			result = value;
		} else {
			console.warn('BimModelMaxFileSizeSettingsParameter.GetValue() => tamaño no válido: ' + this.Value);
		}

		return result;
	}

	//#endregion PUBLIC METHODS
}

import {
	ApplicationParameterDto,
	ApplicationParameterModificationDto,
	ApplicationParametersDto
} from 'src/app/shared/definitions/dtos.definitions';
import { ApplicationSettingsParameter } from 'src/app/shared/definitions/applicationSettings.definitions';
import { ApplicationSettingsParameterBase } from 'src/app/shared/models/applicationSettings/applicationSettingsParameterBase.models';
import { BimModelsDirectorySettingsParameter } from 'src/app/shared/models/applicationSettings/bimModelsDirectorySettingsParameter.models';
import { BimModelMaxFileSizeSettingsParameter } from 'src/app/shared/models/applicationSettings/bimModelMaxFileSizeSettingsParameter.models';
import { BimModelsRefreshIntervalSettingsParameter } from 'src/app/shared/models/applicationSettings/bimModelsRefreshIntervalSettingsParameter.models';
import { LanguageSettingsParameter } from 'src/app/shared/models/applicationSettings/languageSettingsParameter.models';
import { SessionTimeoutSettingsParameter } from 'src/app/shared/models/applicationSettings/sessionTimeoutSettingsParameter.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/** Convierte los parámetros de la aplicación entre el formato del API y la clase propia de cada parámetro del front. */
export class ApplicationSettingsMapper {
	//#region PUBLIC STATIC METHODS

	/**
	 * Convierte un parámetro que envía el API en la clase propia de ese parámetro.
	 * @param dto Parámetro tal y como lo envía el API.
	 * Criterio ante un valor desconocido (común a los mappers): se avisa por consola y no se rompe nada. Aquí no hay un valor
	 * por defecto razonable, así que el parámetro se descarta.
	 * @returns El parámetro, o `null` si el front no conoce su tipo.
	 */
	public static ToModel(dto: ApplicationParameterDto): ApplicationSettingsParameterBase | null {
		let result: ApplicationSettingsParameterBase | null = null;

		switch (ApplicationSettingsMapper.toParameter(dto.type)) {
			case ApplicationSettingsParameter.BIM_MODELS_DIRECTORY:
				result = new BimModelsDirectorySettingsParameter(dto.default_value, dto.value);
				break;
			case ApplicationSettingsParameter.BIM_MODELS_REFRESH_INTERVAL:
				result = new BimModelsRefreshIntervalSettingsParameter(dto.default_value, dto.value);
				break;
			case ApplicationSettingsParameter.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES:
				result = new BimModelMaxFileSizeSettingsParameter(dto.default_value, dto.value);
				break;
			case ApplicationSettingsParameter.LANGUAGE:
				result = new LanguageSettingsParameter(dto.default_value, dto.value);
				break;
			case ApplicationSettingsParameter.SESSION_TIMEOUT_MILLISECONDS:
				result = new SessionTimeoutSettingsParameter(dto.default_value, dto.value);
				break;
			case null:
				console.warn('ApplicationSettingsMapper.ToModel() => parámetro no admitido: ' + dto.type);
				break;
			default:
				console.warn('ApplicationSettingsMapper.ToModel() => parámetro sin clase: ' + dto.type);
				break;
		}

		return result;
	}

	/**
	 * Convierte los parámetros que envía el API en las clases propias de cada parámetro.
	 * @param dto Parámetros tal y como los envía el API.
	 * @returns Los parámetros conocidos; se descartan los que el front no conoce (ya se avisa por consola).
	 */
	public static ToModels(dto: ApplicationParametersDto): ApplicationSettingsParameterBase[] {
		const result: ApplicationSettingsParameterBase[] = [];

		for (const item of dto.parameters) {
			const parameter: ApplicationSettingsParameterBase | null = ApplicationSettingsMapper.ToModel(item);

			if (!CheckUtils.IsNull(parameter)) {
				result.push(parameter);
			} else {
				// Ya se ha avisado en ToModel
			}
		}

		return result;
	}

	/**
	 * Convierte el valor nuevo de un parámetro en lo que espera el API para modificarlo.
	 * @param value Valor nuevo, como texto.
	 * @returns La modificación para el API.
	 */
	public static ToModificationDto(value: string): ApplicationParameterModificationDto {
		return { value: value };
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PRIVATE STATIC METHODS

	/**
	 * Convierte el texto del tipo de un parámetro que envía el API en un parámetro del front.
	 * @param text Tipo del parámetro como texto.
	 * @returns El parámetro, o `null` si el texto no es de un tipo conocido.
	 */
	private static toParameter(text: string): ApplicationSettingsParameter | null {
		let result: ApplicationSettingsParameter | null = null;

		for (const parameter of Object.values(ApplicationSettingsParameter)) {
			if (parameter === text) {
				result = parameter;
			} else {
				// No es este parámetro
			}
		}

		return result;
	}

	//#endregion PRIVATE STATIC METHODS
}

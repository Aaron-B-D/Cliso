import { ServerHealthDto } from 'src/app/shared/definitions/dtos.definitions';
import { ServerHealthCode } from 'src/app/shared/definitions/serverHealth.definitions';
import { ServerHealth } from 'src/app/shared/models/serverHealth/serverHealth.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/** Convierte el resultado de la comprobación de salud del servidor entre el formato del API y la clase del front. */
export class ServerHealthMapper {
	//#region PUBLIC STATIC METHODS

	/**
	 * Convierte el resultado que envía el API en un resultado del front.
	 * @param dto Resultado tal y como lo envía el API.
	 * @returns El resultado del front.
	 * @throws Error si el código no es de uno conocido: el front y el API no coinciden y no se puede interpretar la respuesta.
	 */
	public static ToModel(dto: ServerHealthDto): ServerHealth {
		let code: ServerHealthCode | null = null;

		for (const knownCode of Object.values(ServerHealthCode)) {
			if (knownCode === dto.code) {
				code = knownCode;
			} else {
				// No es este código
			}
		}

		if (CheckUtils.IsNull(code)) {
			throw new Error('ServerHealthMapper.ToModel() => código de salud no admitido: ' + dto.code);
		} else {
			// Es un código conocido
		}

		return new ServerHealth(code);
	}

	//#endregion PUBLIC STATIC METHODS
}

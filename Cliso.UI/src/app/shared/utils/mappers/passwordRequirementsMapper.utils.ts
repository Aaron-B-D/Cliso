import { PasswordRequirementsDto } from 'src/app/shared/definitions/dtos.definitions';
import { PasswordRequirement } from 'src/app/shared/definitions/user.definitions';
import { PasswordRequirements } from 'src/app/shared/models/user/passwordRequirements.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/** Convierte el cuerpo del rechazo de una contraseña, tal y como lo envía el API, en los requisitos del front. */
export class PasswordRequirementsMapper {
	//#region PUBLIC STATIC METHODS

	/**
	 * Convierte el cuerpo de un rechazo del API en los requisitos incumplidos. Un código desconocido se descarta con un aviso.
	 * @param body Cuerpo de la respuesta (JSON ya leído), de forma no garantizada.
	 * @returns Los requisitos; vacío si el cuerpo no trae la lista `requirements`.
	 */
	public static ToModel(body: unknown): PasswordRequirements {
		const unmet: PasswordRequirement[] = [];

		if (PasswordRequirementsMapper.isDto(body)) {
			for (const code of (body as PasswordRequirementsDto).requirements) {
				const requirement: PasswordRequirement | null = PasswordRequirementsMapper.toRequirement(code);

				if (!CheckUtils.IsNull(requirement)) {
					unmet.push(requirement);
				} else {
					console.warn('PasswordRequirementsMapper.ToModel() => requisito no admitido: ' + String(code));
				}
			}
		} else {
			// El cuerpo no trae requisitos (un 400 por otro motivo)
		}

		return new PasswordRequirements(unmet);
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PRIVATE STATIC METHODS

	/**
	 * Comprueba la forma de un cuerpo que viene de fuera antes de leerlo.
	 * @param body Cuerpo a comprobar.
	 * @returns `true` si es un objeto con la lista `requirements`.
	 */
	private static isDto(body: unknown): boolean {
		return typeof body === 'object' && !CheckUtils.IsNull(body) && 'requirements' in body && Array.isArray(body.requirements);
	}

	/**
	 * Convierte el código de un requisito que envía el API.
	 * @param code Código del API.
	 * @returns El requisito, o `null` si el código no es de uno conocido.
	 */
	private static toRequirement(code: string): PasswordRequirement | null {
		let result: PasswordRequirement | null = null;

		for (const requirement of Object.values(PasswordRequirement)) {
			if (requirement === code) {
				result = requirement;
			} else {
				// No es este requisito
			}
		}

		return result;
	}

	//#endregion PRIVATE STATIC METHODS
}

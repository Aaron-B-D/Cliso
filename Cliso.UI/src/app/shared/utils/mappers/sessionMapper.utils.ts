import { LoginDto, SessionDto } from 'src/app/shared/definitions/dtos.definitions';
import { Permission } from 'src/app/shared/definitions/user.definitions';
import { Session } from 'src/app/shared/models/session/session.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { UserMapper } from 'src/app/shared/utils/mappers/userMapper.utils';

/** Convierte la sesión entre el formato del API y la clase del front. */
export class SessionMapper {
	//#region PUBLIC STATIC METHODS

	/**
	 * Convierte las credenciales en lo que espera el API para iniciar sesión.
	 * @param nick Alias del usuario.
	 * @param password Contraseña en texto plano.
	 * @returns Las credenciales para el API.
	 */
	public static ToLoginDto(nick: string, password: string): LoginDto {
		return { nick: nick, password: password };
	}

	/**
	 * Convierte la sesión que envía el API en una sesión del front.
	 * @param dto Sesión tal y como la envía el API.
	 * @returns La sesión del front.
	 */
	public static ToModel(dto: SessionDto): Session {
		return new Session(dto.user_id, dto.nick, UserMapper.ToRole(dto.role), SessionMapper.toPermissions(dto.permissions));
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PRIVATE STATIC METHODS

	/**
	 * Convierte el texto de un permiso que envía el API en un permiso del front.
	 * @param text Permiso como texto.
	 * @returns El permiso, o `null` si el texto no es de un permiso conocido.
	 */
	private static toPermission(text: string): Permission | null {
		let result: Permission | null = null;

		for (const permission of Object.values(Permission)) {
			if (permission === text) {
				result = permission;
			} else {
				// No es este permiso
			}
		}

		return result;
	}

	/**
	 * Convierte los permisos que envía el API en permisos del front. Los desconocidos se descartan: sin permiso no se muestra nada.
	 * @param permissions Permisos como texto.
	 * @returns Los permisos conocidos.
	 */
	private static toPermissions(permissions: string[]): Permission[] {
		const result: Permission[] = [];

		for (const text of permissions) {
			const permission: Permission | null = SessionMapper.toPermission(text);

			if (!CheckUtils.IsNull(permission)) {
				result.push(permission);
			} else {
				console.warn('SessionMapper.toPermissions() => permiso no admitido: ' + text);
			}
		}

		return result;
	}

	//#endregion PRIVATE STATIC METHODS
}

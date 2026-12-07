import { HttpClient, HttpErrorResponse, HttpParams, HttpStatusCode } from '@angular/common/http';
import { map, Observable } from 'rxjs';

import { UserDto } from 'src/app/shared/definitions/dtos.definitions';
import { PasswordRequirements } from 'src/app/shared/models/user/passwordRequirements.models';
import { User } from 'src/app/shared/models/user/user.models';
import { PasswordRequirementsMapper } from 'src/app/shared/utils/mappers/passwordRequirementsMapper.utils';
import { UserMapper } from 'src/app/shared/utils/mappers/userMapper.utils';

/**
 * Llamadas al API de los usuarios. Cada llamada devuelve el `Observable` de `HttpClient`, con lo que responde el API ya
 * convertido a `User` en cuanto llega: el JSON del API no sale de esta clase.
 */
export class UserDataAccessService {
	//#region PRIVATE PROPERTIES

	/** URL base de los endpoints de los usuarios. */
	private readonly _BaseUrl: string;

	/** Cliente HTTP de Angular. */
	private readonly _Http: HttpClient;

	//#endregion PRIVATE PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param http Cliente HTTP de Angular.
	 * @param apiUrl URL base del API.
	 */
	constructor(http: HttpClient, apiUrl: string) {
		this._BaseUrl = `${apiUrl}/users`;
		this._Http = http;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	/**
	 * Crea un usuario.
	 * @param user Datos del usuario. Su identificador no se envía: lo asigna el API.
	 * @param password Contraseña en texto plano.
	 * @returns El usuario creado, con su identificador; la petición falla (400) si los datos o la contraseña no son válidos, o (409) si el nick ya existe.
	 */
	public Add(user: User, password: string): Observable<User> {
		return this._Http
			.post<UserDto>(this._BaseUrl, UserMapper.ToCreationDto(user, password))
			.pipe(map((dto: UserDto): User => UserMapper.ToModel(dto)));
	}

	/**
	 * Elimina un usuario.
	 * @param id Identificador del usuario.
	 * @param force Con `false` el borrado es lógico (se conservan sus datos); con `true` se borra todo de verdad.
	 * @returns Una respuesta vacía al terminar; la petición falla (403) si es el usuario de la sesión o el protegido.
	 */
	public Delete(id: number, force: boolean): Observable<void> {
		const params: HttpParams = new HttpParams().set('force', force);

		return this._Http.delete<void>(`${this._BaseUrl}/${id}`, { params: params });
	}

	/**
	 * Obtiene todos los usuarios activos.
	 * @returns Los usuarios.
	 */
	public GetAll(): Observable<User[]> {
		return this._Http
			.get<UserDto[]>(this._BaseUrl)
			.pipe(map((dtos: UserDto[]): User[] => dtos.map((dto: UserDto): User => UserMapper.ToModel(dto))));
	}

	/**
	 * Saca los requisitos de la contraseña que el API ha rechazado, a partir del fallo de `Add` o `Update`.
	 * @param error Fallo de la petición.
	 * @returns Los requisitos incumplidos; vacío si el fallo no es un rechazo (400) por la contraseña.
	 */
	public GetPasswordRequirements(error: unknown): PasswordRequirements {
		let result: PasswordRequirements = new PasswordRequirements([]);

		if (error instanceof HttpErrorResponse && error.status === HttpStatusCode.BadRequest) {
			result = PasswordRequirementsMapper.ToModel(error.error);
		} else {
			// No es un rechazo de los datos
		}

		return result;
	}

	/**
	 * Modifica el nombre, los apellidos y el rol de un usuario y, si se indica, su contraseña. El nick no se puede cambiar.
	 * @param id Identificador del usuario.
	 * @param user Nuevos datos del usuario, con el nick que ya tiene.
	 * @param password Contraseña nueva en texto plano, o `null` para conservar la que tiene.
	 * @returns El usuario modificado; la petición falla (400) si los datos o la contraseña no son válidos, o (403) si se cambia el rol del usuario protegido.
	 */
	public Update(id: number, user: User, password: string | null): Observable<User> {
		return this._Http
			.put<UserDto>(`${this._BaseUrl}/${id}`, UserMapper.ToModificationDto(user, password))
			.pipe(map((dto: UserDto): User => UserMapper.ToModel(dto)));
	}

	//#endregion PUBLIC METHODS
}

import { HttpClient } from '@angular/common/http';
import { map, Observable, timeout } from 'rxjs';

import { ServerHealthDto } from 'src/app/shared/definitions/dtos.definitions';
import { ServerHealth } from 'src/app/shared/models/serverHealth/serverHealth.models';
import { ServerHealthMapper } from 'src/app/shared/utils/mappers/serverHealthMapper.utils';

/** Llamadas al API de la salud del servidor. Cada llamada devuelve el `Observable` de `HttpClient`. */
export class ServerHealthDataAccessService {
	//#region PRIVATE CONSTANTS

	/** Milisegundos que se espera la respuesta: pasado este tiempo, la comprobación falla y el servidor se da por inaccesible. */
	private static readonly _GET_HEALTH_TIMEOUT_MS: number = 5000;

	//#endregion PRIVATE CONSTANTS

	//#region PRIVATE PROPERTIES

	/** URL base de los endpoints de la salud del servidor. */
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
		this._BaseUrl = `${apiUrl}/health`;
		this._Http = http;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	/**
	 * Pide el resultado de la comprobación de salud del servidor. No necesita sesión.
	 * @returns El resultado; la petición falla si el API no responde en unos segundos o no se puede contactar con él.
	 */
	public GetHealth(): Observable<ServerHealth> {
		return this._Http.get<ServerHealthDto>(this._BaseUrl).pipe(
			timeout(ServerHealthDataAccessService._GET_HEALTH_TIMEOUT_MS),
			map((dto: ServerHealthDto): ServerHealth => ServerHealthMapper.ToModel(dto))
		);
	}

	//#endregion PUBLIC METHODS
}

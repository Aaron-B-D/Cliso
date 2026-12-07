import { ServerHealthCode, ServerHealthStatus } from 'src/app/shared/definitions/serverHealth.definitions';

/** Resultado de una comprobación de salud del servidor que sí ha obtenido respuesta: su código y el estado que implica. */
export class ServerHealth {
	//#region PUBLIC PROPERTIES

	/** Código del resultado: `OK` o lo que falla. */
	public Code: ServerHealthCode;

	/** Estado del servidor: saludable con el código `OK` y con problemas con cualquier otro. */
	public Status: ServerHealthStatus;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param code Código del resultado.
	 */
	constructor(code: ServerHealthCode) {
		this.Code = code;

		if (code === ServerHealthCode.OK) {
			this.Status = ServerHealthStatus.HEALTHY;
		} else {
			this.Status = ServerHealthStatus.UNHEALTHY;
		}
	}

	//#endregion CONSTRUCTOR
}

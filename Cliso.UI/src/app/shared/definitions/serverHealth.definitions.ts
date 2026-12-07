//#region ENUMS

/** Resultado de la comprobación de salud del servidor. Los valores son los códigos que envía el API. */
enum ServerHealthCode {
	DATABASE_SLOW = 'DATABASE_SLOW',
	DATABASE_UNREACHABLE = 'DATABASE_UNREACHABLE',
	LOW_DISK_SPACE = 'LOW_DISK_SPACE',
	OK = 'OK'
}

/** Estado del servidor tal y como lo ve el usuario: se pinta como un punto verde, rojo o gris. */
enum ServerHealthStatus {
	/** El servidor responde y todo va bien. */
	HEALTHY = 'HEALTHY',
	/** El servidor responde, pero algo falla (base de datos, disco...). */
	UNHEALTHY = 'UNHEALTHY',
	/** No se consigue contactar con el servidor: no se sabe cómo está. */
	DISCONNECTED = 'DISCONNECTED'
}

//#endregion ENUMS

//#region TYPES

/** Función a la que se avisa cuando cambia el estado del servidor. */
type ServerHealthListener = () => void;

//#endregion TYPES

export { ServerHealthCode, type ServerHealthListener, ServerHealthStatus };

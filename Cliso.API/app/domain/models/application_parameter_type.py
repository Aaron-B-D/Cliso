from enum import StrEnum;


class ApplicationParameterType(StrEnum):
	"""Tipo de parámetro de la aplicación: identifica de cuál se trata."""

	# region PUBLIC CONSTANTS

	LANGUAGE = "LANGUAGE";
	"""Idioma de la aplicación, como código internacional (por ejemplo, es-ES)."""

	BIM_MODELS_DIRECTORY = "BIM_MODELS_DIRECTORY";
	"""Carpeta donde se guardan los ficheros IFC de los modelos BIM."""

	SESSION_TIMEOUT_MILLISECONDS = "SESSION_TIMEOUT_MILLISECONDS";
	"""Tiempo de inactividad, en milisegundos, tras el cual caduca una sesión."""

	BIM_MODELS_REFRESH_INTERVAL = "BIM_MODELS_REFRESH_INTERVAL";
	"""Cada cuántos milisegundos se comprueba si hay modelos BIM nuevos."""

	BIM_MODEL_MAX_FILE_SIZE_MEGABYTES = "BIM_MODEL_MAX_FILE_SIZE_MEGABYTES";
	"""Tamaño máximo, en megabytes (1 MB = 1024 * 1024 bytes), del fichero IFC que se sube a un modelo BIM. Por defecto 10240 (10 GB); mínimo 1. Se lee en cada subida, así que un cambio vale desde la siguiente."""

	# endregion PUBLIC CONSTANTS

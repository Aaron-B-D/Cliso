from enum import StrEnum;


class ServerHealthCode(StrEnum):
	"""Resultado de la comprobación de salud del servidor: dice si todo va bien o, si no, qué falla."""

	# region PUBLIC CONSTANTS

	OK = "OK";
	"""Todas las comprobaciones han salido bien."""

	DATABASE_UNREACHABLE = "DATABASE_UNREACHABLE";
	"""No se puede abrir una conexión a la base de datos, o tarda más del tiempo máximo en responder."""

	DATABASE_SLOW = "DATABASE_SLOW";
	"""La base de datos responde, pero más despacio de lo aceptable (señal de sobrecarga)."""

	LOW_DISK_SPACE = "LOW_DISK_SPACE";
	"""Queda menos espacio libre en el disco que el mínimo exigido."""

	# endregion PUBLIC CONSTANTS

from abc import ABC, abstractmethod;


class ServerHealthProbeBase(ABC):
	"""Contrato de las mediciones ligeras con las que se comprueba la salud del servidor."""

	# region PUBLIC METHODS

	@abstractmethod
	def measure_database_milliseconds(self) -> int:
		"""Mide cuánto tarda en abrirse una conexión a la base de datos y responder a una consulta mínima.

		Returns:
			Los milisegundos que ha tardado.

		Raises:
			PersistenceError: Si no se puede abrir la conexión o la consulta falla.
		"""

	@abstractmethod
	def get_free_disk_megabytes(self) -> int:
		"""Devuelve el espacio libre del disco donde se guardan los ficheros de los modelos BIM.

		Returns:
			Los megabytes libres (1 MB = 1024 * 1024 bytes).

		Raises:
			FileStorageError: Si no se puede consultar el disco.
		"""

	# endregion PUBLIC METHODS

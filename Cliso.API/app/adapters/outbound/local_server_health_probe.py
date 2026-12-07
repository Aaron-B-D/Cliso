import shutil;
import time;
from pathlib import Path;

from app.adapters.outbound.persistence import DatabaseConnectionProviderBase, DatabaseError;
from app.application.exceptions import FileStorageError, PersistenceError;
from app.application.ports.outbound import ServerHealthProbeBase;


class LocalServerHealthProbe(ServerHealthProbeBase):
	"""Mediciones de salud del servidor sobre su base de datos y su disco local.

	Son mediciones mínimas: una conexión corta con `SELECT 1` y la lectura del espacio libre del disco. No consultan
	tablas ni escriben nada.
	"""

	# region CONSTRUCTOR

	def __init__(self, database: DatabaseConnectionProviderBase, storage_directory: Path, database_timeout_seconds: int) -> None:
		"""Crea el medidor.

		Args:
			database: Quien entrega las conexiones a la base de datos que se comprueba.
			storage_directory: Carpeta donde se guardan los ficheros de los modelos BIM. Su disco es el que se mide.
			database_timeout_seconds: Segundos máximos que espera a abrir la conexión y a que responda la consulta, para que
				una base de datos que no contesta no deje la medición colgada.
		"""
		self._database = database;
		"""Quien entrega las conexiones a la base de datos."""

		self._database_timeout_seconds = database_timeout_seconds;
		"""Segundos máximos para abrir la conexión y para que responda la consulta."""

		self._storage_directory = storage_directory;
		"""Carpeta de los ficheros de los modelos BIM."""

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def measure_database_milliseconds(self) -> int:
		"""Mide cuánto tarda en abrirse una conexión a la base de datos y responder a `SELECT 1`.

		Returns:
			Los milisegundos que ha tardado.

		Raises:
			PersistenceError: Si no se puede abrir la conexión o la consulta falla.
		"""
		started_at = time.perf_counter();

		# 1. Abrimos la conexión.
		try:
			connection = self._database.connect(self._database_timeout_seconds);
		except DatabaseError as error:
			raise PersistenceError(f"No se pudo abrir la conexión a la base de datos: {error}") from error;

		# 2. Ejecutamos la consulta mínima. La conexión se cierra siempre (finally).
		try:
			cursor = connection.cursor();
			cursor.execute("SELECT 1");
			cursor.fetchone();
		except Exception as error:
			# Cada proveedor lanza sus propios errores (sqlite3, pymysql): para la comprobación, cualquiera es un fallo.
			raise PersistenceError(f"Falló la consulta de comprobación a la base de datos: {error}") from error;
		finally:
			connection.close();

		return int((time.perf_counter() - started_at) * 1000);

	def get_free_disk_megabytes(self) -> int:
		"""Devuelve el espacio libre del disco donde se guardan los ficheros de los modelos BIM.

		Si la carpeta aún no existe (se crea al guardar el primer fichero), se mide el disco de su carpeta existente más cercana.

		Returns:
			Los megabytes libres (1 MB = 1024 * 1024 bytes).

		Raises:
			FileStorageError: Si no se puede consultar el disco.
		"""
		existing_directory = self._storage_directory;
		while not existing_directory.exists() and existing_directory != existing_directory.parent:
			existing_directory = existing_directory.parent;

		try:
			free_bytes = shutil.disk_usage(existing_directory).free;
		except OSError as error:
			raise FileStorageError(f"No se pudo consultar el espacio libre de '{existing_directory}': {error}") from error;

		return free_bytes // (1024 * 1024);

	# endregion PUBLIC METHODS

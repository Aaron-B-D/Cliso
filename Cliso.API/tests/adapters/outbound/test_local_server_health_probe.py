import tempfile;
import unittest;
from pathlib import Path;
from unittest import mock;

from app.adapters.outbound.local_server_health_probe import LocalServerHealthProbe;
from app.adapters.outbound.persistence import DatabaseConnectionBase, DatabaseConnectionProviderBase, DatabaseOperationError;
from app.application.exceptions import FileStorageError, PersistenceError;
from tests.helpers import TemporarySqliteDatabase;


class _UnavailableDatabase(DatabaseConnectionProviderBase):
	"""Proveedor de conexiones de una base de datos que no está disponible: toda conexión falla."""

	def connect(self, timeout_seconds: int | None = None) -> DatabaseConnectionBase:
		"""Falla siempre, como una base de datos caída.

		Args:
			timeout_seconds: Se ignora.

		Raises:
			DatabaseOperationError: Siempre.
		"""
		raise DatabaseOperationError("servidor caído");


class TestLocalServerHealthProbe(unittest.TestCase):
	"""Pruebas de las mediciones de salud contra una base de datos SQLite temporal y el disco real."""

	# region PUBLIC METHODS

	def setUp(self) -> None:
		"""Crea una base de datos SQLite temporal y una carpeta temporal para los ficheros."""
		self._database = TemporarySqliteDatabase();
		self._database.create();
		self._storage_directory = tempfile.TemporaryDirectory();

	def tearDown(self) -> None:
		"""Borra la base de datos y la carpeta temporales."""
		self._database.dispose();
		self._storage_directory.cleanup();

	def test_measure_database_milliseconds_returns_a_small_non_negative_time(self) -> None:
		"""Con la base de datos disponible devuelve cuánto ha tardado (un número pequeño, no negativo)."""
		probe = LocalServerHealthProbe(self._database.connect_provider(), Path(self._storage_directory.name), 2);

		milliseconds = probe.measure_database_milliseconds();

		self.assertGreaterEqual(milliseconds, 0);
		self.assertLess(milliseconds, 5000);

	def test_measure_database_milliseconds_raises_persistence_error_when_it_cannot_connect(self) -> None:
		"""Si no se puede conectar, lanza PersistenceError."""
		probe = LocalServerHealthProbe(_UnavailableDatabase(), Path(self._storage_directory.name), 2);

		with self.assertRaises(PersistenceError):
			probe.measure_database_milliseconds();

	def test_measure_database_milliseconds_asks_for_the_connection_with_the_configured_timeout(self) -> None:
		"""Pide la conexión con el tiempo máximo configurado, para que una base de datos que no contesta no deje la medición colgada."""
		provider = self._database.connect_provider();
		probe = LocalServerHealthProbe(provider, Path(self._storage_directory.name), 7);

		with mock.patch.object(provider, "connect", wraps=provider.connect) as connect:
			probe.measure_database_milliseconds();

		connect.assert_called_once_with(7);

	def test_get_free_disk_megabytes_returns_the_free_space_of_an_existing_folder(self) -> None:
		"""Devuelve un espacio libre positivo para una carpeta que existe."""
		probe = LocalServerHealthProbe(self._database.connect_provider(), Path(self._storage_directory.name), 2);

		self.assertGreater(probe.get_free_disk_megabytes(), 0);

	def test_get_free_disk_megabytes_uses_the_nearest_existing_folder_when_it_does_not_exist_yet(self) -> None:
		"""La carpeta de los modelos se crea al guardar el primero: antes de eso se mide la carpeta existente más cercana."""
		not_yet_created = Path(self._storage_directory.name) / "modelos" / "ifc";
		probe = LocalServerHealthProbe(self._database.connect_provider(), not_yet_created, 2);

		self.assertGreater(probe.get_free_disk_megabytes(), 0);
		self.assertFalse(not_yet_created.exists());

	def test_get_free_disk_megabytes_raises_file_storage_error_when_the_disk_cannot_be_read(self) -> None:
		"""Si el sistema no deja consultar el disco, lanza FileStorageError."""
		probe = LocalServerHealthProbe(self._database.connect_provider(), Path(self._storage_directory.name), 2);

		with mock.patch("app.adapters.outbound.local_server_health_probe.shutil.disk_usage", side_effect=OSError("denegado")):
			with self.assertRaises(FileStorageError):
				probe.get_free_disk_megabytes();

	# endregion PUBLIC METHODS

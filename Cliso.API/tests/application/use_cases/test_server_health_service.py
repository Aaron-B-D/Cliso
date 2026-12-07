import io;
import sys;
import tempfile;
import unittest;
from pathlib import Path;
from typing import ClassVar;
from unittest import mock;

from app.application.exceptions import FileStorageError, PersistenceError;
from app.application.use_cases import ServerHealthService;
from app.domain.models import ServerHealthCode;
from app.logger import Logger, LogLevel;
from tests.fakes import FakeServerHealthProbe;


class TestServerHealthService(unittest.TestCase):
	"""Pruebas de las comprobaciones de salud del servidor y de la caché que las protege."""

	# region PRIVATE CONSTANTS

	_CACHE_SECONDS: ClassVar[int] = 10;
	"""Segundos que se reutiliza el resultado en las pruebas."""

	_TIMEOUT_SECONDS: ClassVar[int] = 2;
	"""Segundos máximos de espera de la base de datos en las pruebas."""

	_SLOW_MILLISECONDS: ClassVar[int] = 1000;
	"""Milisegundos a partir de los cuales la base de datos es lenta en las pruebas."""

	_MIN_FREE_DISK_MEGABYTES: ClassVar[int] = 500;
	"""Megabytes libres mínimos en las pruebas."""

	_TIME_MODULE: ClassVar[str] = "app.application.use_cases.server_health_service.time";
	"""Ruta del módulo `time` tal y como lo ve el servicio, para controlar el reloj."""

	# endregion PRIVATE CONSTANTS

	# region PUBLIC METHODS

	def setUp(self) -> None:
		"""Configura el logger en una carpeta temporal (con la consola silenciada) y crea el servicio con un medidor falso."""
		self._log_directory = tempfile.TemporaryDirectory();
		self._original_stderr = sys.stderr;
		sys.stderr = io.StringIO();
		Logger.setup(Path(self._log_directory.name) / "test.log", LogLevel.DEBUG);

		self._probe = FakeServerHealthProbe();
		self._service = ServerHealthService(
			self._probe,
			self._CACHE_SECONDS,
			self._TIMEOUT_SECONDS,
			self._SLOW_MILLISECONDS,
			self._MIN_FREE_DISK_MEGABYTES,
		);

	def tearDown(self) -> None:
		"""Cierra el logger, restaura la consola y borra la carpeta temporal."""
		Logger.close();
		sys.stderr = self._original_stderr;
		self._log_directory.cleanup();

	# region Comprobaciones

	def test_get_code_is_ok_when_everything_is_fine(self) -> None:
		"""Con la base de datos rápida y espacio de sobra, el código es OK."""
		self.assertEqual(ServerHealthCode.OK, self._service.get_code());

	def test_get_code_is_database_unreachable_when_the_connection_fails(self) -> None:
		"""Si no se puede conectar a la base de datos, el código es DATABASE_UNREACHABLE."""
		self._probe.database_error = PersistenceError("sin conexión");

		self.assertEqual(ServerHealthCode.DATABASE_UNREACHABLE, self._service.get_code());

	def test_get_code_is_database_unreachable_when_it_takes_longer_than_the_timeout(self) -> None:
		"""Si la base de datos responde, pero tras más del tiempo máximo, se da por inaccesible."""
		self._probe.database_milliseconds = self._TIMEOUT_SECONDS * 1000 + 1;

		self.assertEqual(ServerHealthCode.DATABASE_UNREACHABLE, self._service.get_code());

	def test_get_code_is_database_slow_above_the_slow_threshold(self) -> None:
		"""Si la base de datos tarda más del umbral de lentitud (pero menos que el máximo), el código es DATABASE_SLOW."""
		self._probe.database_milliseconds = self._SLOW_MILLISECONDS + 1;

		self.assertEqual(ServerHealthCode.DATABASE_SLOW, self._service.get_code());

	def test_get_code_is_ok_exactly_at_the_slow_threshold(self) -> None:
		"""El umbral de lentitud se supera, no se alcanza: justo en el umbral sigue siendo OK."""
		self._probe.database_milliseconds = self._SLOW_MILLISECONDS;

		self.assertEqual(ServerHealthCode.OK, self._service.get_code());

	def test_get_code_is_low_disk_space_below_the_minimum(self) -> None:
		"""Si queda menos espacio libre que el mínimo, el código es LOW_DISK_SPACE."""
		self._probe.free_disk_megabytes = self._MIN_FREE_DISK_MEGABYTES - 1;

		self.assertEqual(ServerHealthCode.LOW_DISK_SPACE, self._service.get_code());

	def test_get_code_is_ok_exactly_at_the_minimum_disk_space(self) -> None:
		"""Con justo el mínimo de espacio libre todavía es OK."""
		self._probe.free_disk_megabytes = self._MIN_FREE_DISK_MEGABYTES;

		self.assertEqual(ServerHealthCode.OK, self._service.get_code());

	def test_get_code_database_failure_wins_over_disk_and_skips_the_disk_check(self) -> None:
		"""Manda la primera comprobación que falla: con la base de datos caída no se mira el disco."""
		self._probe.database_error = PersistenceError("sin conexión");
		self._probe.free_disk_megabytes = 0;

		self.assertEqual(ServerHealthCode.DATABASE_UNREACHABLE, self._service.get_code());
		self.assertEqual(0, self._probe.disk_calls);

	def test_get_code_ignores_a_disk_that_cannot_be_read(self) -> None:
		"""Si no se puede consultar el disco, no hay código para ello: no cuenta como fallo."""
		self._probe.disk_error = FileStorageError("sin acceso");

		self.assertEqual(ServerHealthCode.OK, self._service.get_code());

	# endregion Comprobaciones

	# region Caché y peticiones simultáneas

	def test_get_code_reuses_the_result_while_the_cache_is_fresh(self) -> None:
		"""Pedirlo muchas veces seguidas comprueba una sola vez: el resto lee el resultado guardado."""
		for _ in range(50):
			self._service.get_code();

		self.assertEqual(1, self._probe.database_calls);
		self.assertEqual(1, self._probe.disk_calls);

	def test_get_code_checks_again_when_the_cache_expires(self) -> None:
		"""Pasado el tiempo de la caché se vuelve a comprobar y se ve el estado nuevo."""
		with mock.patch(self._TIME_MODULE) as fake_time:
			fake_time.monotonic.return_value = 100.0;
			self.assertEqual(ServerHealthCode.OK, self._service.get_code());

			self._probe.database_error = PersistenceError("sin conexión");
			fake_time.monotonic.return_value = 100.0 + self._CACHE_SECONDS - 1;
			self.assertEqual(ServerHealthCode.OK, self._service.get_code());

			fake_time.monotonic.return_value = 100.0 + self._CACHE_SECONDS + 1;
			self.assertEqual(ServerHealthCode.DATABASE_UNREACHABLE, self._service.get_code());

		self.assertEqual(2, self._probe.database_calls);

	def test_get_code_does_not_wait_for_a_check_in_progress(self) -> None:
		"""Quien llega mientras otro comprueba no espera ni comprueba: recibe el último resultado."""
		codes_seen_meanwhile: list[ServerHealthCode] = [];

		def ask_in_the_middle() -> None:
			codes_seen_meanwhile.append(self._service.get_code());

		with mock.patch(self._TIME_MODULE) as fake_time:
			fake_time.monotonic.return_value = 100.0;
			self._service.get_code();

			self._probe.on_database_measure = ask_in_the_middle;
			fake_time.monotonic.return_value = 100.0 + self._CACHE_SECONDS + 1;
			self._service.get_code();

		self.assertEqual([ServerHealthCode.OK], codes_seen_meanwhile);
		self.assertEqual(2, self._probe.database_calls);

	def test_get_code_reports_database_unreachable_when_a_check_is_stuck(self) -> None:
		"""Si la comprobación en curso supera el tiempo máximo, quien llega recibe DATABASE_UNREACHABLE."""
		codes_seen_meanwhile: list[ServerHealthCode] = [];
		fake_time_holder: list[mock.MagicMock] = [];

		def ask_much_later() -> None:
			fake_time_holder[0].monotonic.return_value = 100.0 + self._CACHE_SECONDS + 1 + self._TIMEOUT_SECONDS + 1;
			codes_seen_meanwhile.append(self._service.get_code());

		with mock.patch(self._TIME_MODULE) as fake_time:
			fake_time_holder.append(fake_time);
			fake_time.monotonic.return_value = 100.0;
			self._service.get_code();

			self._probe.on_database_measure = ask_much_later;
			fake_time.monotonic.return_value = 100.0 + self._CACHE_SECONDS + 1;
			self._service.get_code();

		self.assertEqual([ServerHealthCode.DATABASE_UNREACHABLE], codes_seen_meanwhile);

	# endregion Caché y peticiones simultáneas

	# endregion PUBLIC METHODS

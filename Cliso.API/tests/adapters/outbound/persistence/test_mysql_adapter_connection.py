import unittest;
from unittest.mock import MagicMock, patch;

import pymysql;
import pymysql.cursors;
from pymysql.constants import CLIENT;

from app.adapters.outbound.persistence import DatabaseNotFoundError, DatabaseOperationError, MySQLAdapter;


class TestMySQLAdapterConnection(unittest.TestCase):
	"""Pruebas de cómo MySQLAdapter abre conexiones y traduce sus errores, con `pymysql.connect` sustituido (sin servidor)."""

	def setUp(self) -> None:
		"""Sustituye `pymysql.connect` por un doble y crea el adaptador."""
		self._patcher = patch("pymysql.connect");
		self._connect_mock: MagicMock = self._patcher.start();
		self._adapter = MySQLAdapter("servidor-de-prueba", 3307, "usuario", "clave", "mi_base");

	def tearDown(self) -> None:
		"""Restaura `pymysql.connect`."""
		self._patcher.stop();

	def test_connect_returns_the_pymysql_connection(self) -> None:
		"""connect entrega la conexión que abre pymysql, sin envolverla."""
		connection = MagicMock();
		self._connect_mock.return_value = connection;
		self.assertIs(connection, self._adapter.connect());

	def test_connect_passes_the_connection_settings(self) -> None:
		"""connect abre la base configurada, en utf8mb4, con FOUND_ROWS y filas por nombre de columna."""
		self._adapter.connect();
		self._connect_mock.assert_called_once_with(
			connect_timeout=10,
			read_timeout=None,
			write_timeout=None,
			host="servidor-de-prueba",
			port=3307,
			user="usuario",
			password="clave",
			database="mi_base",
			charset="utf8mb4",
			client_flag=CLIENT.FOUND_ROWS,
			cursorclass=pymysql.cursors.DictCursor,
		);

	def test_connect_with_timeout_limits_the_connection_and_every_query(self) -> None:
		"""Con un tiempo máximo, limita lo que tarda en abrirse la conexión y en responder (lectura y escritura) cada consulta."""
		self._adapter.connect(3);
		self.assertEqual(3, self._connect_mock.call_args.kwargs["connect_timeout"]);
		self.assertEqual(3, self._connect_mock.call_args.kwargs["read_timeout"]);
		self.assertEqual(3, self._connect_mock.call_args.kwargs["write_timeout"]);

	def test_connect_unknown_database_raises_not_found(self) -> None:
		"""El error 1049 de MySQL (base de datos desconocida) se traduce a DatabaseNotFoundError."""
		self._connect_mock.side_effect = pymysql.err.OperationalError(1049, "Unknown database 'mi_base'");
		with self.assertRaises(DatabaseNotFoundError) as context:
			self._adapter.connect();
		self.assertIn("mi_base", str(context.exception));

	def test_connect_other_error_raises_operation_error(self) -> None:
		"""Cualquier otro error al conectar (por ejemplo, servidor inaccesible o clave errónea) es DatabaseOperationError."""
		for code in (2003, 1045):
			self._connect_mock.side_effect = pymysql.err.OperationalError(code, "fallo de prueba");
			with self.assertRaises(DatabaseOperationError):
				self._adapter.connect();

	def test_connect_error_without_code_raises_operation_error(self) -> None:
		"""Un error de pymysql sin argumentos no se confunde con 'no existe' y es DatabaseOperationError."""
		self._connect_mock.side_effect = pymysql.err.MySQLError();
		with self.assertRaises(DatabaseOperationError):
			self._adapter.connect();

	def test_connect_does_not_swallow_the_original_error(self) -> None:
		"""La excepción traducida conserva la original como causa."""
		original = pymysql.err.OperationalError(2003, "sin servidor");
		self._connect_mock.side_effect = original;
		with self.assertRaises(DatabaseOperationError) as context:
			self._adapter.connect();
		self.assertIs(original, context.exception.__cause__);

	def test_constructor_does_not_connect(self) -> None:
		"""Crear el adaptador no abre ninguna conexión: solo se conecta al llamar a una operación."""
		MySQLAdapter("otro", 3306, "u", "p", "b");
		self._connect_mock.assert_not_called();

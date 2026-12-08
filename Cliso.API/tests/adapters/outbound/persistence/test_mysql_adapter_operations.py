import unittest;
from typing import Any;
from unittest.mock import MagicMock, patch;

import pymysql;

from app.adapters.outbound.persistence import (
	DatabaseAlreadyExistsError,
	DatabaseNotFoundError,
	DatabaseOperationError,
	MySQLAdapter,
);


class TestMySQLAdapterOperations(unittest.TestCase):
	"""Pruebas de exists, delete, create y load_basic_data de MySQLAdapter con conexiones dobles (sin servidor).

	Comprueban el flujo y el manejo de errores, no el SQL real, que solo valida un servidor MySQL.
	"""

	def setUp(self) -> None:
		"""Sustituye `pymysql.connect` por un doble y crea el adaptador."""
		self._patcher = patch("pymysql.connect");
		self._connect_mock: MagicMock = self._patcher.start();
		self._adapter = MySQLAdapter("servidor", 3306, "usuario", "clave", "mi_base");

	def tearDown(self) -> None:
		"""Restaura `pymysql.connect`."""
		self._patcher.stop();

	def test_exists_true_when_the_schema_is_listed(self) -> None:
		"""exists es True si information_schema devuelve una fila, y consulta por el nombre configurado."""
		connection = self._connection_with_row({"1": 1});
		self._connect_mock.return_value = connection;
		self.assertTrue(self._adapter.exists());
		parameters = connection.cursor.return_value.execute.call_args.args[1];
		self.assertEqual(("mi_base",), parameters);
		connection.close.assert_called_once();

	def test_exists_false_when_the_schema_is_not_listed(self) -> None:
		"""exists es False si la consulta no devuelve filas."""
		self._connect_mock.return_value = self._connection_with_row(None);
		self.assertFalse(self._adapter.exists());

	def test_exists_connects_to_the_server_without_database(self) -> None:
		"""exists conecta solo al servidor (database=None), porque la base puede no existir."""
		self._connect_mock.return_value = self._connection_with_row(None);
		self._adapter.exists();
		self.assertIsNone(self._connect_mock.call_args.kwargs["database"]);

	def test_exists_query_error_raises_operation_error_and_closes(self) -> None:
		"""Si falla la consulta, exists lanza DatabaseOperationError y cierra la conexión."""
		connection = self._connection_with_row(None);
		connection.cursor.return_value.execute.side_effect = pymysql.err.OperationalError(2013, "conexión perdida");
		self._connect_mock.return_value = connection;
		with self.assertRaises(DatabaseOperationError):
			self._adapter.exists();
		connection.close.assert_called_once();

	def test_exists_without_server_raises_operation_error(self) -> None:
		"""Sin servidor, exists lanza DatabaseOperationError (no 'no existe')."""
		self._connect_mock.side_effect = pymysql.err.OperationalError(2003, "sin servidor");
		with self.assertRaises(DatabaseOperationError):
			self._adapter.exists();

	def test_delete_missing_database_raises_not_found_without_drop(self) -> None:
		"""delete de una base inexistente lanza DatabaseNotFoundError y no ejecuta DROP."""
		connection = self._connection_with_row(None);
		self._connect_mock.return_value = connection;
		with self.assertRaises(DatabaseNotFoundError):
			self._adapter.delete();
		for call in connection.cursor.return_value.execute.call_args_list:
			self.assertNotIn("DROP", call.args[0]);

	def test_delete_drops_the_configured_database(self) -> None:
		"""delete de una base existente ejecuta DROP DATABASE con el nombre entre comillas invertidas."""
		exists_connection = self._connection_with_row({"1": 1});
		drop_connection = self._connection_with_row(None);
		self._connect_mock.side_effect = [exists_connection, drop_connection];
		self._adapter.delete();
		drop_connection.cursor.return_value.execute.assert_called_once_with("DROP DATABASE `mi_base`");
		drop_connection.close.assert_called_once();

	def test_delete_drop_error_raises_operation_error_and_closes(self) -> None:
		"""Si el servidor no permite borrar, delete lanza DatabaseOperationError y cierra la conexión."""
		exists_connection = self._connection_with_row({"1": 1});
		drop_connection = self._connection_with_row(None);
		drop_connection.cursor.return_value.execute.side_effect = pymysql.err.OperationalError(1044, "acceso denegado");
		self._connect_mock.side_effect = [exists_connection, drop_connection];
		with self.assertRaises(DatabaseOperationError):
			self._adapter.delete();
		drop_connection.close.assert_called_once();

	def test_create_existing_database_raises_already_exists(self) -> None:
		"""create de una base que ya existe lanza DatabaseAlreadyExistsError sin crear nada."""
		connection = self._connection_with_row({"1": 1});
		self._connect_mock.return_value = connection;
		with self.assertRaises(DatabaseAlreadyExistsError):
			self._adapter.create();
		for call in connection.cursor.return_value.execute.call_args_list:
			self.assertNotIn("CREATE DATABASE", call.args[0]);

	def test_create_runs_schema_and_commits(self) -> None:
		"""create crea la base en utf8mb4, ejecuta las 6 sentencias del esquema, confirma y cierra ambas conexiones."""
		exists_connection = self._connection_with_row(None);
		server_connection = self._connection_with_row(None);
		database_connection = self._connection_with_row(None);
		self._connect_mock.side_effect = [exists_connection, server_connection, database_connection];
		self._adapter.create();
		server_connection.cursor.return_value.execute.assert_called_once_with("CREATE DATABASE `mi_base` CHARACTER SET utf8mb4");
		self.assertEqual(6, database_connection.cursor.return_value.execute.call_count);
		database_connection.commit.assert_called_once();
		database_connection.close.assert_called_once();
		server_connection.close.assert_called_once();

	def test_create_schema_failure_drops_the_new_database(self) -> None:
		"""Si falla el esquema, create borra la base recién creada y lanza DatabaseOperationError."""
		exists_connection = self._connection_with_row(None);
		server_connection = self._connection_with_row(None);
		database_connection = self._connection_with_row(None);
		database_connection.cursor.return_value.execute.side_effect = pymysql.err.ProgrammingError(1064, "sintaxis");
		self._connect_mock.side_effect = [exists_connection, server_connection, database_connection];
		with self.assertRaises(DatabaseOperationError):
			self._adapter.create();
		queries = [call.args[0] for call in server_connection.cursor.return_value.execute.call_args_list];
		self.assertEqual(["CREATE DATABASE `mi_base` CHARACTER SET utf8mb4", "DROP DATABASE `mi_base`"], queries);
		database_connection.commit.assert_not_called();
		database_connection.close.assert_called_once();
		server_connection.close.assert_called_once();

	def test_load_basic_data_runs_the_insert_and_commits(self) -> None:
		"""load_basic_data ejecuta los INSERT de los datos básicos (tipos de pieza y parámetros), confirma y cierra la conexión."""
		connection = self._connection_with_row(None);
		self._connect_mock.return_value = connection;
		self._adapter.load_basic_data();
		execute = connection.cursor.return_value.execute;
		self.assertEqual(2, execute.call_count);
		self.assertTrue(execute.call_args_list[0].args[0].startswith("INSERT INTO visualization_piece_type"));
		self.assertTrue(execute.call_args_list[1].args[0].startswith("INSERT INTO application_parameter"));
		connection.commit.assert_called_once();
		connection.close.assert_called_once();

	def test_load_basic_data_missing_database_raises_not_found(self) -> None:
		"""load_basic_data sobre una base inexistente lanza DatabaseNotFoundError (error 1049 al conectar)."""
		self._connect_mock.side_effect = pymysql.err.OperationalError(1049, "Unknown database");
		with self.assertRaises(DatabaseNotFoundError):
			self._adapter.load_basic_data();

	@staticmethod
	def _connection_with_row(row: dict[str, Any] | None) -> MagicMock:
		"""Crea una conexión doble cuyo cursor devuelve la fila indicada con fetchone.

		Args:
			row: Fila que devuelve fetchone (None si no hay resultado).

		Returns:
			La conexión doble.
		"""
		connection = MagicMock();
		connection.cursor.return_value.fetchone.return_value = row;
		return connection;

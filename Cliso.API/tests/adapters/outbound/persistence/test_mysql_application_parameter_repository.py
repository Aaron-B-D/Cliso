import unittest;
from typing import Any;
from unittest.mock import MagicMock;

import pymysql;

from app.adapters.outbound.persistence import (
	DatabaseConnectionProviderBase,
	DatabaseOperationError,
	MySQLApplicationParameterRepository,
);
from app.application.exceptions import ApplicationParameterNotFoundError, PersistenceError;
from app.domain.models import ApplicationParameterType;


class TestMySQLApplicationParameterRepository(unittest.TestCase):
	"""Pruebas de MySQLApplicationParameterRepository con un proveedor de conexiones doble (sin servidor).

	El SQL real solo lo valida un servidor MySQL; aquí se comprueba la traducción de errores a `PersistenceError`, la
	conversión de filas, y que la conexión se deshace y se cierra siempre.
	"""

	# region PUBLIC METHODS

	def setUp(self) -> None:
		"""Crea un proveedor doble que entrega siempre la misma conexión doble, y el repositorio."""
		self._connection = MagicMock();
		self._cursor = self._connection.cursor.return_value;
		self._provider = MagicMock(spec=DatabaseConnectionProviderBase);
		self._provider.connect.return_value = self._connection;
		self._repository = MySQLApplicationParameterRepository(self._provider);

	def test_unreachable_database_raises_persistence_error(self) -> None:
		"""Si el proveedor no puede conectar, cada operación lanza PersistenceError."""
		self._provider.connect.side_effect = DatabaseOperationError("sin servidor");

		with self.assertRaises(PersistenceError):
			self._repository.get_all();
		with self.assertRaises(PersistenceError):
			self._repository.get_by_type(ApplicationParameterType.LANGUAGE);
		with self.assertRaises(PersistenceError):
			self._repository.update(ApplicationParameterType.LANGUAGE, "en-US");

	def test_get_all_converts_rows_field_by_field(self) -> None:
		"""get_all convierte cada fila en un parámetro con su tipo, valor por defecto y valor actual, y cierra."""
		self._cursor.fetchall.return_value = [
			self._row("LANGUAGE", "es-ES", "en-US"),
			self._row("BIM_MODELS_REFRESH_INTERVAL", "30000", "30000"),
		];

		parameters = self._repository.get_all();

		self.assertEqual(
			[ApplicationParameterType.LANGUAGE, ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL],
			[parameter.type for parameter in parameters],
		);
		self.assertEqual("es-ES", parameters[0].default_value);
		self.assertEqual("en-US", parameters[0].value);
		self._connection.close.assert_called_once();

	def test_get_all_query_error_raises_persistence_error_and_closes(self) -> None:
		"""Un error de MySQL en get_all es PersistenceError y la conexión se cierra."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(2013, "conexión perdida");

		with self.assertRaises(PersistenceError):
			self._repository.get_all();

		self._connection.close.assert_called_once();

	def test_get_all_unknown_type_raises_persistence_error_and_closes(self) -> None:
		"""Una fila con un tipo de parámetro desconocido es PersistenceError en get_all."""
		self._cursor.fetchall.return_value = [self._row("DESCONOCIDO", "a", "b")];

		with self.assertRaises(PersistenceError):
			self._repository.get_all();

		self._connection.close.assert_called_once();

	def test_get_by_type_returns_the_parameter_and_uses_a_query_parameter(self) -> None:
		"""get_by_type convierte la fila y el tipo viaja como parámetro `%s`, no dentro del texto del SQL."""
		self._cursor.fetchone.return_value = self._row("LANGUAGE", "es-ES", "en-US");

		parameter = self._repository.get_by_type(ApplicationParameterType.LANGUAGE);

		self.assertEqual("en-US", parameter.value);
		self.assertIn("%s", self._cursor.execute.call_args.args[0]);
		self.assertEqual(("LANGUAGE",), self._cursor.execute.call_args.args[1]);
		self._connection.close.assert_called_once();

	def test_get_by_type_without_row_raises_not_found_and_closes(self) -> None:
		"""Sin fila, get_by_type lanza ApplicationParameterNotFoundError y cierra la conexión."""
		self._cursor.fetchone.return_value = None;

		with self.assertRaises(ApplicationParameterNotFoundError):
			self._repository.get_by_type(ApplicationParameterType.LANGUAGE);

		self._connection.close.assert_called_once();

	def test_get_by_type_query_error_raises_persistence_error_and_closes(self) -> None:
		"""Un error de MySQL en get_by_type es PersistenceError y se cierra la conexión."""
		self._cursor.execute.side_effect = pymysql.err.ProgrammingError(1064, "sintaxis");

		with self.assertRaises(PersistenceError):
			self._repository.get_by_type(ApplicationParameterType.LANGUAGE);

		self._connection.close.assert_called_once();

	def test_get_by_type_unknown_type_in_row_raises_persistence_error(self) -> None:
		"""Una fila con un tipo desconocido es PersistenceError en get_by_type."""
		self._cursor.fetchone.return_value = self._row("DESCONOCIDO", "a", "b");

		with self.assertRaises(PersistenceError):
			self._repository.get_by_type(ApplicationParameterType.LANGUAGE);

	def test_update_commits_and_closes(self) -> None:
		"""update correcto envía el valor y el tipo como parámetros, confirma y cierra."""
		self._cursor.rowcount = 1;

		self._repository.update(ApplicationParameterType.LANGUAGE, "en-US");

		self.assertEqual(("en-US", "LANGUAGE"), self._cursor.execute.call_args.args[1]);
		self._connection.commit.assert_called_once();
		self._connection.close.assert_called_once();

	def test_update_without_matching_rows_raises_not_found(self) -> None:
		"""Con rowcount 0, update lanza ApplicationParameterNotFoundError y cierra la conexión."""
		self._cursor.rowcount = 0;

		with self.assertRaises(ApplicationParameterNotFoundError):
			self._repository.update(ApplicationParameterType.LANGUAGE, "en-US");

		self._connection.close.assert_called_once();

	def test_update_error_raises_persistence_error_and_rolls_back(self) -> None:
		"""Un error de MySQL en update es PersistenceError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(1205, "tiempo de espera");

		with self.assertRaises(PersistenceError):
			self._repository.update(ApplicationParameterType.LANGUAGE, "en-US");

		self._connection.rollback.assert_called_once();
		self._connection.commit.assert_not_called();
		self._connection.close.assert_called_once();

	# endregion PUBLIC METHODS

	# region PRIVATE STATIC METHODS

	@staticmethod
	def _row(parameter_type: str, default_value: str, current_value: str) -> dict[str, Any]:
		"""Crea una fila de la tabla `application_parameter` como la entrega `DictCursor`.

		Args:
			parameter_type: Texto del tipo.
			default_value: Valor por defecto.
			current_value: Valor actual.

		Returns:
			La fila, como diccionario por nombre de columna.
		"""
		return {"type": parameter_type, "default_value": default_value, "current_value": current_value};

	# endregion PRIVATE STATIC METHODS

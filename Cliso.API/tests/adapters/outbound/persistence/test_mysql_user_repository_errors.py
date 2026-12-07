import unittest;
from typing import Any;
from unittest.mock import MagicMock;

import pymysql;

from app.adapters.outbound.persistence import DatabaseConnectionProviderBase, DatabaseOperationError, MySQLUserRepository;
from app.application.exceptions import PersistenceError, UserAlreadyExistsError, UserNotFoundError;
from tests.builders import UserBuilder;


class TestMySQLUserRepositoryErrors(unittest.TestCase):
	"""Pruebas del manejo de errores de PyMySQL en MySQLUserRepository, con un proveedor de conexiones doble (sin servidor).

	El SQL real solo lo valida un servidor MySQL; aquí se comprueba que cada error se traduce a la excepción de
	aplicación correcta y que la conexión se deshace y se cierra siempre.
	"""

	def setUp(self) -> None:
		"""Crea un proveedor doble que entrega siempre la misma conexión doble, y el repositorio."""
		self._connection = MagicMock();
		self._cursor = self._connection.cursor.return_value;
		self._provider = MagicMock(spec=DatabaseConnectionProviderBase);
		self._provider.connect.return_value = self._connection;
		self._repository = MySQLUserRepository(self._provider);

	def test_unreachable_database_raises_persistence_error(self) -> None:
		"""Si el proveedor no puede conectar, cada operación lanza PersistenceError."""
		self._provider.connect.side_effect = DatabaseOperationError("sin servidor");
		with self.assertRaises(PersistenceError):
			self._repository.get_all();
		with self.assertRaises(PersistenceError):
			self._repository.get_by_id(1);
		with self.assertRaises(PersistenceError):
			self._repository.get_by_nick("ana");
		with self.assertRaises(PersistenceError):
			self._repository.add(UserBuilder.build());
		with self.assertRaises(PersistenceError):
			self._repository.update(UserBuilder.build(id=1));
		with self.assertRaises(PersistenceError):
			self._repository.deactivate(1);
		with self.assertRaises(PersistenceError):
			self._repository.delete(1);

	def test_get_all_query_error_raises_persistence_error_and_closes(self) -> None:
		"""Un error de MySQL en get_all es PersistenceError y la conexión se cierra."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(2013, "conexión perdida");
		with self.assertRaises(PersistenceError):
			self._repository.get_all();
		self._connection.close.assert_called_once();

	def test_get_all_converts_rows(self) -> None:
		"""get_all convierte las filas que devuelve MySQL en usuarios, en el orden recibido."""
		self._cursor.fetchall.return_value = [self._row(1, "ana"), self._row(2, "beto")];
		users = self._repository.get_all();
		self.assertEqual(["ana", "beto"], [user.nick for user in users]);
		self._connection.close.assert_called_once();

	def test_get_all_invalid_role_raises_persistence_error(self) -> None:
		"""Una fila con un rol no válido es PersistenceError en get_all."""
		self._cursor.fetchall.return_value = [self._row(1, "ana", role="SUPERMAN")];
		with self.assertRaises(PersistenceError):
			self._repository.get_all();
		self._connection.close.assert_called_once();

	def test_get_by_id_without_row_raises_not_found(self) -> None:
		"""Sin fila, get_by_id lanza UserNotFoundError y cierra la conexión."""
		self._cursor.fetchone.return_value = None;
		with self.assertRaises(UserNotFoundError):
			self._repository.get_by_id(5);
		self._connection.close.assert_called_once();

	def test_get_by_id_uses_parameter_not_concatenation(self) -> None:
		"""El identificador viaja como parámetro `%s`, nunca dentro del texto del SQL."""
		self._cursor.fetchone.return_value = self._row(5, "ana");
		self._repository.get_by_id(5);
		query = self._cursor.execute.call_args.args[0];
		self.assertIn("%s", query);
		self.assertEqual((5,), self._cursor.execute.call_args.args[1]);

	def test_get_by_id_excludes_inactive_unless_requested(self) -> None:
		"""Por defecto get_by_id filtra por `active`; con include_inactive no."""
		self._cursor.fetchone.return_value = self._row(5, "ana");
		self._repository.get_by_id(5);
		self.assertIn("active = TRUE", self._cursor.execute.call_args.args[0]);
		self._repository.get_by_id(5, include_inactive=True);
		self.assertNotIn("active", self._cursor.execute.call_args.args[0].split("WHERE")[1]);

	def test_get_by_nick_query_error_raises_persistence_error(self) -> None:
		"""Un error de MySQL en get_by_nick es PersistenceError y se cierra la conexión."""
		self._cursor.execute.side_effect = pymysql.err.ProgrammingError(1064, "sintaxis");
		with self.assertRaises(PersistenceError):
			self._repository.get_by_nick("ana");
		self._connection.close.assert_called_once();

	def test_add_duplicate_nick_raises_already_exists_and_rolls_back(self) -> None:
		"""El IntegrityError (clave UNIQUE de `nick`) es UserAlreadyExistsError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.IntegrityError(1062, "Duplicate entry");
		with self.assertRaises(UserAlreadyExistsError):
			self._repository.add(UserBuilder.build(nick="ana"));
		self._connection.rollback.assert_called_once();
		self._connection.commit.assert_not_called();
		self._connection.close.assert_called_once();

	def test_add_other_error_raises_persistence_error_and_rolls_back(self) -> None:
		"""Cualquier otro error de MySQL al insertar es PersistenceError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(2013, "conexión perdida");
		with self.assertRaises(PersistenceError):
			self._repository.add(UserBuilder.build());
		self._connection.rollback.assert_called_once();
		self._connection.close.assert_called_once();

	def test_add_assigns_the_generated_id_and_commits(self) -> None:
		"""add pone en el usuario el `lastrowid` que da MySQL y confirma."""
		self._cursor.lastrowid = 42;
		user = self._repository.add(UserBuilder.build(nick="ana"));
		self.assertEqual(42, user.id);
		self._connection.commit.assert_called_once();
		self._connection.close.assert_called_once();

	def test_add_without_generated_id_raises_persistence_error(self) -> None:
		"""Si MySQL no devuelve `lastrowid` (None), add lanza PersistenceError."""
		self._cursor.lastrowid = None;
		with self.assertRaises(PersistenceError):
			self._repository.add(UserBuilder.build());

	def test_update_without_matching_rows_raises_not_found(self) -> None:
		"""Con rowcount 0, update lanza UserNotFoundError (con FOUND_ROWS significa que no hay usuario activo)."""
		self._cursor.rowcount = 0;
		with self.assertRaises(UserNotFoundError):
			self._repository.update(UserBuilder.build(id=9));
		self._connection.close.assert_called_once();

	def test_update_sets_update_date(self) -> None:
		"""update correcto confirma y anota la fecha de modificación en el usuario."""
		self._cursor.rowcount = 1;
		user = UserBuilder.build(id=9);
		self._repository.update(user);
		self.assertIsNotNone(user.update_date);
		self._connection.commit.assert_called_once();

	def test_update_error_raises_persistence_error_and_rolls_back(self) -> None:
		"""Un error de MySQL en update es PersistenceError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(1205, "tiempo de espera");
		with self.assertRaises(PersistenceError):
			self._repository.update(UserBuilder.build(id=9));
		self._connection.rollback.assert_called_once();
		self._connection.close.assert_called_once();

	def test_deactivate_without_matching_rows_raises_not_found(self) -> None:
		"""Con rowcount 0, deactivate lanza UserNotFoundError."""
		self._cursor.rowcount = 0;
		with self.assertRaises(UserNotFoundError):
			self._repository.deactivate(9);
		self._connection.close.assert_called_once();

	def test_delete_without_deleted_rows_rolls_back_and_raises_not_found(self) -> None:
		"""Si no se borra ningún usuario, delete deshace la transacción y lanza UserNotFoundError."""
		self._cursor.rowcount = 0;
		with self.assertRaises(UserNotFoundError):
			self._repository.delete(9);
		self._connection.rollback.assert_called_once();
		self._connection.commit.assert_not_called();

	def test_delete_removes_visualizations_before_the_user(self) -> None:
		"""delete borra primero las visualizaciones (clave foránea) y después el usuario, y confirma."""
		self._cursor.rowcount = 1;
		self._repository.delete(9);
		queries = [call.args[0] for call in self._cursor.execute.call_args_list];
		self.assertEqual(2, len(queries));
		self.assertTrue(queries[0].startswith("DELETE FROM visualization"));
		self.assertTrue(queries[1].startswith("DELETE FROM user"));
		self._connection.commit.assert_called_once();
		self._connection.close.assert_called_once();

	def test_delete_error_raises_persistence_error_and_rolls_back(self) -> None:
		"""Un error de MySQL en delete es PersistenceError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(1451, "restricción de clave foránea");
		with self.assertRaises(PersistenceError):
			self._repository.delete(9);
		self._connection.rollback.assert_called_once();
		self._connection.close.assert_called_once();

	@staticmethod
	def _row(user_id: int, nick: str, role: str = "OPERATOR") -> dict[str, Any]:
		"""Crea una fila de la tabla `user` como la entrega `DictCursor`.

		Args:
			user_id: Identificador.
			nick: Alias.
			role: Texto del rol.

		Returns:
			La fila, como diccionario por nombre de columna.
		"""
		return {
			"id": user_id,
			"nick": nick,
			"name": "Nombre",
			"surname": "Apellidos",
			"password": "hash",
			"role": role,
			"active": 1,
			"creation_date": None,
			"update_date": None,
		};

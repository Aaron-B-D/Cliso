import unittest;
from datetime import datetime;
from typing import Any;
from unittest.mock import MagicMock;

import pymysql;

from app.adapters.outbound.persistence import DatabaseConnectionProviderBase, DatabaseOperationError, MySQLBIMModelRepository;
from app.application.exceptions import BIMModelNotFoundError, PersistenceError;
from tests.builders import BIMModelBuilder;


class TestMySQLBIMModelRepository(unittest.TestCase):
	"""Pruebas de MySQLBIMModelRepository con un proveedor de conexiones doble (sin servidor).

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
		self._repository = MySQLBIMModelRepository(self._provider);

	def test_unreachable_database_raises_persistence_error(self) -> None:
		"""Si el proveedor no puede conectar, cada operación lanza PersistenceError."""
		self._provider.connect.side_effect = DatabaseOperationError("sin servidor");

		with self.assertRaises(PersistenceError):
			self._repository.get_all();
		with self.assertRaises(PersistenceError):
			self._repository.get_by_id(1);
		with self.assertRaises(PersistenceError):
			self._repository.add(BIMModelBuilder.build());
		with self.assertRaises(PersistenceError):
			self._repository.update(BIMModelBuilder.build(id=1));
		with self.assertRaises(PersistenceError):
			self._repository.deactivate(1);
		with self.assertRaises(PersistenceError):
			self._repository.delete(1);

	def test_get_all_converts_rows_in_the_order_received(self) -> None:
		"""get_all convierte las filas de MySQL en modelos y cierra la conexión."""
		self._cursor.fetchall.return_value = [self._row(1, "A"), self._row(2, "B")];

		models = self._repository.get_all();

		self.assertEqual(["A", "B"], [model.name for model in models]);
		self._connection.close.assert_called_once();

	def test_get_all_query_error_raises_persistence_error_and_closes(self) -> None:
		"""Un error de MySQL en get_all es PersistenceError y la conexión se cierra."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(2013, "conexión perdida");

		with self.assertRaises(PersistenceError):
			self._repository.get_all();

		self._connection.close.assert_called_once();

	def test_row_is_converted_field_by_field(self) -> None:
		"""Cada columna llega a su campo del modelo y `active` (0 o 1 en MySQL) se convierte en bool."""
		creation = datetime(2025, 3, 4, 5, 6, 7);
		update = datetime(2025, 4, 5, 6, 7, 8);
		self._cursor.fetchone.return_value = self._row(7, "Torre", active=0, creation_date=creation, update_date=update);

		model = self._repository.get_by_id(7, include_inactive=True);

		self.assertEqual(7, model.id);
		self.assertEqual("Torre", model.name);
		self.assertEqual("Descripción", model.description);
		self.assertEqual("Observaciones", model.observations);
		self.assertEqual("torre.ifc", model.file_name);
		self.assertEqual("stored.ifc", model.stored_file_name);
		self.assertIs(False, model.active);
		self.assertEqual(creation, model.creation_date);
		self.assertEqual(update, model.update_date);

	def test_missing_column_raises_key_error(self) -> None:
		"""Una fila sin alguna columna esperada falla en voz alta, no con un valor por defecto."""
		row = self._row(7, "Torre");
		del row["name"];
		self._cursor.fetchone.return_value = row;

		with self.assertRaises(KeyError):
			self._repository.get_by_id(7);

	def test_get_by_id_without_row_raises_not_found_and_closes(self) -> None:
		"""Sin fila, get_by_id lanza BIMModelNotFoundError y cierra la conexión."""
		self._cursor.fetchone.return_value = None;

		with self.assertRaises(BIMModelNotFoundError):
			self._repository.get_by_id(5);

		self._connection.close.assert_called_once();

	def test_get_by_id_uses_parameter_and_filters_active_unless_requested(self) -> None:
		"""El identificador viaja como parámetro `%s`; por defecto se filtra por `active` y con include_inactive no."""
		self._cursor.fetchone.return_value = self._row(5, "A");

		self._repository.get_by_id(5);

		query = self._cursor.execute.call_args.args[0];
		self.assertIn("%s", query);
		self.assertIn("active = TRUE", query);
		self.assertEqual((5,), self._cursor.execute.call_args.args[1]);

		self._repository.get_by_id(5, include_inactive=True);

		self.assertNotIn("active", self._cursor.execute.call_args.args[0].split("WHERE")[1]);

	def test_get_by_id_query_error_raises_persistence_error_and_closes(self) -> None:
		"""Un error de MySQL en get_by_id es PersistenceError y se cierra la conexión."""
		self._cursor.execute.side_effect = pymysql.err.ProgrammingError(1064, "sintaxis");

		with self.assertRaises(PersistenceError):
			self._repository.get_by_id(5);

		self._connection.close.assert_called_once();

	def test_add_assigns_the_generated_id_and_commits(self) -> None:
		"""add pone en el modelo el `lastrowid` que da MySQL, confirma y cierra."""
		self._cursor.lastrowid = 42;

		model = self._repository.add(BIMModelBuilder.build());

		self.assertEqual(42, model.id);
		self._connection.commit.assert_called_once();
		self._connection.rollback.assert_not_called();
		self._connection.close.assert_called_once();

	def test_add_error_raises_persistence_error_and_rolls_back(self) -> None:
		"""Un error de MySQL al insertar es PersistenceError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(2013, "conexión perdida");

		with self.assertRaises(PersistenceError):
			self._repository.add(BIMModelBuilder.build());

		self._connection.rollback.assert_called_once();
		self._connection.commit.assert_not_called();
		self._connection.close.assert_called_once();

	def test_add_without_generated_id_raises_persistence_error(self) -> None:
		"""Si MySQL no devuelve `lastrowid` (None), add lanza PersistenceError y la conexión se cierra."""
		self._cursor.lastrowid = None;

		with self.assertRaises(PersistenceError):
			self._repository.add(BIMModelBuilder.build());

		self._connection.close.assert_called_once();

	def test_update_without_matching_rows_raises_not_found(self) -> None:
		"""Con rowcount 0, update lanza BIMModelNotFoundError y cierra la conexión."""
		self._cursor.rowcount = 0;

		with self.assertRaises(BIMModelNotFoundError):
			self._repository.update(BIMModelBuilder.build(id=9));

		self._connection.close.assert_called_once();

	def test_update_sets_update_date_and_commits(self) -> None:
		"""update correcto confirma, cierra y anota la fecha de modificación en el modelo."""
		self._cursor.rowcount = 1;
		model = BIMModelBuilder.build(id=9);

		self._repository.update(model);

		self.assertIsNotNone(model.update_date);
		self._connection.commit.assert_called_once();
		self._connection.close.assert_called_once();

	def test_update_error_raises_persistence_error_and_rolls_back(self) -> None:
		"""Un error de MySQL en update es PersistenceError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(1205, "tiempo de espera");

		with self.assertRaises(PersistenceError):
			self._repository.update(BIMModelBuilder.build(id=9));

		self._connection.rollback.assert_called_once();
		self._connection.close.assert_called_once();

	def test_deactivate_without_matching_rows_raises_not_found(self) -> None:
		"""Con rowcount 0, deactivate lanza BIMModelNotFoundError."""
		self._cursor.rowcount = 0;

		with self.assertRaises(BIMModelNotFoundError):
			self._repository.deactivate(9);

		self._connection.close.assert_called_once();

	def test_deactivate_error_raises_persistence_error_and_rolls_back(self) -> None:
		"""Un error de MySQL en deactivate es PersistenceError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(1205, "tiempo de espera");

		with self.assertRaises(PersistenceError):
			self._repository.deactivate(9);

		self._connection.rollback.assert_called_once();
		self._connection.close.assert_called_once();

	def test_delete_removes_visualizations_before_the_model_and_commits(self) -> None:
		"""delete borra primero las visualizaciones (clave foránea) y después el modelo, y confirma."""
		self._cursor.rowcount = 1;

		self._repository.delete(9);

		queries = [call.args[0] for call in self._cursor.execute.call_args_list];
		self.assertEqual(2, len(queries));
		self.assertTrue(queries[0].startswith("DELETE FROM visualization"));
		self.assertTrue(queries[1].startswith("DELETE FROM bim_model"));
		self._connection.commit.assert_called_once();
		self._connection.close.assert_called_once();

	def test_delete_without_deleted_rows_rolls_back_and_raises_not_found(self) -> None:
		"""Si no se borra ningún modelo, delete deshace la transacción y lanza BIMModelNotFoundError."""
		self._cursor.rowcount = 0;

		with self.assertRaises(BIMModelNotFoundError):
			self._repository.delete(9);

		self._connection.rollback.assert_called_once();
		self._connection.commit.assert_not_called();
		self._connection.close.assert_called_once();

	def test_delete_error_raises_persistence_error_and_rolls_back(self) -> None:
		"""Un error de MySQL en delete es PersistenceError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(1451, "restricción de clave foránea");

		with self.assertRaises(PersistenceError):
			self._repository.delete(9);

		self._connection.rollback.assert_called_once();
		self._connection.close.assert_called_once();

	# endregion PUBLIC METHODS

	# region PRIVATE STATIC METHODS

	@staticmethod
	def _row(
		model_id: int,
		name: str,
		active: int = 1,
		creation_date: datetime = datetime(2025, 1, 1, 10, 0, 0),
		update_date: datetime | None = None,
	) -> dict[str, Any]:
		"""Crea una fila de la tabla `bim_model` como la entrega `DictCursor`.

		Args:
			model_id: Identificador.
			name: Nombre.
			active: 1 o 0, como devuelve MySQL para BOOLEAN.
			creation_date: Fecha de creación.
			update_date: Fecha de modificación (None si es NULL).

		Returns:
			La fila, como diccionario por nombre de columna.
		"""
		return {
			"id": model_id,
			"name": name,
			"description": "Descripción",
			"observations": "Observaciones",
			"file_name": "torre.ifc",
			"stored_file_name": "stored.ifc",
			"active": active,
			"creation_date": creation_date,
			"update_date": update_date,
		};

	# endregion PRIVATE STATIC METHODS

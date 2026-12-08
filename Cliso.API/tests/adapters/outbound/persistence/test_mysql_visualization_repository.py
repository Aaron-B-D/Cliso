import json;
import unittest;
from datetime import datetime;
from typing import Any;
from unittest.mock import MagicMock, patch;

import pymysql;

from app.adapters.outbound.persistence import (
	DatabaseConnectionProviderBase,
	DatabaseOperationError,
	MySQLVisualizationRepository,
	VisualizationPieceContentMapper,
);
from app.application.exceptions import PersistenceError, VisualizationNotFoundError;
from app.domain.models import BIMModelNamedPoint, BIMModelVisualizationPolylinePiece, VisualizationPiece;
from tests.builders import MarkerPieceBuilder, PolylinePieceBuilder, VisualizationBuilder;


class TestMySQLVisualizationRepository(unittest.TestCase):
	"""Pruebas de MySQLVisualizationRepository con un proveedor de conexiones doble (sin servidor).

	El SQL real solo lo valida un servidor MySQL; aquí se comprueba la traducción de errores a `PersistenceError`, la
	conversión de filas, la transacción de las piezas (confirmar, deshacer ante un fallo) y el cierre de la conexión.
	"""

	# region PUBLIC METHODS

	def setUp(self) -> None:
		"""Crea un proveedor doble que entrega siempre la misma conexión doble, y el repositorio."""
		self._connection = MagicMock();
		self._cursor = self._connection.cursor.return_value;
		self._provider = MagicMock(spec=DatabaseConnectionProviderBase);
		self._provider.connect.return_value = self._connection;
		self._repository = MySQLVisualizationRepository(self._provider);

	# region Conexión y errores

	def test_unreachable_database_raises_persistence_error(self) -> None:
		"""Si el proveedor no puede conectar, cada operación lanza PersistenceError."""
		self._provider.connect.side_effect = DatabaseOperationError("sin servidor");

		with self.assertRaises(PersistenceError):
			self._repository.get_all(None, None, 0);
		with self.assertRaises(PersistenceError):
			self._repository.get_by_id(1, 0);
		with self.assertRaises(PersistenceError):
			self._repository.add(VisualizationBuilder.build());
		with self.assertRaises(PersistenceError):
			self._repository.update(VisualizationBuilder.build(id=1));
		with self.assertRaises(PersistenceError):
			self._repository.deactivate(1);
		with self.assertRaises(PersistenceError):
			self._repository.delete(1);

	def test_get_all_query_error_raises_persistence_error_and_closes(self) -> None:
		"""Un error de MySQL en get_all es PersistenceError y la conexión se cierra."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(2013, "conexión perdida");

		with self.assertRaises(PersistenceError):
			self._repository.get_all(None, None, 0);

		self._connection.close.assert_called_once();

	def test_get_by_id_query_error_raises_persistence_error_and_closes(self) -> None:
		"""Un error de MySQL en get_by_id es PersistenceError y la conexión se cierra."""
		self._cursor.execute.side_effect = pymysql.err.ProgrammingError(1064, "sintaxis");

		with self.assertRaises(PersistenceError):
			self._repository.get_by_id(1, 0);

		self._connection.close.assert_called_once();

	# endregion Conexión y errores

	# region Lectura y conversión

	def test_get_all_converts_rows_without_pieces_at_depth_zero(self) -> None:
		"""Con depth 0, get_all convierte las filas y no consulta las piezas (una sola consulta)."""
		self._cursor.fetchall.return_value = [self._row(1, "A"), self._row(2, "B")];

		visualizations = self._repository.get_all(None, None, 0);

		self.assertEqual(["A", "B"], [visualization.name for visualization in visualizations]);
		self.assertIsNone(visualizations[0].pieces);
		self.assertEqual(1, self._cursor.execute.call_count);
		self._connection.close.assert_called_once();

	def test_get_all_filters_by_model_and_user_with_query_parameters(self) -> None:
		"""Los filtros por modelo y por usuario viajan como parámetros `%s`, en orden."""
		self._cursor.fetchall.return_value = [];

		self._repository.get_all(3, 4, 0);

		query = self._cursor.execute.call_args.args[0];
		self.assertIn("bim_model_id = %s", query);
		self.assertIn("is_public = TRUE OR user_id = %s", query);
		self.assertEqual((3, 4), self._cursor.execute.call_args.args[1]);

	def test_get_all_with_depth_reads_all_the_pieces_in_one_query(self) -> None:
		"""Con depth 1, get_all lee las piezas de todas con una sola consulta más y las reparte por visualización."""
		content = VisualizationPieceContentMapper.to_content(MarkerPieceBuilder.build());
		self._cursor.fetchall.side_effect = [
			[self._row(1, "A"), self._row(2, "B")],
			[
				{"id": 10, "visualization_id": 1, "type": "MARKER", "content_version": 1, "content": content},
				{"id": 11, "visualization_id": 1, "type": "MARKER", "content_version": 1, "content": content},
			],
		];

		visualizations = self._repository.get_all(None, None, 1);

		self.assertEqual(2, self._cursor.execute.call_count);
		self.assertEqual([10, 11], [piece.id for piece in visualizations[0].pieces or []]);
		self.assertEqual([], visualizations[1].pieces);
		self._connection.close.assert_called_once();

	def test_get_all_with_depth_reads_a_polyline_stored_as_json(self) -> None:
		"""Con depth 1, una fila de pieza con JSON de multilínea se lee como una multilínea con sus puntos."""
		points = [BIMModelNamedPoint(x=1.0, y=2.0, z=3.0), BIMModelNamedPoint(x=4.0, y=5.0, z=6.0)];
		content = VisualizationPieceContentMapper.to_content(PolylinePieceBuilder.build(points=points));
		self._cursor.fetchall.side_effect = [
			[self._row(1, "A")],
			[{"id": 10, "visualization_id": 1, "type": "POLYLINE", "content_version": 1, "content": content}],
		];

		visualizations = self._repository.get_all(None, None, 1);

		pieces = visualizations[0].pieces or [];
		self.assertEqual(1, len(pieces));
		assert isinstance(pieces[0], BIMModelVisualizationPolylinePiece);
		self.assertEqual(10, pieces[0].id);
		self.assertEqual(points, pieces[0].points);

	def test_get_all_invalid_piece_content_raises_persistence_error(self) -> None:
		"""Una pieza con contenido no válido (ValueError) es PersistenceError y la conexión se cierra."""
		self._cursor.fetchall.side_effect = [
			[self._row(1, "A")],
			[{"id": 10, "visualization_id": 1, "type": "MARKER", "content_version": 1, "content": "no es json"}],
		];

		with self.assertRaises(PersistenceError):
			self._repository.get_all(None, None, 1);

		self._connection.close.assert_called_once();

	def test_row_is_converted_field_by_field(self) -> None:
		"""Cada columna llega a su campo y `is_public` y `active` (0 o 1 en MySQL) se convierten en bool."""
		creation = datetime(2025, 3, 4, 5, 6, 7);
		update = datetime(2025, 4, 5, 6, 7, 8);
		self._cursor.fetchone.return_value = self._row(
			7, "Vista", is_public=1, active=0, creation_date=creation, update_date=update
		);

		visualization = self._repository.get_by_id(7, 0, include_inactive=True);

		self.assertEqual(7, visualization.id);
		self.assertEqual(2, visualization.user_id);
		self.assertEqual(3, visualization.bim_model_id);
		self.assertEqual("Vista", visualization.name);
		self.assertEqual("Descripción", visualization.description);
		self.assertEqual("Observaciones", visualization.observations);
		self.assertIs(True, visualization.is_public);
		self.assertIs(False, visualization.active);
		self.assertEqual(creation, visualization.creation_date);
		self.assertEqual(update, visualization.update_date);
		self.assertIsNone(visualization.pieces);

	def test_missing_column_raises_key_error(self) -> None:
		"""Una fila sin alguna columna esperada falla en voz alta, no con un valor por defecto."""
		row = self._row(7, "Vista");
		del row["name"];
		self._cursor.fetchone.return_value = row;

		with self.assertRaises(KeyError):
			self._repository.get_by_id(7, 0);

	def test_get_by_id_with_depth_reads_the_pieces(self) -> None:
		"""Con depth 1, get_by_id lee también las piezas de la visualización."""
		content = VisualizationPieceContentMapper.to_content(MarkerPieceBuilder.build());
		self._cursor.fetchone.return_value = self._row(7, "Vista");
		self._cursor.fetchall.return_value = [{"id": 10, "type": "MARKER", "content_version": 1, "content": content}];

		visualization = self._repository.get_by_id(7, 1);

		self.assertEqual([10], [piece.id for piece in visualization.pieces or []]);
		self.assertEqual(2, self._cursor.execute.call_count);
		self._connection.close.assert_called_once();

	def test_get_by_id_without_row_raises_not_found_and_closes(self) -> None:
		"""Sin fila, get_by_id lanza VisualizationNotFoundError y cierra la conexión."""
		self._cursor.fetchone.return_value = None;

		with self.assertRaises(VisualizationNotFoundError):
			self._repository.get_by_id(5, 0);

		self._connection.close.assert_called_once();

	def test_get_by_id_filters_active_unless_requested(self) -> None:
		"""Por defecto get_by_id filtra por `active`; con include_inactive no."""
		self._cursor.fetchone.return_value = self._row(5, "A");

		self._repository.get_by_id(5, 0);

		self.assertIn("active = TRUE", self._cursor.execute.call_args.args[0]);

		self._repository.get_by_id(5, 0, include_inactive=True);

		self.assertNotIn("active", self._cursor.execute.call_args.args[0].split("WHERE")[1]);

	# endregion Lectura y conversión

	# region Transacción de las piezas

	def test_add_inserts_the_visualization_and_its_pieces_in_one_transaction(self) -> None:
		"""add inserta la fila y cada pieza, anota los ids, confirma una sola vez y cierra."""
		self._cursor.lastrowid = 42;
		pieces: list[VisualizationPiece] = [MarkerPieceBuilder.build(), MarkerPieceBuilder.build()];
		visualization = VisualizationBuilder.build(pieces=pieces);

		result = self._repository.add(visualization);

		self.assertEqual(42, result.id);
		self.assertEqual(3, self._cursor.execute.call_count);
		self.assertTrue(self._cursor.execute.call_args_list[1].args[0].startswith("INSERT INTO visualization_piece"));
		self.assertEqual(42, self._cursor.execute.call_args_list[1].args[1][0]);
		self.assertEqual([42, 42], [piece.id for piece in pieces]);
		self._connection.commit.assert_called_once();
		self._connection.rollback.assert_not_called();
		self._connection.close.assert_called_once();

	def test_add_stores_a_polyline_as_json_with_its_type_and_points_in_order(self) -> None:
		"""add guarda una multilínea con su tipo y su versión en columnas propias y sus puntos, en el orden en que se unen, en el JSON."""
		self._cursor.lastrowid = 42;
		points = [BIMModelNamedPoint(x=1.0, y=2.0, z=3.0), BIMModelNamedPoint(x=4.0, y=5.0, z=6.0)];
		visualization = VisualizationBuilder.build(pieces=[PolylinePieceBuilder.build(points=points)]);

		self._repository.add(visualization);

		parameters = self._cursor.execute.call_args_list[1].args[1];
		content = json.loads(parameters[3]);
		self.assertEqual("POLYLINE", parameters[1]);
		self.assertEqual(1, parameters[2]);
		self.assertNotIn("type", content);
		self.assertEqual(
			[
				{"x": 1.0, "y": 2.0, "z": 3.0, "name": "", "description": ""},
				{"x": 4.0, "y": 5.0, "z": 6.0, "name": "", "description": ""},
			],
			content["points"],
		);
		self._connection.commit.assert_called_once();

	def test_add_without_pieces_inserts_only_the_visualization(self) -> None:
		"""Con `pieces` a None, add solo inserta la fila de la visualización."""
		self._cursor.lastrowid = 42;

		self._repository.add(VisualizationBuilder.build(pieces=None));

		self.assertEqual(1, self._cursor.execute.call_count);
		self._connection.commit.assert_called_once();

	def test_add_piece_insert_failure_rolls_back_and_closes(self) -> None:
		"""Si falla la inserción de una pieza, add deshace toda la transacción, no confirma y cierra."""
		self._cursor.lastrowid = 42;
		self._cursor.execute.side_effect = [None, pymysql.err.OperationalError(2013, "conexión perdida")];
		visualization = VisualizationBuilder.build(pieces=[MarkerPieceBuilder.build()]);

		with self.assertRaises(PersistenceError):
			self._repository.add(visualization);

		self._connection.rollback.assert_called_once();
		self._connection.commit.assert_not_called();
		self._connection.close.assert_called_once();
		self.assertIsNone(visualization.id);

	def test_add_unsupported_piece_rolls_back_and_closes(self) -> None:
		"""Si una pieza no se puede convertir a contenido (ValueError), add deshace la transacción y cierra."""
		self._cursor.lastrowid = 42;
		visualization = VisualizationBuilder.build(pieces=[MarkerPieceBuilder.build()]);

		with patch.object(VisualizationPieceContentMapper, "to_content", side_effect=ValueError("tipo no soportado")):
			with self.assertRaises(PersistenceError):
				self._repository.add(visualization);

		self._connection.rollback.assert_called_once();
		self._connection.commit.assert_not_called();
		self._connection.close.assert_called_once();

	def test_add_visualization_insert_failure_rolls_back_and_closes(self) -> None:
		"""Si falla la inserción de la fila, add es PersistenceError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(2013, "conexión perdida");

		with self.assertRaises(PersistenceError):
			self._repository.add(VisualizationBuilder.build());

		self._connection.rollback.assert_called_once();
		self._connection.commit.assert_not_called();
		self._connection.close.assert_called_once();

	def test_add_without_generated_id_raises_persistence_error_without_committing(self) -> None:
		"""Si MySQL no devuelve `lastrowid` (None), add lanza PersistenceError, no confirma y cierra la conexión."""
		self._cursor.lastrowid = None;

		with self.assertRaises(PersistenceError):
			self._repository.add(VisualizationBuilder.build());

		self._connection.commit.assert_not_called();
		self._connection.close.assert_called_once();

	def test_add_piece_without_generated_id_raises_persistence_error_without_committing(self) -> None:
		"""Si MySQL no devuelve `lastrowid` al insertar una pieza, add lanza PersistenceError y no confirma."""
		self._cursor.lastrowid = 42;
		visualization = VisualizationBuilder.build(pieces=[MarkerPieceBuilder.build()]);

		# Devuelve el id de la visualización y después None para la pieza.
		last_row_ids = iter([42, None]);

		def fake_execute(*_arguments: Any) -> None:
			"""Simula `execute`: cada ejecución cambia el `lastrowid` al siguiente valor."""
			self._cursor.lastrowid = next(last_row_ids);

		self._cursor.execute.side_effect = fake_execute;

		with self.assertRaises(PersistenceError):
			self._repository.add(visualization);

		self._connection.commit.assert_not_called();
		self._connection.close.assert_called_once();

	def test_update_replaces_the_pieces_in_one_transaction(self) -> None:
		"""update con piezas modifica la fila, borra las piezas antiguas, inserta las nuevas y confirma una vez."""
		self._cursor.rowcount = 1;
		self._cursor.lastrowid = 77;
		pieces: list[VisualizationPiece] = [MarkerPieceBuilder.build()];
		visualization = VisualizationBuilder.build(id=9, pieces=pieces);

		self._repository.update(visualization);

		queries = [call.args[0] for call in self._cursor.execute.call_args_list];
		self.assertEqual(3, len(queries));
		self.assertTrue(queries[0].startswith("UPDATE visualization"));
		self.assertTrue(queries[1].startswith("DELETE FROM visualization_piece"));
		self.assertTrue(queries[2].startswith("INSERT INTO visualization_piece"));
		self.assertEqual(77, pieces[0].id);
		self.assertIsNotNone(visualization.update_date);
		self._connection.commit.assert_called_once();
		self._connection.rollback.assert_not_called();
		self._connection.close.assert_called_once();

	def test_update_without_pieces_keeps_the_stored_ones(self) -> None:
		"""Con `pieces` a None, update solo modifica la fila: no borra ni inserta piezas."""
		self._cursor.rowcount = 1;

		self._repository.update(VisualizationBuilder.build(id=9, pieces=None));

		self.assertEqual(1, self._cursor.execute.call_count);
		self._connection.commit.assert_called_once();

	def test_update_piece_failure_rolls_back_and_closes(self) -> None:
		"""Si falla el borrado o la inserción de piezas, update deshace todo, no confirma y cierra."""
		self._cursor.rowcount = 1;
		self._cursor.execute.side_effect = [None, None, pymysql.err.OperationalError(1205, "tiempo de espera")];
		visualization = VisualizationBuilder.build(id=9, pieces=[MarkerPieceBuilder.build()]);

		with self.assertRaises(PersistenceError):
			self._repository.update(visualization);

		self._connection.rollback.assert_called_once();
		self._connection.commit.assert_not_called();
		self._connection.close.assert_called_once();
		self.assertIsNone(visualization.update_date);

	def test_update_without_matching_rows_raises_not_found_and_leaves_the_pieces(self) -> None:
		"""Con rowcount 0, update lanza VisualizationNotFoundError sin tocar las piezas, y cierra la conexión."""
		self._cursor.rowcount = 0;

		with self.assertRaises(VisualizationNotFoundError):
			self._repository.update(VisualizationBuilder.build(id=9, pieces=[MarkerPieceBuilder.build()]));

		self.assertEqual(1, self._cursor.execute.call_count);
		self._connection.close.assert_called_once();

	# endregion Transacción de las piezas

	# region Borrado

	def test_deactivate_commits_and_closes(self) -> None:
		"""deactivate correcto confirma y cierra la conexión."""
		self._cursor.rowcount = 1;

		self._repository.deactivate(9);

		self._connection.commit.assert_called_once();
		self._connection.close.assert_called_once();

	def test_deactivate_without_matching_rows_raises_not_found(self) -> None:
		"""Con rowcount 0, deactivate lanza VisualizationNotFoundError."""
		self._cursor.rowcount = 0;

		with self.assertRaises(VisualizationNotFoundError):
			self._repository.deactivate(9);

		self._connection.close.assert_called_once();

	def test_deactivate_error_raises_persistence_error_and_rolls_back(self) -> None:
		"""Un error de MySQL en deactivate es PersistenceError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(1205, "tiempo de espera");

		with self.assertRaises(PersistenceError):
			self._repository.deactivate(9);

		self._connection.rollback.assert_called_once();
		self._connection.close.assert_called_once();

	def test_delete_commits_and_closes(self) -> None:
		"""delete correcto confirma y cierra la conexión."""
		self._cursor.rowcount = 1;

		self._repository.delete(9);

		self._connection.commit.assert_called_once();
		self._connection.close.assert_called_once();

	def test_delete_without_deleted_rows_raises_not_found(self) -> None:
		"""Con rowcount 0, delete lanza VisualizationNotFoundError y cierra la conexión."""
		self._cursor.rowcount = 0;

		with self.assertRaises(VisualizationNotFoundError):
			self._repository.delete(9);

		self._connection.close.assert_called_once();

	def test_delete_error_raises_persistence_error_and_rolls_back(self) -> None:
		"""Un error de MySQL en delete es PersistenceError, con rollback y cierre."""
		self._cursor.execute.side_effect = pymysql.err.OperationalError(1451, "restricción de clave foránea");

		with self.assertRaises(PersistenceError):
			self._repository.delete(9);

		self._connection.rollback.assert_called_once();
		self._connection.close.assert_called_once();

	# endregion Borrado

	# endregion PUBLIC METHODS

	# region PRIVATE STATIC METHODS

	@staticmethod
	def _row(
		visualization_id: int,
		name: str,
		is_public: int = 0,
		active: int = 1,
		creation_date: datetime = datetime(2025, 1, 1, 10, 0, 0),
		update_date: datetime | None = None,
	) -> dict[str, Any]:
		"""Crea una fila de la tabla `visualization` como la entrega `DictCursor`.

		Args:
			visualization_id: Identificador.
			name: Nombre.
			is_public: 1 o 0, como devuelve MySQL para BOOLEAN.
			active: 1 o 0, como devuelve MySQL para BOOLEAN.
			creation_date: Fecha de creación.
			update_date: Fecha de modificación (None si es NULL).

		Returns:
			La fila, como diccionario por nombre de columna.
		"""
		return {
			"id": visualization_id,
			"user_id": 2,
			"bim_model_id": 3,
			"name": name,
			"description": "Descripción",
			"observations": "Observaciones",
			"is_public": is_public,
			"active": active,
			"creation_date": creation_date,
			"update_date": update_date,
		};

	# endregion PRIVATE STATIC METHODS

import sqlite3;
import unittest;

from app.adapters.outbound.persistence import SQLiteBIMModelRepository, SQLiteUserRepository, SQLiteVisualizationRepository;
from app.application.exceptions import PersistenceError, VisualizationNotFoundError;
from app.domain.models import (
	BIMModelNamedPoint,
	BIMModelVisualizationMarkerPiece,
	BIMModelVisualizationPolylinePiece,
	Visualization,
);
from tests.builders import BIMModelBuilder, MarkerPieceBuilder, PolylinePieceBuilder, UserBuilder, VisualizationBuilder;
from tests.helpers import TemporarySqliteDatabase;


class TestSQLiteVisualizationRepository(unittest.TestCase):
	"""Pruebas de `SQLiteVisualizationRepository` con una base de datos SQLite real en una carpeta temporal."""

	# region SETUP

	def setUp(self) -> None:
		"""Crea la base de datos temporal, los repositorios y dos usuarios y dos modelos para las claves foráneas."""
		self._database = TemporarySqliteDatabase();
		self._database.create();
		self._repository = SQLiteVisualizationRepository(self._database.connect_provider());
		self._user_repository = SQLiteUserRepository(self._database.connect_provider());
		self._model_repository = SQLiteBIMModelRepository(self._database.connect_provider());

		self._user_a_id = self._add_user("usuarioa");
		self._user_b_id = self._add_user("usuariob");
		self._model_a_id = self._add_model("a.ifc");
		self._model_b_id = self._add_model("b.ifc");

	def tearDown(self) -> None:
		"""Borra la base de datos temporal."""
		self._database.dispose();

	# endregion SETUP

	# region TESTS: ADD

	def test_add_assigns_the_id_and_saves_the_pieces_with_their_ids(self) -> None:
		"""`add` anota el id de la visualización y el de cada pieza, y todo se recupera con `depth` 1."""
		visualization = VisualizationBuilder.build(
			user_id=self._user_a_id,
			bim_model_id=self._model_a_id,
			name="Vista",
			pieces=[MarkerPieceBuilder.build(x=1.5, color="#00FF00"), MarkerPieceBuilder.build(x=2.5)],
		);

		added = self._repository.add(visualization);

		self.assertIsNotNone(added.id);
		assert added.id is not None and added.pieces is not None;
		self.assertIsNotNone(added.pieces[0].id);
		self.assertNotEqual(added.pieces[0].id, added.pieces[1].id);
		read = self._repository.get_by_id(added.id, 1);
		assert read.pieces is not None;
		self.assertEqual("Vista", read.name);
		self.assertEqual(2, len(read.pieces));
		first = read.pieces[0];
		assert isinstance(first, BIMModelVisualizationMarkerPiece);
		self.assertEqual(added.pieces[0].id, first.id);
		self.assertEqual(1.5, first.position.x);
		self.assertEqual("#00FF00", first.appearance.color);

	def test_add_saves_a_polyline_mixed_with_markers_and_keeps_the_order(self) -> None:
		"""Una multilínea se guarda junto a marcadores y se recupera igual, con sus puntos y el orden de añadido."""
		points = [BIMModelNamedPoint(x=1.0, y=2.0, z=3.0), BIMModelNamedPoint(x=4.0, y=5.0, z=6.0), BIMModelNamedPoint(x=7.0, y=8.0, z=9.0)];
		visualization = VisualizationBuilder.build(
			user_id=self._user_a_id,
			bim_model_id=self._model_a_id,
			name="Mezcla",
			pieces=[MarkerPieceBuilder.build(x=1.5), PolylinePieceBuilder.build(points=points, color="#00FF00")],
		);

		added = self._repository.add(visualization);

		assert added.id is not None;
		read = self._repository.get_by_id(added.id, 1);
		assert read.pieces is not None;
		self.assertEqual(2, len(read.pieces));
		self.assertIsInstance(read.pieces[0], BIMModelVisualizationMarkerPiece);
		line = read.pieces[1];
		assert isinstance(line, BIMModelVisualizationPolylinePiece);
		self.assertIsNotNone(line.id);
		self.assertEqual(points, line.points);
		self.assertEqual("#00FF00", line.appearance.color);

	def test_add_without_pieces_saves_none(self) -> None:
		"""Con `pieces` a None, `add` no guarda piezas: con `depth` 1 la lista queda vacía."""
		added = self._repository.add(self._build("Sin piezas"));
		assert added.id is not None;

		read = self._repository.get_by_id(added.id, 1);

		self.assertEqual([], read.pieces);

	def test_add_saves_all_the_fields(self) -> None:
		"""`add` guarda propietario, modelo, textos, visibilidad y fecha de creación."""
		added = self._repository.add(
			VisualizationBuilder.build(
				user_id=self._user_b_id,
				bim_model_id=self._model_b_id,
				name="Completa",
				description="Descripción",
				observations="Obs",
				is_public=True,
			)
		);
		assert added.id is not None;

		read = self._repository.get_by_id(added.id, 0);

		self.assertEqual(self._user_b_id, read.user_id);
		self.assertEqual(self._model_b_id, read.bim_model_id);
		self.assertEqual("Descripción", read.description);
		self.assertEqual("Obs", read.observations);
		self.assertTrue(read.is_public);
		self.assertTrue(read.active);
		self.assertEqual(VisualizationBuilder.DEFAULT_CREATION_DATE, read.creation_date);
		self.assertIsNone(read.update_date);

	def test_add_raises_if_the_user_does_not_exist(self) -> None:
		"""Un `user_id` inexistente viola la clave foránea: `PersistenceError` y no se guarda nada."""
		with self.assertRaises(PersistenceError):
			self._repository.add(VisualizationBuilder.build(user_id=999, bim_model_id=self._model_a_id));

		self.assertEqual([], self._repository.get_all(None, None, 0));

	def test_add_raises_if_the_model_does_not_exist(self) -> None:
		"""Un `bim_model_id` inexistente viola la clave foránea: `PersistenceError` y no se guarda nada."""
		with self.assertRaises(PersistenceError):
			self._repository.add(VisualizationBuilder.build(user_id=self._user_a_id, bim_model_id=999));

		self.assertEqual([], self._repository.get_all(None, None, 0));

	# endregion TESTS: ADD

	# region TESTS: GET ALL

	def test_get_all_orders_by_name_and_returns_only_active(self) -> None:
		"""`get_all` ordena por nombre y omite las desactivadas."""
		self._repository.add(self._build("Cc"));
		self._repository.add(self._build("Aa"));
		inactive = self._repository.add(self._build("Bb"));
		assert inactive.id is not None;
		self._repository.deactivate(inactive.id);

		names = [visualization.name for visualization in self._repository.get_all(None, None, 0)];

		self.assertEqual(["Aa", "Cc"], names);

	def test_get_all_filters_by_model(self) -> None:
		"""Con `bim_model_id`, `get_all` solo devuelve las visualizaciones de ese modelo."""
		self._repository.add(self._build("De A", bim_model_id=self._model_a_id));
		self._repository.add(self._build("De B", bim_model_id=self._model_b_id));

		names = [visualization.name for visualization in self._repository.get_all(self._model_b_id, None, 0)];

		self.assertEqual(["De B"], names);

	def test_get_all_filters_by_visibility_public_or_own(self) -> None:
		"""Con `visible_to_user_id`, solo salen las públicas y las del propio usuario."""
		self._repository.add(self._build("Propia privada A", user_id=self._user_a_id, is_public=False));
		self._repository.add(self._build("Pública de B", user_id=self._user_b_id, is_public=True));
		self._repository.add(self._build("Privada de B", user_id=self._user_b_id, is_public=False));

		names_for_a = [v.name for v in self._repository.get_all(None, self._user_a_id, 0)];
		names_for_b = [v.name for v in self._repository.get_all(None, self._user_b_id, 0)];
		names_all = [v.name for v in self._repository.get_all(None, None, 0)];

		self.assertEqual(["Propia privada A", "Pública de B"], names_for_a);
		self.assertEqual(["Privada de B", "Pública de B"], names_for_b);
		self.assertEqual(3, len(names_all));

	def test_get_all_combines_model_and_visibility_filters(self) -> None:
		"""Los filtros de modelo y de visibilidad se combinan."""
		self._repository.add(self._build("Pública en A", user_id=self._user_b_id, bim_model_id=self._model_a_id, is_public=True));
		self._repository.add(self._build("Pública en B", user_id=self._user_b_id, bim_model_id=self._model_b_id, is_public=True));
		self._repository.add(self._build("Privada en A", user_id=self._user_b_id, bim_model_id=self._model_a_id));

		names = [v.name for v in self._repository.get_all(self._model_a_id, self._user_a_id, 0)];

		self.assertEqual(["Pública en A"], names);

	def test_get_all_depth_0_leaves_pieces_as_none(self) -> None:
		"""Con `depth` 0, `pieces` queda a None aunque haya piezas guardadas."""
		self._repository.add(self._build("Con piezas", pieces=[MarkerPieceBuilder.build()]));

		visualizations = self._repository.get_all(None, None, 0);

		self.assertIsNone(visualizations[0].pieces);

	def test_get_all_depth_1_loads_the_pieces_of_each_visualization(self) -> None:
		"""Con `depth` 1, cada visualización lleva sus piezas (lista vacía si no tiene) y solo las suyas."""
		self._repository.add(self._build("Aa", pieces=[MarkerPieceBuilder.build(x=1.0), MarkerPieceBuilder.build(x=2.0)]));
		self._repository.add(self._build("Bb", pieces=[MarkerPieceBuilder.build(x=3.0)]));
		self._repository.add(self._build("Cc"));

		visualizations = self._repository.get_all(None, None, 1);

		counts = [len(v.pieces) if v.pieces is not None else -1 for v in visualizations];
		self.assertEqual([2, 1, 0], counts);
		assert visualizations[1].pieces is not None;
		piece = visualizations[1].pieces[0];
		assert isinstance(piece, BIMModelVisualizationMarkerPiece);
		self.assertEqual(3.0, piece.position.x);

	def test_get_all_depth_1_respects_the_filters_when_loading_pieces(self) -> None:
		"""Las piezas cargadas son las de las visualizaciones filtradas."""
		self._repository.add(self._build("Mía", user_id=self._user_a_id, pieces=[MarkerPieceBuilder.build()]));
		self._repository.add(self._build("Ajena", user_id=self._user_b_id, pieces=[MarkerPieceBuilder.build()]));

		visualizations = self._repository.get_all(None, self._user_a_id, 1);

		self.assertEqual(["Mía"], [v.name for v in visualizations]);
		assert visualizations[0].pieces is not None;
		self.assertEqual(1, len(visualizations[0].pieces));

	# endregion TESTS: GET ALL

	# region TESTS: GET BY ID

	def test_get_by_id_depth_0_leaves_pieces_as_none(self) -> None:
		"""Con `depth` 0, `get_by_id` no carga las piezas."""
		added = self._repository.add(self._build("Vista", pieces=[MarkerPieceBuilder.build()]));
		assert added.id is not None;

		self.assertIsNone(self._repository.get_by_id(added.id, 0).pieces);

	def test_get_by_id_raises_if_it_does_not_exist(self) -> None:
		"""`get_by_id` lanza `VisualizationNotFoundError` si no existe."""
		with self.assertRaises(VisualizationNotFoundError):
			self._repository.get_by_id(999, 0);

	def test_get_by_id_hides_inactive_unless_requested(self) -> None:
		"""Una visualización desactivada solo se recupera con `include_inactive`."""
		added = self._repository.add(self._build("Vista"));
		assert added.id is not None;
		self._repository.deactivate(added.id);

		with self.assertRaises(VisualizationNotFoundError):
			self._repository.get_by_id(added.id, 0);

		self.assertFalse(self._repository.get_by_id(added.id, 0, include_inactive=True).active);

	# endregion TESTS: GET BY ID

	# region TESTS: UPDATE

	def test_update_changes_the_fields_and_sets_the_update_date(self) -> None:
		"""`update` cambia nombre, descripción, observaciones y visibilidad, y anota `update_date`."""
		added = self._repository.add(self._build("Antes"));
		assert added.id is not None;
		added.name = "Después";
		added.description = "Nueva";
		added.observations = "Obs";
		added.is_public = True;

		self._repository.update(added);

		self.assertIsNotNone(added.update_date);
		read = self._repository.get_by_id(added.id, 0);
		self.assertEqual("Después", read.name);
		self.assertEqual("Nueva", read.description);
		self.assertEqual("Obs", read.observations);
		self.assertTrue(read.is_public);
		self.assertIsNotNone(read.update_date);

	def test_update_does_not_change_the_owner_or_the_model(self) -> None:
		"""`update` no cambia el propietario ni el modelo, aunque el objeto lleve otros."""
		added = self._repository.add(self._build("Vista", user_id=self._user_a_id, bim_model_id=self._model_a_id));
		assert added.id is not None;
		added.user_id = self._user_b_id;
		added.bim_model_id = self._model_b_id;

		self._repository.update(added);

		read = self._repository.get_by_id(added.id, 0);
		self.assertEqual(self._user_a_id, read.user_id);
		self.assertEqual(self._model_a_id, read.bim_model_id);

	def test_update_with_pieces_none_keeps_the_existing_pieces(self) -> None:
		"""Con `pieces` a None, `update` conserva las piezas guardadas."""
		added = self._repository.add(self._build("Vista", pieces=[MarkerPieceBuilder.build(x=7.0)]));
		assert added.id is not None;
		added.pieces = None;
		added.name = "Nuevo nombre";

		self._repository.update(added);

		read = self._repository.get_by_id(added.id, 1);
		assert read.pieces is not None;
		self.assertEqual(1, len(read.pieces));
		self.assertEqual("Nuevo nombre", read.name);

	def test_update_with_a_list_replaces_the_pieces(self) -> None:
		"""Con una lista, `update` sustituye todas las piezas por las de la lista."""
		added = self._repository.add(self._build("Vista", pieces=[MarkerPieceBuilder.build(x=1.0), MarkerPieceBuilder.build(x=2.0)]));
		assert added.id is not None;
		added.pieces = [MarkerPieceBuilder.build(x=9.0)];

		self._repository.update(added);

		read = self._repository.get_by_id(added.id, 1);
		assert read.pieces is not None;
		self.assertEqual(1, len(read.pieces));
		piece = read.pieces[0];
		assert isinstance(piece, BIMModelVisualizationMarkerPiece);
		self.assertEqual(9.0, piece.position.x);

	def test_update_with_an_empty_list_removes_all_the_pieces(self) -> None:
		"""Con una lista vacía, `update` borra todas las piezas."""
		added = self._repository.add(self._build("Vista", pieces=[MarkerPieceBuilder.build()]));
		assert added.id is not None;
		added.pieces = [];

		self._repository.update(added);

		self.assertEqual([], self._repository.get_by_id(added.id, 1).pieces);

	def test_update_raises_if_it_does_not_exist_or_is_inactive(self) -> None:
		"""`update` lanza `VisualizationNotFoundError` si no existe o está desactivada."""
		with self.assertRaises(VisualizationNotFoundError):
			self._repository.update(self._build("X", id=999));

		added = self._repository.add(self._build("Vista"));
		assert added.id is not None;
		self._repository.deactivate(added.id);
		with self.assertRaises(VisualizationNotFoundError):
			self._repository.update(added);

	# endregion TESTS: UPDATE

	# region TESTS: DEACTIVATE

	def test_deactivate_marks_inactive_with_update_date_and_keeps_the_pieces(self) -> None:
		"""`deactivate` deja la visualización inactiva, con `update_date`, y conserva sus piezas."""
		added = self._repository.add(self._build("Vista", pieces=[MarkerPieceBuilder.build()]));
		assert added.id is not None;

		self._repository.deactivate(added.id);

		read = self._repository.get_by_id(added.id, 1, include_inactive=True);
		self.assertFalse(read.active);
		self.assertIsNotNone(read.update_date);
		assert read.pieces is not None;
		self.assertEqual(1, len(read.pieces));

	def test_deactivate_raises_if_it_does_not_exist_or_is_already_inactive(self) -> None:
		"""`deactivate` lanza `VisualizationNotFoundError` si no existe o ya está inactiva."""
		with self.assertRaises(VisualizationNotFoundError):
			self._repository.deactivate(999);

		added = self._repository.add(self._build("Vista"));
		assert added.id is not None;
		self._repository.deactivate(added.id);
		with self.assertRaises(VisualizationNotFoundError):
			self._repository.deactivate(added.id);

	# endregion TESTS: DEACTIVATE

	# region TESTS: DELETE AND CASCADES

	def test_delete_removes_the_visualization(self) -> None:
		"""`delete` borra la fila, también si estaba inactiva."""
		added = self._repository.add(self._build("Vista"));
		assert added.id is not None;
		self._repository.deactivate(added.id);

		self._repository.delete(added.id);

		with self.assertRaises(VisualizationNotFoundError):
			self._repository.get_by_id(added.id, 0, include_inactive=True);

	def test_delete_raises_if_it_does_not_exist(self) -> None:
		"""`delete` lanza `VisualizationNotFoundError` si no existe."""
		with self.assertRaises(VisualizationNotFoundError):
			self._repository.delete(999);

	def test_delete_cascades_to_its_pieces_only(self) -> None:
		"""Borrar una visualización borra sus piezas y deja las de las demás."""
		first = self._repository.add(self._build("Uno", pieces=[MarkerPieceBuilder.build(), MarkerPieceBuilder.build()]));
		second = self._repository.add(self._build("Dos", pieces=[MarkerPieceBuilder.build()]));
		assert first.id is not None and second.id is not None;

		self._repository.delete(first.id);

		self.assertEqual(1, self._count_pieces());
		read = self._repository.get_by_id(second.id, 1);
		assert read.pieces is not None;
		self.assertEqual(1, len(read.pieces));

	def test_deleting_the_user_deletes_its_visualizations_and_their_pieces(self) -> None:
		"""Borrar un usuario borra sus visualizaciones y sus piezas, y no las de otro usuario."""
		self._repository.add(self._build("De A", user_id=self._user_a_id, pieces=[MarkerPieceBuilder.build()]));
		kept = self._repository.add(self._build("De B", user_id=self._user_b_id, pieces=[MarkerPieceBuilder.build()]));

		self._user_repository.delete(self._user_a_id);

		self.assertEqual([kept.id], [v.id for v in self._repository.get_all(None, None, 0)]);
		self.assertEqual(1, self._count_pieces());

	def test_deleting_the_model_deletes_its_visualizations_and_their_pieces(self) -> None:
		"""Borrar un modelo borra sus visualizaciones y sus piezas, y no las de otro modelo."""
		self._repository.add(self._build("En A", bim_model_id=self._model_a_id, pieces=[MarkerPieceBuilder.build()]));
		kept = self._repository.add(self._build("En B", bim_model_id=self._model_b_id, pieces=[MarkerPieceBuilder.build()]));

		self._model_repository.delete(self._model_a_id);

		self.assertEqual([kept.id], [v.id for v in self._repository.get_all(None, None, 0)]);
		self.assertEqual(1, self._count_pieces());

	# endregion TESTS: DELETE AND CASCADES

	# region TESTS: ERRORS

	def test_operations_raise_persistence_error_if_the_database_is_missing(self) -> None:
		"""Si la base de datos no existe, cada operación lanza `PersistenceError`."""
		self._database.adapter.delete();
		visualization = self._build("Vista", id=1);

		with self.assertRaises(PersistenceError):
			self._repository.get_all(None, None, 0);
		with self.assertRaises(PersistenceError):
			self._repository.get_by_id(1, 0);
		with self.assertRaises(PersistenceError):
			self._repository.add(visualization);
		with self.assertRaises(PersistenceError):
			self._repository.update(visualization);
		with self.assertRaises(PersistenceError):
			self._repository.deactivate(1);
		with self.assertRaises(PersistenceError):
			self._repository.delete(1);

	def test_the_database_rejects_a_piece_with_an_unknown_type(self) -> None:
		"""La clave foránea de `type` hace que la base de datos rechace un tipo que no está en `visualization_piece_type`."""
		added = self._repository.add(self._build("Vista", pieces=[MarkerPieceBuilder.build()]));
		assert added.id is not None;
		connection = self._database.adapter.connect();
		try:
			with self.assertRaises(sqlite3.IntegrityError):
				connection.execute(
					"INSERT INTO visualization_piece (visualization_id, type, content_version, content) VALUES (?, ?, ?, ?)",
					(added.id, "DESCONOCIDO", 1, "{}"),
				);
		finally:
			connection.close();

	def test_get_raises_persistence_error_if_a_piece_content_is_invalid(self) -> None:
		"""Un contenido de pieza que no es JSON válido produce `PersistenceError`."""
		added = self._repository.add(self._build("Vista", pieces=[MarkerPieceBuilder.build()]));
		assert added.id is not None;
		connection = self._database.adapter.connect();
		try:
			connection.execute("UPDATE visualization_piece SET content = 'esto no es json'");
			connection.commit();
		finally:
			connection.close();

		with self.assertRaises(PersistenceError):
			self._repository.get_by_id(added.id, 1);
		with self.assertRaises(PersistenceError):
			self._repository.get_all(None, None, 1);
		self.assertIsNone(self._repository.get_by_id(added.id, 0).pieces);

	# endregion TESTS: ERRORS

	# region PRIVATE METHODS

	def _add_user(self, nick: str) -> int:
		"""Guarda un usuario y devuelve su id."""
		user = self._user_repository.add(UserBuilder.operator(nick=nick));
		assert user.id is not None;
		return user.id;

	def _add_model(self, stored_file_name: str) -> int:
		"""Guarda un modelo BIM y devuelve su id."""
		model = self._model_repository.add(BIMModelBuilder.build(stored_file_name=stored_file_name));
		assert model.id is not None;
		return model.id;

	def _build(
		self,
		name: str,
		id: int | None = None,
		user_id: int | None = None,
		bim_model_id: int | None = None,
		is_public: bool = False,
		pieces: list[BIMModelVisualizationMarkerPiece] | None = None,
	) -> Visualization:
		"""Crea una visualización de ejemplo (por defecto, del usuario A sobre el modelo A)."""
		final_user_id = self._user_a_id if user_id is None else user_id;
		final_model_id = self._model_a_id if bim_model_id is None else bim_model_id;
		return VisualizationBuilder.build(
			id=id,
			user_id=final_user_id,
			bim_model_id=final_model_id,
			name=name,
			is_public=is_public,
			pieces=None if pieces is None else list(pieces),
		);

	def _count_pieces(self) -> int:
		"""Cuenta todas las filas de la tabla `visualization_piece`."""
		connection = self._database.adapter.connect();
		try:
			count: int = connection.execute("SELECT COUNT(*) FROM visualization_piece").fetchone()[0];
		finally:
			connection.close();
		return count;

	# endregion PRIVATE METHODS

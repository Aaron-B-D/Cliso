import unittest;
from datetime import datetime;

from app.adapters.outbound.persistence import SQLiteBIMModelRepository, SQLiteUserRepository, SQLiteVisualizationRepository;
from app.application.exceptions import BIMModelNotFoundError, PersistenceError;
from app.domain.models import BIMModel;
from tests.builders import BIMModelBuilder, UserBuilder, VisualizationBuilder;
from tests.helpers import TemporarySqliteDatabase;


class TestSQLiteBIMModelRepository(unittest.TestCase):
	"""Pruebas de `SQLiteBIMModelRepository` con una base de datos SQLite real en una carpeta temporal."""

	# region SETUP

	def setUp(self) -> None:
		"""Crea la base de datos temporal y los repositorios."""
		self._database = TemporarySqliteDatabase();
		self._database.create();
		self._repository = SQLiteBIMModelRepository(self._database.connect_provider());
		self._user_repository = SQLiteUserRepository(self._database.connect_provider());
		self._visualization_repository = SQLiteVisualizationRepository(self._database.connect_provider());

	def tearDown(self) -> None:
		"""Borra la base de datos temporal."""
		self._database.dispose();

	# endregion SETUP

	# region TESTS: ADD

	def test_add_assigns_the_id_and_the_model_can_be_read_back(self) -> None:
		"""`add` anota el id y el modelo se recupera con todos sus datos."""
		model = BIMModelBuilder.build(name="Torre", description="Una torre", observations="Obs", file_name="torre.ifc");

		added = self._repository.add(model);

		self.assertIsNotNone(added.id);
		self.assertIs(model, added);
		assert added.id is not None;
		read = self._repository.get_by_id(added.id);
		self.assertEqual("Torre", read.name);
		self.assertEqual("Una torre", read.description);
		self.assertEqual("Obs", read.observations);
		self.assertEqual("torre.ifc", read.file_name);
		self.assertEqual(BIMModelBuilder.DEFAULT_STORED_FILE_NAME, read.stored_file_name);
		self.assertTrue(read.active);
		self.assertEqual(BIMModelBuilder.DEFAULT_CREATION_DATE, read.creation_date);
		self.assertIsNone(read.update_date);

	def test_add_assigns_different_ids(self) -> None:
		"""Dos modelos añadidos reciben identificadores distintos."""
		first = self._repository.add(BIMModelBuilder.build(stored_file_name="a.ifc"));
		second = self._repository.add(BIMModelBuilder.build(stored_file_name="b.ifc"));

		self.assertNotEqual(first.id, second.id);

	def test_add_raises_persistence_error_if_the_stored_file_name_is_repeated(self) -> None:
		"""`stored_file_name` es único: repetirlo lanza `PersistenceError` y no guarda nada."""
		self._repository.add(BIMModelBuilder.build(name="Uno", stored_file_name="repetido.ifc"));

		with self.assertRaises(PersistenceError):
			self._repository.add(BIMModelBuilder.build(name="Dos", stored_file_name="repetido.ifc"));

		self.assertEqual(1, len(self._repository.get_all()));

	# endregion TESTS: ADD

	# region TESTS: GET ALL

	def test_get_all_is_empty_without_models(self) -> None:
		"""Sin modelos, `get_all` devuelve una lista vacía."""
		self.assertEqual([], self._repository.get_all());

	def test_get_all_orders_by_name(self) -> None:
		"""`get_all` ordena por nombre."""
		self._repository.add(BIMModelBuilder.build(name="Cc", stored_file_name="c.ifc"));
		self._repository.add(BIMModelBuilder.build(name="Aa", stored_file_name="a.ifc"));
		self._repository.add(BIMModelBuilder.build(name="Bb", stored_file_name="b.ifc"));

		names = [model.name for model in self._repository.get_all()];

		self.assertEqual(["Aa", "Bb", "Cc"], names);

	def test_get_all_returns_only_active_models(self) -> None:
		"""`get_all` no devuelve los modelos desactivados."""
		self._repository.add(BIMModelBuilder.build(name="Activo", stored_file_name="a.ifc"));
		inactive = self._repository.add(BIMModelBuilder.build(name="Inactivo", stored_file_name="b.ifc"));
		assert inactive.id is not None;
		self._repository.deactivate(inactive.id);

		names = [model.name for model in self._repository.get_all()];

		self.assertEqual(["Activo"], names);

	# endregion TESTS: GET ALL

	# region TESTS: GET BY ID

	def test_get_by_id_raises_if_the_model_does_not_exist(self) -> None:
		"""`get_by_id` lanza `BIMModelNotFoundError` si no existe."""
		with self.assertRaises(BIMModelNotFoundError):
			self._repository.get_by_id(999);

	def test_get_by_id_hides_inactive_models_unless_requested(self) -> None:
		"""Un modelo desactivado solo se recupera con `include_inactive`."""
		model = self._repository.add(BIMModelBuilder.build());
		assert model.id is not None;
		self._repository.deactivate(model.id);

		with self.assertRaises(BIMModelNotFoundError):
			self._repository.get_by_id(model.id);

		read = self._repository.get_by_id(model.id, include_inactive=True);
		self.assertFalse(read.active);

	# endregion TESTS: GET BY ID

	# region TESTS: UPDATE

	def test_update_changes_the_editable_fields_and_sets_the_update_date(self) -> None:
		"""`update` cambia nombre, descripción, observaciones y fichero original, y anota `update_date`."""
		model = self._repository.add(BIMModelBuilder.build(name="Antes"));
		assert model.id is not None;
		model.name = "Después";
		model.description = "Nueva descripción";
		model.observations = "Nuevas obs";
		model.file_name = "nuevo.ifc";

		self._repository.update(model);

		self.assertIsNotNone(model.update_date);
		read = self._repository.get_by_id(model.id);
		self.assertEqual("Después", read.name);
		self.assertEqual("Nueva descripción", read.description);
		self.assertEqual("Nuevas obs", read.observations);
		self.assertEqual("nuevo.ifc", read.file_name);
		self.assertIsInstance(read.update_date, datetime);

	def test_update_does_not_change_the_stored_file_name(self) -> None:
		"""`update` no modifica `stored_file_name`, aunque el objeto lo lleve distinto."""
		model = self._repository.add(BIMModelBuilder.build(stored_file_name="original.ifc"));
		assert model.id is not None;
		model.stored_file_name = "otro.ifc";

		self._repository.update(model);

		self.assertEqual("original.ifc", self._repository.get_by_id(model.id).stored_file_name);

	def test_update_raises_if_the_model_does_not_exist(self) -> None:
		"""`update` lanza `BIMModelNotFoundError` si no existe."""
		with self.assertRaises(BIMModelNotFoundError):
			self._repository.update(BIMModelBuilder.build(id=999));

	def test_update_raises_if_the_model_is_inactive(self) -> None:
		"""`update` no modifica un modelo desactivado."""
		model = self._repository.add(BIMModelBuilder.build());
		assert model.id is not None;
		self._repository.deactivate(model.id);

		with self.assertRaises(BIMModelNotFoundError):
			self._repository.update(model);

	# endregion TESTS: UPDATE

	# region TESTS: DEACTIVATE

	def test_deactivate_marks_the_model_inactive_and_sets_the_update_date(self) -> None:
		"""`deactivate` deja el modelo inactivo, con `update_date`, sin borrar la fila."""
		model = self._repository.add(BIMModelBuilder.build());
		assert model.id is not None;

		self._repository.deactivate(model.id);

		read = self._repository.get_by_id(model.id, include_inactive=True);
		self.assertFalse(read.active);
		self.assertIsNotNone(read.update_date);

	def test_deactivate_raises_if_the_model_does_not_exist_or_is_already_inactive(self) -> None:
		"""`deactivate` lanza `BIMModelNotFoundError` si no existe o ya está inactivo."""
		with self.assertRaises(BIMModelNotFoundError):
			self._repository.deactivate(999);

		model = self._repository.add(BIMModelBuilder.build());
		assert model.id is not None;
		self._repository.deactivate(model.id);
		with self.assertRaises(BIMModelNotFoundError):
			self._repository.deactivate(model.id);

	# endregion TESTS: DEACTIVATE

	# region TESTS: DELETE

	def test_delete_removes_the_row_even_if_inactive(self) -> None:
		"""`delete` borra la fila definitivamente, también si estaba inactiva."""
		model = self._repository.add(BIMModelBuilder.build());
		assert model.id is not None;
		self._repository.deactivate(model.id);

		self._repository.delete(model.id);

		with self.assertRaises(BIMModelNotFoundError):
			self._repository.get_by_id(model.id, include_inactive=True);

	def test_delete_raises_if_the_model_does_not_exist(self) -> None:
		"""`delete` lanza `BIMModelNotFoundError` si no existe."""
		with self.assertRaises(BIMModelNotFoundError):
			self._repository.delete(999);

	def test_delete_also_deletes_the_visualizations_of_the_model(self) -> None:
		"""Borrar un modelo borra sus visualizaciones y no toca las de otros modelos."""
		user = self._user_repository.add(UserBuilder.admin());
		model = self._repository.add(BIMModelBuilder.build(name="Uno", stored_file_name="a.ifc"));
		other = self._repository.add(BIMModelBuilder.build(name="Dos", stored_file_name="b.ifc"));
		assert user.id is not None and model.id is not None and other.id is not None;
		self._visualization_repository.add(VisualizationBuilder.build(user_id=user.id, bim_model_id=model.id));
		kept = self._visualization_repository.add(VisualizationBuilder.build(user_id=user.id, bim_model_id=other.id));

		self._repository.delete(model.id);

		remaining = self._visualization_repository.get_all(None, None, 0);
		self.assertEqual([kept.id], [visualization.id for visualization in remaining]);

	# endregion TESTS: DELETE

	# region TESTS: ERRORS

	def test_operations_raise_persistence_error_if_the_database_is_missing(self) -> None:
		"""Si la base de datos no existe, cada operación lanza `PersistenceError`."""
		self._database.adapter.delete();
		model: BIMModel = BIMModelBuilder.build(id=1);

		with self.assertRaises(PersistenceError):
			self._repository.get_all();
		with self.assertRaises(PersistenceError):
			self._repository.get_by_id(1);
		with self.assertRaises(PersistenceError):
			self._repository.add(model);
		with self.assertRaises(PersistenceError):
			self._repository.update(model);
		with self.assertRaises(PersistenceError):
			self._repository.deactivate(1);
		with self.assertRaises(PersistenceError):
			self._repository.delete(1);

	def test_get_all_raises_persistence_error_if_a_stored_date_is_invalid(self) -> None:
		"""Una fecha guardada con formato no válido produce `PersistenceError`, no un `ValueError`."""
		model = self._repository.add(BIMModelBuilder.build());
		assert model.id is not None;
		connection = self._database.adapter.connect();
		try:
			connection.execute("UPDATE bim_model SET creation_date = 'no-es-fecha' WHERE id = ?", (model.id,));
			connection.commit();
		finally:
			connection.close();

		with self.assertRaises(PersistenceError):
			self._repository.get_all();
		with self.assertRaises(PersistenceError):
			self._repository.get_by_id(model.id);

	# endregion TESTS: ERRORS

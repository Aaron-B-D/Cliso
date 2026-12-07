import unittest;
from pathlib import Path;

from app.adapters.outbound.persistence import SQLiteAdapter, SQLiteApplicationParameterRepository;
from app.application.exceptions import ApplicationParameterNotFoundError, PersistenceError;
from app.domain.models import ApplicationParameterType;
from tests.helpers import TemporarySqliteDatabase;


class TestSQLiteApplicationParameterRepository(unittest.TestCase):
	"""Pruebas de `SQLiteApplicationParameterRepository` con una base de datos SQLite real en una carpeta temporal."""

	# region SETUP

	def setUp(self) -> None:
		"""Crea la base de datos temporal (con los datos básicos) y el repositorio."""
		self._database = TemporarySqliteDatabase();
		self._database.create();
		self._repository = SQLiteApplicationParameterRepository(self._database.connect_provider());

	def tearDown(self) -> None:
		"""Borra la base de datos temporal."""
		self._database.dispose();

	# endregion SETUP

	# region TESTS: GET ALL

	def test_get_all_returns_the_five_basic_parameters_ordered_by_type(self) -> None:
		"""`get_all` devuelve los cinco parámetros de los datos básicos, ordenados por tipo."""
		types = [parameter.type.value for parameter in self._repository.get_all()];

		self.assertEqual(
			[
				"BIM_MODELS_DIRECTORY",
				"BIM_MODELS_REFRESH_INTERVAL",
				"BIM_MODEL_MAX_FILE_SIZE_MEGABYTES",
				"LANGUAGE",
				"SESSION_TIMEOUT_MILLISECONDS",
			],
			types,
		);

	def test_get_all_starts_with_the_value_equal_to_the_default_value(self) -> None:
		"""En una base de datos recién creada, el valor actual de cada parámetro es su valor por defecto."""
		for parameter in self._repository.get_all():
			self.assertEqual(parameter.default_value, parameter.value);

	def test_get_all_is_empty_without_basic_data(self) -> None:
		"""Sin datos básicos, `get_all` devuelve una lista vacía."""
		self._database.dispose();
		self._database.create(load_basic_data=False);
		repository = SQLiteApplicationParameterRepository(self._database.connect_provider());

		self.assertEqual([], repository.get_all());

	# endregion TESTS: GET ALL

	# region TESTS: GET BY TYPE

	def test_get_by_type_returns_the_parameter(self) -> None:
		"""`get_by_type` devuelve el parámetro de ese tipo."""
		parameter = self._repository.get_by_type(ApplicationParameterType.LANGUAGE);

		self.assertEqual(ApplicationParameterType.LANGUAGE, parameter.type);
		self.assertEqual("es-ES", parameter.default_value);

	def test_get_by_type_works_for_every_type(self) -> None:
		"""Todos los tipos del enumerado existen en los datos básicos."""
		for parameter_type in ApplicationParameterType:
			parameter = self._repository.get_by_type(parameter_type);

			self.assertEqual(parameter_type, parameter.type);

	def test_get_by_type_raises_if_the_parameter_does_not_exist(self) -> None:
		"""Sin datos básicos, `get_by_type` lanza `ApplicationParameterNotFoundError`."""
		self._database.dispose();
		self._database.create(load_basic_data=False);
		repository = SQLiteApplicationParameterRepository(self._database.connect_provider());

		with self.assertRaises(ApplicationParameterNotFoundError):
			repository.get_by_type(ApplicationParameterType.LANGUAGE);

	# endregion TESTS: GET BY TYPE

	# region TESTS: UPDATE

	def test_update_changes_the_value_and_keeps_the_default_value(self) -> None:
		"""`update` cambia el valor actual y no toca el valor por defecto."""
		before = self._repository.get_by_type(ApplicationParameterType.LANGUAGE);

		self._repository.update(ApplicationParameterType.LANGUAGE, "en-US");

		after = self._repository.get_by_type(ApplicationParameterType.LANGUAGE);
		self.assertEqual("en-US", after.value);
		self.assertEqual(before.default_value, after.default_value);

	def test_update_only_changes_the_given_parameter(self) -> None:
		"""`update` no modifica los demás parámetros."""
		before = self._repository.get_by_type(ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS);

		self._repository.update(ApplicationParameterType.LANGUAGE, "en-US");

		after = self._repository.get_by_type(ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS);
		self.assertEqual(before.value, after.value);

	def test_update_raises_if_the_parameter_does_not_exist(self) -> None:
		"""Sin datos básicos, `update` lanza `ApplicationParameterNotFoundError`."""
		self._database.dispose();
		self._database.create(load_basic_data=False);
		repository = SQLiteApplicationParameterRepository(self._database.connect_provider());

		with self.assertRaises(ApplicationParameterNotFoundError):
			repository.update(ApplicationParameterType.LANGUAGE, "en-US");

	# endregion TESTS: UPDATE

	# region TESTS: PERSISTENCE ERRORS

	def test_all_operations_raise_persistence_error_if_the_database_cannot_be_opened(self) -> None:
		"""Si no se puede abrir la base de datos, cada operación lanza `PersistenceError`."""
		missing_adapter = SQLiteAdapter(Path(self._database.directory) / "no_existe.db");
		repository = SQLiteApplicationParameterRepository(missing_adapter);

		with self.assertRaises(PersistenceError):
			repository.get_all();
		with self.assertRaises(PersistenceError):
			repository.get_by_type(ApplicationParameterType.LANGUAGE);
		with self.assertRaises(PersistenceError):
			repository.update(ApplicationParameterType.LANGUAGE, "en-US");

	def test_all_operations_raise_persistence_error_if_the_query_fails(self) -> None:
		"""Si falla la consulta (tabla inexistente), cada operación lanza `PersistenceError`."""
		connection = self._database.adapter.connect();
		try:
			connection.execute("DROP TABLE application_parameter");
			connection.commit();
		finally:
			connection.close();

		with self.assertRaises(PersistenceError):
			self._repository.get_all();
		with self.assertRaises(PersistenceError):
			self._repository.get_by_type(ApplicationParameterType.LANGUAGE);
		with self.assertRaises(PersistenceError):
			self._repository.update(ApplicationParameterType.LANGUAGE, "en-US");

	def test_get_all_raises_persistence_error_if_a_row_has_an_unknown_type(self) -> None:
		"""Una fila con un tipo desconocido hace que `get_all` lance `PersistenceError`."""
		connection = self._database.adapter.connect();
		try:
			connection.execute(
				"INSERT INTO application_parameter (type, default_value, current_value) VALUES ('TIPO_INVENTADO', 'a', 'a')"
			);
			connection.commit();
		finally:
			connection.close();

		with self.assertRaises(PersistenceError):
			self._repository.get_all();

	# endregion TESTS: PERSISTENCE ERRORS

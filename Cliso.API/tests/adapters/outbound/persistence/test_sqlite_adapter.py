import sqlite3;
import tempfile;
import unittest;
from pathlib import Path;

from app.adapters.outbound.persistence import (
	DatabaseAlreadyExistsError,
	DatabaseError,
	DatabaseNotFoundError,
	DatabaseOperationError,
	SQLiteAdapter,
);


class TestSQLiteAdapter(unittest.TestCase):
	"""Pruebas de `SQLiteAdapter` con un fichero SQLite real en una carpeta temporal (nunca en `data/`)."""

	# region SETUP

	def setUp(self) -> None:
		"""Crea la carpeta temporal y un adaptador que apunta a un fichero que todavía no existe."""
		self._temp_directory = tempfile.TemporaryDirectory();
		self._database_path = Path(self._temp_directory.name) / "sub" / "test.db";
		self._adapter = SQLiteAdapter(self._database_path);

	def tearDown(self) -> None:
		"""Borra la carpeta temporal."""
		self._temp_directory.cleanup();

	# endregion SETUP

	# region TESTS: EXISTS

	def test_exists_is_false_before_create(self) -> None:
		"""Antes de crearla, la base de datos no existe."""
		self.assertFalse(self._adapter.exists());

	def test_exists_is_true_after_create(self) -> None:
		"""Después de crearla, la base de datos existe."""
		self._adapter.create();

		self.assertTrue(self._adapter.exists());

	# endregion TESTS: EXISTS

	# region TESTS: CREATE

	def test_create_makes_the_missing_directory_and_the_file(self) -> None:
		"""`create` crea la carpeta que falta y el fichero."""
		self._adapter.create();

		self.assertTrue(self._database_path.parent.is_dir());
		self.assertTrue(self._database_path.is_file());

	def test_create_makes_the_expected_tables(self) -> None:
		"""`create` crea las seis tablas del esquema."""
		self._adapter.create();

		names = self._get_table_names();

		self.assertEqual(
			["application_parameter", "bim_model", "user", "visualization", "visualization_piece", "visualization_piece_type"],
			names,
		);

	def test_create_leaves_the_tables_empty(self) -> None:
		"""`create` no inserta ninguna fila."""
		self._adapter.create();

		connection = self._adapter.connect();
		try:
			count = connection.execute("SELECT COUNT(*) FROM application_parameter").fetchone()[0];
		finally:
			connection.close();

		self.assertEqual(0, count);

	def test_create_raises_if_the_database_already_exists(self) -> None:
		"""`create` lanza `DatabaseAlreadyExistsError` si el fichero ya existe, y no lo modifica."""
		self._adapter.create();
		size_before = self._database_path.stat().st_size;

		with self.assertRaises(DatabaseAlreadyExistsError):
			self._adapter.create();

		self.assertEqual(size_before, self._database_path.stat().st_size);

	def test_create_raises_operation_error_and_leaves_no_file_if_it_fails(self) -> None:
		"""Si la ruta es una carpeta que no se puede convertir en fichero, `create` lanza `DatabaseOperationError`."""
		# La carpeta padre es en realidad un fichero: no se puede crear el directorio.
		blocker = Path(self._temp_directory.name) / "blocker";
		blocker.write_text("no soy una carpeta");
		adapter = SQLiteAdapter(blocker / "test.db");

		with self.assertRaises(DatabaseOperationError):
			adapter.create();

		self.assertFalse(adapter.exists());

	# endregion TESTS: CREATE

	# region TESTS: DELETE

	def test_delete_removes_the_file(self) -> None:
		"""`delete` borra el fichero."""
		self._adapter.create();

		self._adapter.delete();

		self.assertFalse(self._adapter.exists());
		self.assertFalse(self._database_path.exists());

	def test_delete_raises_if_the_database_does_not_exist(self) -> None:
		"""`delete` lanza `DatabaseNotFoundError` si el fichero no existe."""
		with self.assertRaises(DatabaseNotFoundError):
			self._adapter.delete();

	def test_delete_raises_operation_error_if_the_path_is_a_non_empty_directory(self) -> None:
		"""Si la ruta existe pero no se puede borrar, `delete` lanza `DatabaseOperationError`."""
		directory = Path(self._temp_directory.name) / "carpeta";
		directory.mkdir();
		(directory / "dentro.txt").write_text("contenido");
		adapter = SQLiteAdapter(directory);

		with self.assertRaises(DatabaseOperationError):
			adapter.delete();

	def test_create_works_again_after_delete(self) -> None:
		"""Tras borrarla, la base de datos se puede volver a crear."""
		self._adapter.create();
		self._adapter.delete();

		self._adapter.create();

		self.assertTrue(self._adapter.exists());

	# endregion TESTS: DELETE

	# region TESTS: LOAD BASIC DATA

	def test_load_basic_data_inserts_the_five_application_parameters(self) -> None:
		"""`load_basic_data` inserta los cinco parámetros de la aplicación con su valor por defecto como actual."""
		self._adapter.create();

		self._adapter.load_basic_data();

		connection = self._adapter.connect();
		try:
			rows = connection.execute(
				"SELECT type, default_value, current_value FROM application_parameter ORDER BY type"
			).fetchall();
		finally:
			connection.close();
		types = [row["type"] for row in rows];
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
		for row in rows:
			self.assertEqual(row["default_value"], row["current_value"]);

	def test_load_basic_data_raises_if_the_database_does_not_exist(self) -> None:
		"""`load_basic_data` lanza `DatabaseNotFoundError` si la base de datos no existe."""
		with self.assertRaises(DatabaseNotFoundError):
			self._adapter.load_basic_data();

	def test_load_basic_data_twice_raises_operation_error_and_keeps_the_first_load(self) -> None:
		"""Una segunda carga viola la unicidad: lanza `DatabaseOperationError` y no inserta nada más (carga atómica)."""
		self._adapter.create();
		self._adapter.load_basic_data();

		with self.assertRaises(DatabaseOperationError):
			self._adapter.load_basic_data();

		connection = self._adapter.connect();
		try:
			count = connection.execute("SELECT COUNT(*) FROM application_parameter").fetchone()[0];
		finally:
			connection.close();
		self.assertEqual(5, count);

	# endregion TESTS: LOAD BASIC DATA

	# region TESTS: CONNECT

	def test_connect_raises_if_the_database_does_not_exist(self) -> None:
		"""`connect` lanza `DatabaseNotFoundError` y no crea el fichero en silencio."""
		with self.assertRaises(DatabaseNotFoundError):
			self._adapter.connect();

		self.assertFalse(self._database_path.exists());

	def test_connect_returns_a_connection_that_reads_rows_by_column_name(self) -> None:
		"""La conexión devuelta entrega las filas legibles por nombre de columna."""
		self._adapter.create();
		self._adapter.load_basic_data();

		connection = self._adapter.connect();
		try:
			row = connection.execute("SELECT type FROM application_parameter WHERE type = 'LANGUAGE'").fetchone();
		finally:
			connection.close();

		self.assertEqual("LANGUAGE", row["type"]);

	def test_connect_enables_foreign_keys(self) -> None:
		"""La conexión tiene las claves foráneas activadas."""
		self._adapter.create();

		connection = self._adapter.connect();
		try:
			enabled = connection.execute("PRAGMA foreign_keys").fetchone()[0];
		finally:
			connection.close();

		self.assertEqual(1, enabled);

	def test_foreign_keys_reject_a_visualization_without_user_or_model(self) -> None:
		"""Insertar una visualización con usuario y modelo inexistentes falla por la clave foránea."""
		self._adapter.create();

		connection = self._adapter.connect();
		try:
			with self.assertRaises(sqlite3.IntegrityError):
				connection.execute(
					"INSERT INTO visualization (user_id, bim_model_id, name, creation_date) VALUES (999, 999, 'x', '2026-01-01')"
				);
		finally:
			connection.close();

	def test_each_connect_returns_a_new_connection(self) -> None:
		"""Cada llamada a `connect` devuelve una conexión distinta."""
		self._adapter.create();

		first = self._adapter.connect();
		second = self._adapter.connect();
		try:
			self.assertIsNot(first, second);
		finally:
			first.close();
			second.close();

	# endregion TESTS: CONNECT

	# region TESTS: EXCEPTIONS

	def test_database_exceptions_share_the_base_class(self) -> None:
		"""Los fallos del adaptador se pueden recoger todos con `DatabaseError`."""
		with self.assertRaises(DatabaseError):
			self._adapter.connect();

		self._adapter.create();
		with self.assertRaises(DatabaseError):
			self._adapter.create();

		self._adapter.load_basic_data();
		with self.assertRaises(DatabaseError):
			self._adapter.load_basic_data();

	# endregion TESTS: EXCEPTIONS

	# region PRIVATE METHODS

	def _get_table_names(self) -> list[str]:
		"""Devuelve los nombres de las tablas de la base de datos, ordenados (sin las internas de SQLite)."""
		connection = self._adapter.connect();
		try:
			rows = connection.execute(
				"SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
			).fetchall();
		finally:
			connection.close();
		return [row["name"] for row in rows];

	# endregion PRIVATE METHODS

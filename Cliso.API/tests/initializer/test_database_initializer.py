import io;
import sys;
import tempfile;
import unittest;
from pathlib import Path;

from app.adapters.outbound.persistence import (
	DatabaseOperationError,
	SQLiteAdapter,
	SQLiteApplicationParameterRepository,
	SQLiteBIMModelRepository,
	SQLiteUserRepository,
	SQLiteVisualizationRepository,
);
from app.application.exceptions import PersistenceError;
from app.application.use_cases import UserService;
from app.domain.models import ApplicationParameterType, UserRole;
from app.initializer import DatabaseInitializer, DemoData, DemoVisualizationData;
from app.logger import Logger, LogLevel;
from app.utils import PasswordUtils;
from tests.builders import ApplicationParameterBuilder;
from tests.fakes import FakeApplicationParameterRepository, FakeUserRepository;


class TestDatabaseInitializer(unittest.TestCase):
	"""Pruebas de `DatabaseInitializer` con repositorios SQLite reales en una carpeta temporal.

	Los ficheros IFC de los modelos demo se copian a una carpeta temporal (el repositorio de parámetros de la aplicación
	de las pruebas de modo demo es un doble en memoria cuyo directorio de modelos es temporal), nunca a `data/models`.
	"""

	# region SETUP

	def setUp(self) -> None:
		"""Prepara el logger, la carpeta temporal, el adaptador (sin crear) y los repositorios SQLite."""
		self._temp_directory = tempfile.TemporaryDirectory();
		self._root = Path(self._temp_directory.name);
		self._original_stderr = sys.stderr;
		sys.stderr = io.StringIO();
		Logger.setup(self._root / "logs" / "test.log", LogLevel.DEBUG);
		self.addCleanup(Logger.close);

		self._models_directory = self._root / "models";
		self._database = SQLiteAdapter(self._root / "db" / "test.db");
		self._user_repository = SQLiteUserRepository(self._database);
		self._bim_model_repository = SQLiteBIMModelRepository(self._database);
		self._visualization_repository = SQLiteVisualizationRepository(self._database);
		self._real_parameter_repository = SQLiteApplicationParameterRepository(self._database);

	def tearDown(self) -> None:
		"""Cierra el logger, restaura la consola y borra la carpeta temporal."""
		Logger.close();
		sys.stderr = self._original_stderr;
		self._temp_directory.cleanup();

	# endregion SETUP

	# region TESTS: REAL MODE

	def test_real_mode_creates_the_database_with_basic_data_and_admin(self) -> None:
		"""En modo real, si no existe, se crea con los cinco parámetros y solo el administrador."""
		initializer = self._create_initializer(is_demo=False);

		initializer.initialize();

		self.assertTrue(self._database.exists());
		self.assertEqual(5, len(self._real_parameter_repository.get_all()));
		users = self._user_repository.get_all();
		self.assertEqual([UserService.PROTECTED_NICK], [user.nick for user in users]);
		self.assertEqual(UserRole.ADMIN, users[0].role);
		self.assertTrue(PasswordUtils.verify("admin", users[0].password));

	def test_real_mode_creates_no_demo_data(self) -> None:
		"""En modo real no hay modelos ni visualizaciones, ni se copian ficheros."""
		initializer = self._create_initializer(is_demo=False);

		initializer.initialize();

		self.assertEqual([], self._bim_model_repository.get_all());
		self.assertEqual([], self._visualization_repository.get_all(None, None, 0));
		self.assertFalse(self._models_directory.exists());

	def test_real_mode_does_not_touch_an_existing_database(self) -> None:
		"""En modo real, si la base de datos existe, se usa tal cual: ni se borra ni se rehace."""
		self._create_initializer(is_demo=False).initialize();
		self._real_parameter_repository.update(ApplicationParameterType.LANGUAGE, "en-US");

		self._create_initializer(is_demo=False).initialize();

		self.assertEqual("en-US", self._real_parameter_repository.get_by_type(ApplicationParameterType.LANGUAGE).value);
		self.assertEqual(1, len(self._user_repository.get_all()));

	def test_real_mode_deletes_the_new_database_if_loading_fails(self) -> None:
		"""Si falla la carga tras crearla, se borra la base de datos para no dejarla a medias y se lanza el error."""
		failing_users = FakeUserRepository();
		failing_users.error_to_raise = PersistenceError("fallo simulado");
		initializer = self._create_initializer(is_demo=False, user_repository=failing_users);

		with self.assertRaises(DatabaseOperationError):
			initializer.initialize();

		self.assertFalse(self._database.exists());

	# endregion TESTS: REAL MODE

	# region TESTS: DEMO MODE

	def test_demo_mode_loads_users_models_visualizations_and_files(self) -> None:
		"""En modo demo se cargan el administrador, los usuarios, los modelos con su fichero y las visualizaciones."""
		initializer = self._create_initializer(is_demo=True);

		initializer.initialize();

		nicks = sorted([user.nick for user in self._user_repository.get_all()]);
		self.assertEqual(
			sorted([UserService.PROTECTED_NICK, DemoData.OPERATOR_NICK, DemoData.OPERATOR2_NICK, "viewer"]),
			nicks,
		);
		models = self._bim_model_repository.get_all();
		self.assertEqual(len(DemoData.get_bim_models()), len(models));
		for model in models:
			self.assertTrue((self._models_directory / model.stored_file_name).is_file());
		visualizations = self._visualization_repository.get_all(None, None, 1);
		self.assertGreaterEqual(len(visualizations), len(models) * 3);
		for visualization in visualizations:
			self.assertIsNotNone(visualization.id);

	def test_demo_mode_saves_every_demo_visualization_with_its_pieces(self) -> None:
		"""En modo demo quedan guardadas todas las visualizaciones demo, cada una con el mismo número de piezas."""
		initializer = self._create_initializer(is_demo=True);

		initializer.initialize();

		user_ids = {user.nick: user.id for user in self._user_repository.get_all() if user.id is not None};
		model_ids = {model.file_name: model.id for model in self._bim_model_repository.get_all() if model.id is not None};
		expected = DemoVisualizationData.get_visualizations(user_ids, model_ids);
		saved = self._visualization_repository.get_all(None, None, 1);
		self.assertEqual(len(expected), len(saved));
		saved_by_key = {(item.bim_model_id, item.name): item for item in saved};
		for visualization in expected:
			stored = saved_by_key[(visualization.bim_model_id, visualization.name)];
			self.assertEqual(visualization.user_id, stored.user_id);
			self.assertEqual(visualization.is_public, stored.is_public);
			expected_pieces = visualization.pieces if visualization.pieces is not None else [];
			stored_pieces = stored.pieces if stored.pieces is not None else [];
			self.assertEqual(len(expected_pieces), len(stored_pieces));

	def test_demo_mode_rebuilds_an_existing_database(self) -> None:
		"""En modo demo, una base de datos existente se borra y se rehace: lo que contenía desaparece."""
		self._create_initializer(is_demo=False).initialize();
		self._real_parameter_repository.update(ApplicationParameterType.LANGUAGE, "en-US");

		self._create_initializer(is_demo=True).initialize();

		self.assertEqual("es-ES", self._real_parameter_repository.get_by_type(ApplicationParameterType.LANGUAGE).value);
		self.assertEqual(4, len(self._user_repository.get_all()));

	# endregion TESTS: DEMO MODE

	# region PRIVATE METHODS

	def _create_initializer(self, is_demo: bool, user_repository: FakeUserRepository | None = None) -> DatabaseInitializer:
		"""Crea un inicializador cuyos ficheros de modelos van a la carpeta temporal.

		Args:
			is_demo: Modo demo o real.
			user_repository: Repositorio de usuarios alternativo (por defecto, el SQLite).

		Returns:
			El inicializador.
		"""
		parameter_repository = FakeApplicationParameterRepository(
			[
				ApplicationParameterBuilder.build(
					ApplicationParameterType.BIM_MODELS_DIRECTORY, "data/models", str(self._models_directory)
				),
			]
		);
		if user_repository is not None:
			used_user_repository = user_repository;
		else:
			used_user_repository = self._user_repository;

		return DatabaseInitializer(
			self._database,
			parameter_repository,
			self._bim_model_repository,
			used_user_repository,
			self._visualization_repository,
			is_demo,
		);

	# endregion PRIVATE METHODS

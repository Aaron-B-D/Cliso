import json;
import os;
import tempfile;
import unittest;
from pathlib import Path;
from unittest import mock;

from app.config import (
	DatabaseProvider,
	SessionCookieSameSite,
	StartupParametersError,
	StartupParametersFileError,
	StartupParametersManager,
	StartupParametersValueError,
);
from app.logger import LogLevel;


class TestStartupParametersManager(unittest.TestCase):
	"""Pruebas de la lectura de los parámetros de arranque desde un fichero de configuración temporal."""

	def setUp(self) -> None:
		"""Crea una carpeta temporal donde escribir los ficheros de configuración."""
		self._temp_directory = tempfile.TemporaryDirectory();
		self._settings_path = Path(self._temp_directory.name) / "settings.json";

	def tearDown(self) -> None:
		"""Borra la carpeta temporal."""
		self._temp_directory.cleanup();

	def _write(self, content: str) -> None:
		"""Escribe texto tal cual en el fichero de configuración temporal.

		Args:
			content: Contenido del fichero.
		"""
		self._settings_path.write_text(content, encoding="utf-8");

	def _write_json(self, content: dict[str, object]) -> None:
		"""Escribe un diccionario como JSON en el fichero de configuración temporal.

		Args:
			content: Contenido del fichero.
		"""
		self._write(json.dumps(content));

	# region Valores por defecto

	def test_load_missing_file_returns_defaults(self) -> None:
		"""Si el fichero no existe se usan los valores por defecto."""
		parameters = StartupParametersManager.load(Path(self._temp_directory.name) / "no_existe.json");

		self.assertTrue(parameters.is_demo);
		self.assertEqual(parameters.database_provider, DatabaseProvider.SQLITE);
		self.assertEqual(parameters.sqlite_directory, "data");
		self.assertEqual(parameters.log_file_path, "logs/cliso.log");
		self.assertEqual(parameters.log_level, LogLevel.INFO);
		self.assertEqual(parameters.mysql_host, "localhost");
		self.assertEqual(parameters.mysql_port, 3306);
		self.assertEqual(parameters.mysql_user, "");
		self.assertEqual(parameters.mysql_password, "");
		self.assertEqual(parameters.mysql_database, "cliso");
		self.assertEqual(parameters.allowed_origins, []);
		self.assertEqual(parameters.session_cookie_same_site, SessionCookieSameSite.LAX);

	def test_load_empty_object_returns_defaults(self) -> None:
		"""Un fichero con un objeto vacío deja todos los parámetros por defecto."""
		self._write("{}");

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertTrue(parameters.is_demo);
		self.assertEqual(parameters.database_provider, DatabaseProvider.SQLITE);
		self.assertEqual(parameters.log_level, LogLevel.INFO);
		self.assertEqual(parameters.allowed_origins, []);

	def test_load_missing_keys_keep_default(self) -> None:
		"""Las claves que faltan toman su valor por defecto y las presentes se leen."""
		self._write_json({"mysql_host": "servidor"});

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertEqual(parameters.mysql_host, "servidor");
		self.assertEqual(parameters.mysql_port, 3306);
		self.assertTrue(parameters.is_demo);

	def test_load_unknown_keys_are_ignored(self) -> None:
		"""Las claves desconocidas se ignoran sin fallar."""
		self._write_json({"clave_inventada": 5, "is_demo": False});

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertFalse(parameters.is_demo);

	def test_load_health_thresholds_default_values(self) -> None:
		"""Sin fichero, los umbrales de la comprobación de salud valen lo acordado."""
		parameters = StartupParametersManager.load(Path(self._temp_directory.name) / "no_existe.json");

		self.assertEqual(parameters.health_cache_seconds, 10);
		self.assertEqual(parameters.health_database_timeout_seconds, 2);
		self.assertEqual(parameters.health_database_slow_milliseconds, 1000);
		self.assertEqual(parameters.health_min_free_disk_megabytes, 500);

	# endregion Valores por defecto

	# region Umbrales de salud

	def test_load_health_thresholds_from_file(self) -> None:
		"""Los umbrales de la comprobación de salud se leen del fichero."""
		self._write_json({
			"health_cache_seconds": 30,
			"health_database_timeout_seconds": 5,
			"health_database_slow_milliseconds": 250,
			"health_min_free_disk_megabytes": 2048,
		});

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertEqual(parameters.health_cache_seconds, 30);
		self.assertEqual(parameters.health_database_timeout_seconds, 5);
		self.assertEqual(parameters.health_database_slow_milliseconds, 250);
		self.assertEqual(parameters.health_min_free_disk_megabytes, 2048);

	def test_load_health_threshold_accepts_the_minimum_of_one(self) -> None:
		"""El mínimo de cada umbral es 1."""
		self._write_json({"health_cache_seconds": 1});

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertEqual(parameters.health_cache_seconds, 1);

	def test_load_health_threshold_below_one_raises_value_error(self) -> None:
		"""Un umbral menor que 1 no se acepta: con 0 en la caché se perdería la protección contra peticiones continuas."""
		for key in (
			"health_cache_seconds",
			"health_database_timeout_seconds",
			"health_database_slow_milliseconds",
			"health_min_free_disk_megabytes",
		):
			with self.subTest(key=key):
				self._write_json({key: 0});

				with self.assertRaises(StartupParametersValueError):
					StartupParametersManager.load(self._settings_path);

	def test_load_health_threshold_of_wrong_type_raises_value_error(self) -> None:
		"""Un umbral que no es un número entero no se acepta."""
		self._write_json({"health_cache_seconds": "diez"});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	# endregion Umbrales de salud

	# region Fichero válido

	def test_load_full_valid_file(self) -> None:
		"""Un fichero con todos los parámetros los carga todos."""
		self._write_json({
			"is_demo": False,
			"database_provider": "mysql",
			"sqlite_directory": "otra_carpeta",
			"log_file_path": "otros/logs.log",
			"log_level": "debug",
			"mysql_host": "db.ejemplo.com",
			"mysql_port": 3307,
			"mysql_user": "usuario",
			"mysql_password": "secreto",
			"mysql_database": "mi_base",
			"allowed_origins": ["http://localhost:4200", "https://web.ejemplo.com"],
			"session_cookie_same_site": "strict",
		});

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertFalse(parameters.is_demo);
		self.assertEqual(parameters.database_provider, DatabaseProvider.MYSQL);
		self.assertEqual(parameters.sqlite_directory, "otra_carpeta");
		self.assertEqual(parameters.log_file_path, "otros/logs.log");
		self.assertEqual(parameters.log_level, LogLevel.DEBUG);
		self.assertEqual(parameters.mysql_host, "db.ejemplo.com");
		self.assertEqual(parameters.mysql_port, 3307);
		self.assertEqual(parameters.mysql_user, "usuario");
		self.assertEqual(parameters.mysql_password, "secreto");
		self.assertEqual(parameters.mysql_database, "mi_base");
		self.assertEqual(parameters.allowed_origins, ["http://localhost:4200", "https://web.ejemplo.com"]);
		self.assertEqual(parameters.session_cookie_same_site, SessionCookieSameSite.STRICT);

	def test_load_reads_utf8_content(self) -> None:
		"""El fichero se lee en UTF-8 (acentos incluidos)."""
		self._write_json({"mysql_user": "José"});

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertEqual(parameters.mysql_user, "José");

	# endregion Fichero válido

	# region Ruta del fichero

	def test_load_without_path_uses_environment_variable(self) -> None:
		"""Sin ruta explícita se usa el fichero indicado por la variable de entorno CLISO_SETTINGS."""
		self._write_json({"mysql_host": "desde_entorno"});

		with mock.patch.dict(os.environ, {"CLISO_SETTINGS": str(self._settings_path)}):
			parameters = StartupParametersManager.load();

		self.assertEqual(parameters.mysql_host, "desde_entorno");

	def test_load_explicit_path_wins_over_environment_variable(self) -> None:
		"""La ruta pasada por argumento tiene prioridad sobre la variable de entorno."""
		other_path = Path(self._temp_directory.name) / "otro.json";
		other_path.write_text(json.dumps({"mysql_host": "del_entorno"}), encoding="utf-8");
		self._write_json({"mysql_host": "del_argumento"});

		with mock.patch.dict(os.environ, {"CLISO_SETTINGS": str(other_path)}):
			parameters = StartupParametersManager.load(self._settings_path);

		self.assertEqual(parameters.mysql_host, "del_argumento");

	# endregion Ruta del fichero

	# region Errores de fichero

	def test_load_broken_json_raises_file_error(self) -> None:
		"""Un JSON roto lanza StartupParametersFileError."""
		self._write("{ esto no es json");

		with self.assertRaises(StartupParametersFileError):
			StartupParametersManager.load(self._settings_path);

	def test_load_empty_file_raises_file_error(self) -> None:
		"""Un fichero vacío no es un JSON válido."""
		self._write("");

		with self.assertRaises(StartupParametersFileError):
			StartupParametersManager.load(self._settings_path);

	def test_load_json_list_raises_file_error(self) -> None:
		"""Un JSON que no es un objeto (una lista) lanza StartupParametersFileError."""
		self._write("[1, 2, 3]");

		with self.assertRaises(StartupParametersFileError):
			StartupParametersManager.load(self._settings_path);

	def test_load_json_scalar_raises_file_error(self) -> None:
		"""Un JSON que es un solo valor (un número) lanza StartupParametersFileError."""
		self._write("42");

		with self.assertRaises(StartupParametersFileError):
			StartupParametersManager.load(self._settings_path);

	def test_load_directory_instead_of_file_raises_file_error(self) -> None:
		"""Si la ruta existe pero es una carpeta no se puede leer y lanza StartupParametersFileError."""
		with self.assertRaises(StartupParametersFileError):
			StartupParametersManager.load(Path(self._temp_directory.name));

	def test_load_file_error_is_also_a_base_error(self) -> None:
		"""Los errores de fichero se pueden capturar con la excepción base de configuración."""
		self._write("no json");

		with self.assertRaises(StartupParametersError):
			StartupParametersManager.load(self._settings_path);

	# endregion Errores de fichero

	# region Tipos erróneos

	def test_load_is_demo_as_text_raises_value_error(self) -> None:
		"""is_demo debe ser un booleano: un texto lanza StartupParametersValueError."""
		self._write_json({"is_demo": "true"});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_is_demo_as_number_raises_value_error(self) -> None:
		"""is_demo debe ser un booleano: un número lanza StartupParametersValueError."""
		self._write_json({"is_demo": 1});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_mysql_port_as_text_raises_value_error(self) -> None:
		"""mysql_port debe ser un entero: un texto lanza StartupParametersValueError."""
		self._write_json({"mysql_port": "3306"});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_mysql_port_as_boolean_raises_value_error(self) -> None:
		"""Un booleano no se acepta como entero en mysql_port."""
		self._write_json({"mysql_port": True});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_mysql_port_as_decimal_raises_value_error(self) -> None:
		"""mysql_port debe ser un entero: un decimal lanza StartupParametersValueError."""
		self._write_json({"mysql_port": 33.5});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_text_parameter_as_number_raises_value_error(self) -> None:
		"""Los parámetros de texto (mysql_host) no aceptan un número."""
		self._write_json({"mysql_host": 123});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_null_value_raises_value_error(self) -> None:
		"""Un null no es un texto: lanza StartupParametersValueError en lugar de usar el valor por defecto."""
		self._write_json({"sqlite_directory": None});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_error_message_names_the_parameter(self) -> None:
		"""El mensaje del error indica qué parámetro tiene el valor erróneo."""
		self._write_json({"mysql_port": "abc"});

		with self.assertRaises(StartupParametersValueError) as context:
			StartupParametersManager.load(self._settings_path);

		self.assertIn("mysql_port", str(context.exception));

	# endregion Tipos erróneos

	# region Orígenes permitidos

	def test_load_allowed_origins_empty_list(self) -> None:
		"""Una lista vacía de orígenes es válida."""
		self._write_json({"allowed_origins": []});

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertEqual(parameters.allowed_origins, []);

	def test_load_allowed_origins_as_text_raises_value_error(self) -> None:
		"""allowed_origins debe ser una lista: un texto lanza StartupParametersValueError."""
		self._write_json({"allowed_origins": "http://localhost:4200"});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_allowed_origins_with_non_text_item_raises_value_error(self) -> None:
		"""allowed_origins debe contener solo textos: un número dentro de la lista lanza StartupParametersValueError."""
		self._write_json({"allowed_origins": ["http://localhost:4200", 5]});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_default_origins_are_not_shared_between_calls(self) -> None:
		"""Cada carga devuelve su propia lista de orígenes: modificar una no afecta a la siguiente."""
		first = StartupParametersManager.load(Path(self._temp_directory.name) / "no_existe.json");
		first.allowed_origins.append("http://intruso");

		second = StartupParametersManager.load(Path(self._temp_directory.name) / "no_existe.json");

		self.assertEqual(second.allowed_origins, []);

	# endregion Orígenes permitidos

	# region Proveedor de base de datos

	def test_load_database_provider_sqlite(self) -> None:
		"""El proveedor sqlite se reconoce."""
		self._write_json({"database_provider": "sqlite"});

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertEqual(parameters.database_provider, DatabaseProvider.SQLITE);

	def test_load_database_provider_mysql(self) -> None:
		"""El proveedor mysql se reconoce."""
		self._write_json({"database_provider": "mysql"});

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertEqual(parameters.database_provider, DatabaseProvider.MYSQL);

	def test_load_unknown_database_provider_raises_value_error(self) -> None:
		"""Un proveedor desconocido lanza StartupParametersValueError y el mensaje lista los válidos."""
		self._write_json({"database_provider": "oracle"});

		with self.assertRaises(StartupParametersValueError) as context:
			StartupParametersManager.load(self._settings_path);

		self.assertIn("sqlite", str(context.exception));
		self.assertIn("mysql", str(context.exception));

	def test_load_database_provider_is_case_sensitive(self) -> None:
		"""El proveedor se escribe en minúsculas: 'MySQL' no es válido."""
		self._write_json({"database_provider": "MySQL"});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_database_provider_as_number_raises_value_error(self) -> None:
		"""El proveedor debe ser un texto."""
		self._write_json({"database_provider": 1});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	# endregion Proveedor de base de datos

	# region Nivel de log

	def test_load_every_valid_log_level(self) -> None:
		"""Se reconocen los cuatro niveles de log."""
		expected_levels: dict[str, LogLevel] = {
			"debug": LogLevel.DEBUG,
			"info": LogLevel.INFO,
			"warning": LogLevel.WARNING,
			"error": LogLevel.ERROR,
		};

		for text, expected in expected_levels.items():
			self._write_json({"log_level": text});

			parameters = StartupParametersManager.load(self._settings_path);

			self.assertEqual(parameters.log_level, expected);

	def test_load_unknown_log_level_raises_value_error(self) -> None:
		"""Un nivel de log desconocido lanza StartupParametersValueError."""
		self._write_json({"log_level": "verbose"});

		with self.assertRaises(StartupParametersValueError) as context:
			StartupParametersManager.load(self._settings_path);

		self.assertIn("log_level", str(context.exception));

	def test_load_log_level_as_number_raises_value_error(self) -> None:
		"""El nivel de log debe ser un texto."""
		self._write_json({"log_level": 10});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	# endregion Nivel de log

	# region Política SameSite de la cookie

	def test_load_every_valid_same_site(self) -> None:
		"""Se reconocen las tres políticas SameSite con is_demo a false."""
		expected_values: dict[str, SessionCookieSameSite] = {
			"lax": SessionCookieSameSite.LAX,
			"strict": SessionCookieSameSite.STRICT,
			"none": SessionCookieSameSite.NONE,
		};

		for text, expected in expected_values.items():
			self._write_json({"is_demo": False, "session_cookie_same_site": text});

			parameters = StartupParametersManager.load(self._settings_path);

			self.assertEqual(parameters.session_cookie_same_site, expected);

	def test_load_unknown_same_site_raises_value_error(self) -> None:
		"""Una política SameSite desconocida lanza StartupParametersValueError."""
		self._write_json({"session_cookie_same_site": "relajada"});

		with self.assertRaises(StartupParametersValueError) as context:
			StartupParametersManager.load(self._settings_path);

		self.assertIn("session_cookie_same_site", str(context.exception));

	def test_load_same_site_none_with_demo_raises_value_error(self) -> None:
		"""SameSite 'none' con is_demo a true no se permite: la cookie podría usarse desde otro sitio."""
		self._write_json({"is_demo": True, "session_cookie_same_site": "none"});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_same_site_none_with_default_demo_raises_value_error(self) -> None:
		"""Como is_demo es true por defecto, 'none' sin indicar is_demo también se rechaza."""
		self._write_json({"session_cookie_same_site": "none"});

		with self.assertRaises(StartupParametersValueError):
			StartupParametersManager.load(self._settings_path);

	def test_load_same_site_none_without_demo_is_valid(self) -> None:
		"""SameSite 'none' con is_demo a false es válido."""
		self._write_json({"is_demo": False, "session_cookie_same_site": "none"});

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertEqual(parameters.session_cookie_same_site, SessionCookieSameSite.NONE);

	def test_load_same_site_strict_with_demo_is_valid(self) -> None:
		"""Solo 'none' está prohibido en modo demo: 'strict' sí se permite."""
		self._write_json({"is_demo": True, "session_cookie_same_site": "strict"});

		parameters = StartupParametersManager.load(self._settings_path);

		self.assertEqual(parameters.session_cookie_same_site, SessionCookieSameSite.STRICT);

	# endregion Política SameSite de la cookie


if __name__ == "__main__":
	unittest.main();

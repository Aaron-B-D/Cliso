import unittest;
from pathlib import Path;

from app.config import DatabaseProvider, StartupParameters;
from app.utils import PathUtils;


class TestStartupParameters(unittest.TestCase):
	"""Pruebas de los valores calculados de los parámetros de arranque."""

	# region Nombre de la base de datos

	def test_database_name_demo_sqlite(self) -> None:
		"""En modo demo con SQLite la base de datos se llama 'cliso-demo'."""
		parameters = StartupParameters(is_demo=True, database_provider=DatabaseProvider.SQLITE);

		self.assertEqual(parameters.database_name, "cliso-demo");

	def test_database_name_demo_mysql(self) -> None:
		"""En modo demo con MySQL también se llama 'cliso-demo', ignorando mysql_database."""
		parameters = StartupParameters(is_demo=True, database_provider=DatabaseProvider.MYSQL, mysql_database="otra");

		self.assertEqual(parameters.database_name, "cliso-demo");

	def test_database_name_real_sqlite(self) -> None:
		"""En modo real con SQLite la base de datos se llama 'cliso'."""
		parameters = StartupParameters(is_demo=False, database_provider=DatabaseProvider.SQLITE, mysql_database="otra");

		self.assertEqual(parameters.database_name, "cliso");

	def test_database_name_real_mysql(self) -> None:
		"""En modo real con MySQL se usa mysql_database."""
		parameters = StartupParameters(is_demo=False, database_provider=DatabaseProvider.MYSQL, mysql_database="mi_base");

		self.assertEqual(parameters.database_name, "mi_base");

	# endregion Nombre de la base de datos

	# region Rutas

	def test_database_file_relative_directory_is_resolved_from_api_root(self) -> None:
		"""Una carpeta SQLite relativa se resuelve desde la raíz de Cliso.API."""
		parameters = StartupParameters(is_demo=False, sqlite_directory="datos");

		self.assertEqual(parameters.database_file, PathUtils.API_ROOT / "datos" / "cliso.db");

	def test_database_file_absolute_directory_is_kept(self) -> None:
		"""Una carpeta SQLite absoluta se respeta tal cual."""
		absolute_directory = (PathUtils.API_ROOT / "carpeta_absoluta").resolve();
		parameters = StartupParameters(is_demo=True, sqlite_directory=str(absolute_directory));

		self.assertEqual(parameters.database_file, absolute_directory / "cliso-demo.db");

	def test_log_file_relative_path_is_resolved_from_api_root(self) -> None:
		"""El fichero de log relativo se resuelve desde la raíz de Cliso.API."""
		parameters = StartupParameters(log_file_path="logs/prueba.log");

		self.assertEqual(parameters.log_file, PathUtils.API_ROOT / "logs" / "prueba.log");

	def test_log_file_absolute_path_is_kept(self) -> None:
		"""El fichero de log absoluto se respeta tal cual."""
		absolute_path = (PathUtils.API_ROOT / "fuera" / "x.log").resolve();
		parameters = StartupParameters(log_file_path=str(absolute_path));

		self.assertEqual(parameters.log_file, Path(absolute_path));

	# endregion Rutas

	# region Representación de texto

	def test_repr_does_not_include_mysql_password(self) -> None:
		"""La contraseña de MySQL no aparece en la representación de texto para que no acabe en un log."""
		parameters = StartupParameters(mysql_password="clave_super_secreta");

		self.assertNotIn("clave_super_secreta", repr(parameters));

	# endregion Representación de texto


if __name__ == "__main__":
	unittest.main();

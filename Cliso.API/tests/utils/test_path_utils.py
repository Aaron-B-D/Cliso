import unittest;
from pathlib import Path;

from app.utils import PathUtils;


class TestPathUtils(unittest.TestCase):
	"""Pruebas de PathUtils: cálculo de rutas absolutas."""

	def test_api_root_is_the_cliso_api_folder(self) -> None:
		"""La raíz es una carpeta absoluta que contiene la carpeta app."""
		self.assertTrue(PathUtils.API_ROOT.is_absolute());
		self.assertTrue((PathUtils.API_ROOT / "app").is_dir());

	def test_resolve_relative_path_is_based_on_api_root(self) -> None:
		"""Una ruta relativa se resuelve desde la raíz de la API."""
		result = PathUtils.resolve("data/cliso.db");
		self.assertEqual(PathUtils.API_ROOT / "data" / "cliso.db", result);
		self.assertTrue(result.is_absolute());

	def test_resolve_absolute_path_is_unchanged(self) -> None:
		"""Una ruta absoluta se devuelve tal cual."""
		absolute = PathUtils.API_ROOT.parent / "otra" / "carpeta";
		self.assertEqual(absolute, PathUtils.resolve(str(absolute)));

	def test_resolve_returns_path_instance(self) -> None:
		"""El resultado es un Path, no un texto."""
		self.assertIsInstance(PathUtils.resolve("logs"), Path);

	def test_resolve_does_not_require_the_path_to_exist(self) -> None:
		"""Resolver no comprueba que la ruta exista ni la crea."""
		result = PathUtils.resolve("carpeta_que_no_existe_xyz/fichero.txt");
		self.assertFalse(result.exists());

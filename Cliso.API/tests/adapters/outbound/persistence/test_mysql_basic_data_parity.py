import unittest;

from app.adapters.outbound.persistence import MySQLAdapter, SQLiteAdapter;
from app.utils import FileUtils;


class TestMySQLBasicDataParity(unittest.TestCase):
	"""Pruebas de que los datos básicos de MySQL y de SQLite son los mismos (análisis de texto, sin servidor)."""

	def test_same_statements_ignoring_comments(self) -> None:
		"""Los dos ficheros contienen el mismo INSERT, sin contar los comentarios ni los espacios."""
		mysql_text = FileUtils.read_text(MySQLAdapter._BASIC_DATA_PATH);  # pyright: ignore[reportPrivateUsage]
		sqlite_text = FileUtils.read_text(SQLiteAdapter._BASIC_DATA_PATH);  # pyright: ignore[reportPrivateUsage]
		self.assertEqual(self._normalize(sqlite_text), self._normalize(mysql_text));

	def test_five_application_parameters_are_loaded(self) -> None:
		"""Se cargan los cinco parámetros de la aplicación (tipo, valor por defecto y valor actual)."""
		text = self._normalize(FileUtils.read_text(MySQLAdapter._BASIC_DATA_PATH));  # pyright: ignore[reportPrivateUsage]
		for parameter_type in (
			"LANGUAGE",
			"BIM_MODELS_DIRECTORY",
			"SESSION_TIMEOUT_MILLISECONDS",
			"BIM_MODELS_REFRESH_INTERVAL",
			"BIM_MODEL_MAX_FILE_SIZE_MEGABYTES",
		):
			self.assertIn(f"('{parameter_type}'", text);

	@staticmethod
	def _normalize(script: str) -> str:
		"""Quita las líneas de comentario y unifica los espacios de un script SQL.

		Args:
			script: Contenido del fichero SQL.

		Returns:
			El script sin comentarios y con los espacios simplificados.
		"""
		lines = [line for line in script.split("\n") if not line.strip().startswith("--")];
		return " ".join(" ".join(lines).split());

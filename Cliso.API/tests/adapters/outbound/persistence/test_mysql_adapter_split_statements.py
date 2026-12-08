import unittest;

from app.adapters.outbound.persistence import MySQLAdapter;
from app.utils import FileUtils;


class TestMySQLAdapterSplitStatements(unittest.TestCase):
	"""Pruebas del troceado de scripts SQL de MySQLAdapter, que no necesita servidor."""

	def test_splits_by_semicolon(self) -> None:
		"""Dos sentencias separadas por punto y coma dan dos sentencias sin el punto y coma."""
		result = MySQLAdapter._split_statements("SELECT 1; SELECT 2;");  # pyright: ignore[reportPrivateUsage]
		self.assertEqual(["SELECT 1", "SELECT 2"], result);

	def test_last_statement_without_semicolon_is_kept(self) -> None:
		"""La última sentencia se conserva aunque no acabe en punto y coma."""
		result = MySQLAdapter._split_statements("SELECT 1; SELECT 2");  # pyright: ignore[reportPrivateUsage]
		self.assertEqual(["SELECT 1", "SELECT 2"], result);

	def test_empty_script_gives_no_statements(self) -> None:
		"""Un script vacío, de espacios o de solo comentarios no da sentencias."""
		self.assertEqual([], MySQLAdapter._split_statements(""));  # pyright: ignore[reportPrivateUsage]
		self.assertEqual([], MySQLAdapter._split_statements(" \n ; ;\n"));  # pyright: ignore[reportPrivateUsage]
		self.assertEqual([], MySQLAdapter._split_statements("-- nada\n# nada\n/* nada */"));  # pyright: ignore[reportPrivateUsage]

	def test_semicolon_inside_quotes_does_not_split(self) -> None:
		"""Un punto y coma dentro de un texto (comilla simple, doble o invertida) no corta la sentencia."""
		script = "INSERT INTO t VALUES ('a;b'); INSERT INTO t VALUES (\"c;d\"); SELECT `e;f` FROM t;";
		result = MySQLAdapter._split_statements(script);  # pyright: ignore[reportPrivateUsage]
		self.assertEqual(
			["INSERT INTO t VALUES ('a;b')", "INSERT INTO t VALUES (\"c;d\")", "SELECT `e;f` FROM t"],
			result,
		);

	def test_escaped_and_doubled_quotes_stay_inside_the_text(self) -> None:
		"""Una comilla escapada con barra o repetida no cierra el texto."""
		result = MySQLAdapter._split_statements("SELECT 'it\\'s; ok'; SELECT 'it''s; ok';");  # pyright: ignore[reportPrivateUsage]
		self.assertEqual(["SELECT 'it\\'s; ok'", "SELECT 'it''s; ok'"], result);

	def test_line_comments_are_discarded(self) -> None:
		"""Los comentarios `--` y `#` se descartan, aunque lleven un punto y coma."""
		script = "-- primero; no\nSELECT 1; # segundo; no\nSELECT 2;";
		result = MySQLAdapter._split_statements(script);  # pyright: ignore[reportPrivateUsage]
		self.assertEqual(["SELECT 1", "SELECT 2"], result);

	def test_block_comments_are_discarded(self) -> None:
		"""Los comentarios `/* ... */` se descartan, aunque lleven un punto y coma."""
		result = MySQLAdapter._split_statements("SELECT /* uno; dos */ 1; SELECT 2;");  # pyright: ignore[reportPrivateUsage]
		# El comentario se sustituye por un espacio, así que quedan tres espacios entre SELECT y 1.
		self.assertEqual(["SELECT   1", "SELECT 2"], result);

	def test_comment_markers_inside_text_are_kept(self) -> None:
		"""Dentro de un texto, `--`, `#` y `/*` son contenido y no comentarios."""
		result = MySQLAdapter._split_statements("SELECT '-- # /* no'; SELECT 2;");  # pyright: ignore[reportPrivateUsage]
		self.assertEqual(["SELECT '-- # /* no'", "SELECT 2"], result);

	def test_real_schema_gives_one_statement_per_table(self) -> None:
		"""El esquema real de MySQL se trocea en una sentencia CREATE TABLE por tabla (6 tablas)."""
		script = FileUtils.read_text(MySQLAdapter._SCHEMA_PATH);  # pyright: ignore[reportPrivateUsage]
		statements = MySQLAdapter._split_statements(script);  # pyright: ignore[reportPrivateUsage]
		self.assertEqual(6, len(statements));
		for statement in statements:
			self.assertTrue(statement.startswith("CREATE TABLE "), statement);

	def test_real_basic_data_gives_one_insert_per_table(self) -> None:
		"""Los datos básicos reales de MySQL son un INSERT en visualization_piece_type y otro en application_parameter."""
		script = FileUtils.read_text(MySQLAdapter._BASIC_DATA_PATH);  # pyright: ignore[reportPrivateUsage]
		statements = MySQLAdapter._split_statements(script);  # pyright: ignore[reportPrivateUsage]
		self.assertEqual(2, len(statements));
		self.assertTrue(statements[0].startswith("INSERT INTO visualization_piece_type"));
		self.assertTrue(statements[1].startswith("INSERT INTO application_parameter"));

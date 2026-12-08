import re;
import unittest;
from typing import Any, ClassVar;

from app.adapters.outbound.persistence import MySQLAdapter, SQLiteAdapter;
from app.utils import FileUtils;


class TestMySQLSchemaParity(unittest.TestCase):
	"""Pruebas de que `mysql_schema.sql` y `sqlite_schema.sql` describen lo mismo, por análisis de texto (sin servidor).

	Comparan tablas, columnas (orden, obligatoriedad, unicidad, clave primaria y autoincremento), familia de tipo,
	valores por defecto booleanos y claves foráneas. No prueban que MySQL acepte el SQL: eso exige un servidor.
	"""

	_TABLE_PATTERN: ClassVar[re.Pattern[str]] = re.compile(r"CREATE TABLE (\w+) \((.*?)\n\);", re.DOTALL);
	"""Una sentencia CREATE TABLE: nombre y cuerpo."""

	_FOREIGN_KEY_PATTERN: ClassVar[re.Pattern[str]] = re.compile(r"FOREIGN KEY \((\w+)\) REFERENCES (\w+)\((\w+)\)( ON DELETE CASCADE)?");
	"""Clave foránea al final de la tabla (estilo MySQL)."""

	_INLINE_REFERENCE_PATTERN: ClassVar[re.Pattern[str]] = re.compile(r"REFERENCES (\w+)\((\w+)\)( ON DELETE CASCADE)?");
	"""Clave foránea en la propia columna (estilo SQLite)."""

	def setUp(self) -> None:
		"""Lee y analiza los dos esquemas."""
		mysql_path = MySQLAdapter._SCHEMA_PATH;  # pyright: ignore[reportPrivateUsage]
		sqlite_path = SQLiteAdapter._SCHEMA_PATH;  # pyright: ignore[reportPrivateUsage]
		self._mysql = self._parse(FileUtils.read_text(mysql_path));
		self._sqlite = self._parse(FileUtils.read_text(sqlite_path));

	def test_same_tables_in_same_order(self) -> None:
		"""Los dos esquemas tienen las mismas tablas y en el mismo orden (importa por las claves foráneas)."""
		self.assertEqual(
			["application_parameter", "user", "bim_model", "visualization", "visualization_piece_type", "visualization_piece"],
			list(self._mysql.keys()),
		);
		self.assertEqual(list(self._mysql.keys()), list(self._sqlite.keys()));

	def test_same_columns_in_same_order(self) -> None:
		"""Cada tabla tiene las mismas columnas y en el mismo orden."""
		for table in self._mysql:
			mysql_columns = [column["name"] for column in self._mysql[table]["columns"]];
			sqlite_columns = [column["name"] for column in self._sqlite[table]["columns"]];
			self.assertEqual(mysql_columns, sqlite_columns, table);

	def test_same_nullability_uniqueness_and_primary_key(self) -> None:
		"""Cada columna coincide en si admite NULL, si es única, si es clave primaria y si es autoincremental."""
		for table in self._mysql:
			for mysql_column, sqlite_column in zip(self._mysql[table]["columns"], self._sqlite[table]["columns"]):
				name = f"{table}.{mysql_column['name']}";
				self.assertEqual(sqlite_column["nullable"], mysql_column["nullable"], f"nullable de {name}");
				self.assertEqual(sqlite_column["unique"], mysql_column["unique"], f"unique de {name}");
				self.assertEqual(sqlite_column["primary_key"], mysql_column["primary_key"], f"primary key de {name}");
				self.assertEqual(sqlite_column["autoincrement"], mysql_column["autoincrement"], f"autoincrement de {name}");

	def test_type_families_match(self) -> None:
		"""Los tipos son equivalentes: BIGINT, INT y BOOLEAN son enteros en SQLite; DATETIME, VARCHAR, TEXT y JSON son texto."""
		for table in self._mysql:
			for mysql_column, sqlite_column in zip(self._mysql[table]["columns"], self._sqlite[table]["columns"]):
				name = f"{table}.{mysql_column['name']}";
				self.assertEqual(sqlite_column["family"], mysql_column["family"], f"tipo de {name}");

	def test_every_table_has_an_autoincrement_id(self) -> None:
		"""Todas las tablas tienen `id` clave primaria y autoincremental, salvo `visualization_piece_type`, cuyo `id` es el valor del enumerado (texto)."""
		for schema in (self._mysql, self._sqlite):
			for table in schema:
				first = schema[table]["columns"][0];
				self.assertEqual("id", first["name"], table);
				self.assertTrue(first["primary_key"], table);
				if table == "visualization_piece_type":
					self.assertEqual("text", first["family"], table);
					self.assertFalse(first["autoincrement"], table);
				else:
					self.assertTrue(first["autoincrement"], table);

	def test_boolean_defaults_match(self) -> None:
		"""Los valores por defecto de MySQL (TRUE/FALSE) equivalen a los de SQLite (1/0)."""
		checked = 0;
		for table in self._mysql:
			for mysql_column, sqlite_column in zip(self._mysql[table]["columns"], self._sqlite[table]["columns"]):
				if mysql_column["default"] is not None:
					self.assertEqual(sqlite_column["default"], mysql_column["default"], f"default de {table}.{mysql_column['name']}");
					checked += 1;
				else:
					# MySQL no declara valor por defecto en esta columna (los TEXT no lo admiten): no hay nada que comparar.
					pass;
		self.assertEqual(4, checked);  # active en user, bim_model y visualization, e is_public.

	def test_same_foreign_keys(self) -> None:
		"""Las claves foráneas coinciden: columna, tabla y columna referenciadas y borrado en cascada."""
		for table in self._mysql:
			self.assertEqual(sorted(self._sqlite[table]["foreign_keys"]), sorted(self._mysql[table]["foreign_keys"]), table);
		self.assertEqual(
			[("visualization_id", "visualization", "id", True), ("type", "visualization_piece_type", "id", False)],
			self._mysql["visualization_piece"]["foreign_keys"],
		);
		self.assertEqual(2, len(self._mysql["visualization"]["foreign_keys"]));

	def test_every_foreign_key_references_an_existing_table_declared_before(self) -> None:
		"""Cada clave foránea apunta a una tabla creada antes, para que el script se pueda ejecutar en orden."""
		for schema in (self._mysql, self._sqlite):
			declared: list[str] = [];
			for table in schema:
				for column, reference_table, reference_column, cascade in schema[table]["foreign_keys"]:
					self.assertIn(reference_table, declared, f"{table}.{column}");
					self.assertEqual("id", reference_column);
					self.assertIsInstance(cascade, bool);
				declared.append(table);

	@staticmethod
	def _parse(script: str) -> dict[str, dict[str, Any]]:
		"""Analiza un esquema SQL de este proyecto (una columna por línea).

		Args:
			script: Contenido del fichero de esquema.

		Returns:
			Por cada tabla, en orden, sus `columns` (nombre, nullable, unique, primary_key, autoincrement, family, default)
			y sus `foreign_keys` (columna, tabla, columna referenciada, cascada).
		"""
		tables: dict[str, dict[str, Any]] = {};
		for match in TestMySQLSchemaParity._TABLE_PATTERN.finditer(script):
			columns: list[dict[str, Any]] = [];
			foreign_keys: list[tuple[str, str, str, bool]] = [];
			for raw_line in match.group(2).split("\n"):
				line = raw_line.strip().rstrip(",");
				upper = line.upper();
				if line == "":
					# Línea vacía: no hay nada que analizar.
					pass;
				elif upper.startswith("FOREIGN KEY"):
					found = TestMySQLSchemaParity._FOREIGN_KEY_PATTERN.search(line);
					assert found is not None, line;
					foreign_keys.append((found.group(1), found.group(2), found.group(3), found.group(4) is not None));
				else:
					parts = line.split();
					type_word = re.sub(r"\(.*\)", "", parts[1]).upper();
					family = "integer" if type_word in ("BIGINT", "BOOLEAN", "INT", "INTEGER") else "text";
					default_match = re.search(r"DEFAULT (\w+)", upper);
					default: str | None = None;
					if default_match is not None and default_match.group(1) in ("TRUE", "FALSE", "1", "0"):
						default = {"TRUE": "1", "FALSE": "0"}.get(default_match.group(1), default_match.group(1));
					else:
						# Sin valor por defecto, o uno de texto (cadena vacía), que no se compara.
						pass;
					primary_key = "PRIMARY KEY" in upper;
					columns.append({
						"name": parts[0],
						"nullable": "NOT NULL" not in upper and not primary_key,
						"unique": "UNIQUE" in upper,
						"primary_key": primary_key,
						"autoincrement": "AUTOINCREMENT" in upper or "AUTO_INCREMENT" in upper,
						"family": family,
						"default": default,
					});
					reference = TestMySQLSchemaParity._INLINE_REFERENCE_PATTERN.search(line);
					if reference is not None:
						foreign_keys.append((parts[0], reference.group(1), reference.group(2), reference.group(3) is not None));
					else:
						# La columna no es clave foránea en línea.
						pass;
			tables[match.group(1)] = {"columns": columns, "foreign_keys": foreign_keys};
		return tables;

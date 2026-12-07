import tempfile;
import unittest;
from pathlib import Path;

from app.utils import FileUtils;


class TestFileUtils(unittest.TestCase):
	"""Pruebas de FileUtils: operaciones sobre carpetas y ficheros, siempre en una carpeta temporal."""

	def setUp(self) -> None:
		"""Crea la carpeta temporal en la que trabaja cada prueba."""
		self._temporary_directory = tempfile.TemporaryDirectory();
		self._root = Path(self._temporary_directory.name);

	def tearDown(self) -> None:
		"""Borra la carpeta temporal y todo lo que contiene."""
		self._temporary_directory.cleanup();

	# region create_directory

	def test_create_directory_creates_missing_parents(self) -> None:
		"""Crea la carpeta con todas las que falten por encima."""
		target = self._root / "a" / "b" / "c";
		FileUtils.create_directory(target);
		self.assertTrue(target.is_dir());

	def test_create_directory_existing_does_nothing(self) -> None:
		"""Si la carpeta ya existe no falla y conserva su contenido."""
		target = self._root / "existente";
		target.mkdir();
		(target / "fichero.txt").write_text("x", encoding="utf-8");
		FileUtils.create_directory(target);
		self.assertTrue((target / "fichero.txt").exists());

	def test_create_directory_over_a_file_raises_os_error(self) -> None:
		"""Si en esa ruta hay un fichero, el fallo del sistema se escapa como OSError."""
		file_path = self._root / "fichero";
		file_path.write_text("x", encoding="utf-8");
		with self.assertRaises(OSError):
			FileUtils.create_directory(file_path);

	# endregion create_directory

	# region copy

	def test_copy_creates_identical_file_and_keeps_source(self) -> None:
		"""La copia tiene el mismo contenido y el original sigue ahí."""
		source = self._root / "origen.bin";
		destination = self._root / "copia.bin";
		source.write_bytes(b"\x00\x01\x02contenido");
		FileUtils.copy(source, destination);
		self.assertEqual(b"\x00\x01\x02contenido", destination.read_bytes());
		self.assertTrue(source.exists());

	def test_copy_replaces_existing_destination(self) -> None:
		"""Si el destino existe se sustituye."""
		source = self._root / "origen.txt";
		destination = self._root / "destino.txt";
		source.write_text("nuevo", encoding="utf-8");
		destination.write_text("antiguo", encoding="utf-8");
		FileUtils.copy(source, destination);
		self.assertEqual("nuevo", destination.read_text(encoding="utf-8"));

	def test_copy_missing_source_raises_os_error(self) -> None:
		"""Copiar un fichero que no existe lanza OSError."""
		with self.assertRaises(OSError):
			FileUtils.copy(self._root / "no_existe.txt", self._root / "destino.txt");

	def test_copy_to_missing_directory_raises_os_error(self) -> None:
		"""Si la carpeta de destino no existe, lanza OSError (no la crea)."""
		source = self._root / "origen.txt";
		source.write_text("x", encoding="utf-8");
		with self.assertRaises(OSError):
			FileUtils.copy(source, self._root / "no_existe" / "copia.txt");

	# endregion copy

	# region delete

	def test_delete_removes_file(self) -> None:
		"""Borra un fichero existente."""
		target = self._root / "borrar.txt";
		target.write_text("x", encoding="utf-8");
		FileUtils.delete(target);
		self.assertFalse(target.exists());

	def test_delete_missing_file_does_nothing(self) -> None:
		"""Si el fichero no existe no lanza nada."""
		FileUtils.delete(self._root / "no_existe.txt");
		self.assertFalse((self._root / "no_existe.txt").exists());

	def test_delete_directory_raises_os_error(self) -> None:
		"""Borrar una carpeta no es borrar un fichero: lanza OSError y la carpeta sigue."""
		target = self._root / "carpeta";
		target.mkdir();
		with self.assertRaises(OSError):
			FileUtils.delete(target);
		self.assertTrue(target.is_dir());

	# endregion delete

	# region read_text

	def test_read_text_returns_utf8_content(self) -> None:
		"""Lee el contenido en UTF-8, con acentos y eñes."""
		target = self._root / "texto.txt";
		target.write_bytes("Año nuevo: café\nsegunda línea".encode("utf-8"));
		self.assertEqual("Año nuevo: café\nsegunda línea", FileUtils.read_text(target));

	def test_read_text_empty_file_returns_empty_string(self) -> None:
		"""Un fichero vacío da una cadena vacía."""
		target = self._root / "vacio.txt";
		target.write_text("", encoding="utf-8");
		self.assertEqual("", FileUtils.read_text(target));

	def test_read_text_missing_file_raises_os_error(self) -> None:
		"""Leer un fichero que no existe lanza OSError."""
		with self.assertRaises(OSError):
			FileUtils.read_text(self._root / "no_existe.txt");

	# endregion read_text

	# region append_text

	def test_append_text_creates_file_if_missing(self) -> None:
		"""Si el fichero no existe lo crea con el texto."""
		target = self._root / "nuevo.log";
		FileUtils.append_text(target, "primera\n");
		self.assertEqual("primera\n", target.read_text(encoding="utf-8"));

	def test_append_text_adds_at_the_end_without_overwriting(self) -> None:
		"""Cada llamada añade al final, sin pisar lo anterior."""
		target = self._root / "acumulado.log";
		FileUtils.append_text(target, "uno\n");
		FileUtils.append_text(target, "dos\n");
		self.assertEqual("uno\ndos\n", FileUtils.read_text(target));

	def test_append_text_writes_utf8(self) -> None:
		"""El texto con caracteres no ASCII se guarda en UTF-8 y se lee igual."""
		target = self._root / "utf8.log";
		# Sin salto de línea: en Windows el modo texto lo convertiría en '\r\n' y el resultado dependería del sistema.
		FileUtils.append_text(target, "ñandú €");
		self.assertEqual("ñandú €".encode("utf-8"), target.read_bytes());

	def test_append_text_to_missing_directory_raises_os_error(self) -> None:
		"""Si la carpeta no existe, lanza OSError (no la crea)."""
		with self.assertRaises(OSError):
			FileUtils.append_text(self._root / "no_existe" / "x.log", "texto");

	# endregion append_text

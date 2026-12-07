import tempfile;
import unittest;
from pathlib import Path;
from typing import ClassVar;

from app.adapters.outbound.storage import LocalBIMModelFileStorage;
from app.application.exceptions import BIMModelContentNotFoundError, BIMModelContentTooLargeError, FileStorageError;
from tests.fakes import FakeAsyncByteStream;


class TestLocalBIMModelFileStorage(unittest.IsolatedAsyncioTestCase):
	"""Pruebas de `LocalBIMModelFileStorage` con una carpeta temporal (nunca la carpeta de datos real)."""

	# region PRIVATE CONSTANTS

	_LIMIT: ClassVar[int] = 1024;
	"""Límite de tamaño, en bytes, que se pasa a `save` en las pruebas que no prueban el límite (los contenidos son más pequeños)."""

	# endregion PRIVATE CONSTANTS

	# region SETUP

	def setUp(self) -> None:
		"""Crea la carpeta temporal (todavía sin la subcarpeta de almacenamiento) y el almacenamiento."""
		self._temp_directory = tempfile.TemporaryDirectory();
		self._root = Path(self._temp_directory.name);
		self._storage_directory = self._root / "bim_models";
		self._storage = LocalBIMModelFileStorage(self._storage_directory);

	def tearDown(self) -> None:
		"""Borra la carpeta temporal."""
		self._temp_directory.cleanup();

	# endregion SETUP

	# region TESTS: SAVE

	async def test_save_writes_the_chunks_in_order(self) -> None:
		"""`save` escribe todos los trozos, en orden, en un solo fichero."""
		content = FakeAsyncByteStream([b"abc", b"def", b"ghi"]);

		await self._storage.save("model.ifc", content, self._LIMIT);

		self.assertEqual(b"abcdefghi", (self._storage_directory / "model.ifc").read_bytes());

	async def test_save_creates_the_directory(self) -> None:
		"""`save` crea la carpeta de almacenamiento si no existe."""
		self.assertFalse(self._storage_directory.exists());

		await self._storage.save("model.ifc", FakeAsyncByteStream([b"x"]), self._LIMIT);

		self.assertTrue(self._storage_directory.is_dir());

	async def test_save_empty_content_creates_an_empty_file(self) -> None:
		"""Un contenido sin trozos crea un fichero vacío."""
		await self._storage.save("empty.ifc", FakeAsyncByteStream([]), self._LIMIT);

		self.assertTrue((self._storage_directory / "empty.ifc").is_file());
		self.assertEqual(0, self._storage.get_size("empty.ifc"));

	async def test_save_leaves_no_temp_file(self) -> None:
		"""Tras guardar bien no queda el fichero `.tmp`."""
		await self._storage.save("model.ifc", FakeAsyncByteStream([b"abc"]), self._LIMIT);

		self.assertEqual(["model.ifc"], self._list_directory());

	async def test_save_replaces_the_previous_file(self) -> None:
		"""Guardar con un nombre que ya existe sustituye el contenido anterior."""
		await self._storage.save("model.ifc", FakeAsyncByteStream([b"antiguo y largo"]), self._LIMIT);

		await self._storage.save("model.ifc", FakeAsyncByteStream([b"nuevo"]), self._LIMIT);

		self.assertEqual(b"nuevo", (self._storage_directory / "model.ifc").read_bytes());

	async def test_save_failure_in_the_middle_raises_file_storage_error(self) -> None:
		"""Si la lectura falla a mitad, `save` lanza `FileStorageError` con el nombre del fichero."""
		content = FakeAsyncByteStream([b"abc", b"def", b"ghi"], fail_after_chunks=2);

		with self.assertRaises(FileStorageError) as context:
			await self._storage.save("model.ifc", content, self._LIMIT);

		self.assertIn("model.ifc", str(context.exception));
		self.assertIsInstance(context.exception.__cause__, OSError);

	async def test_save_failure_without_previous_file_leaves_nothing(self) -> None:
		"""Si falla y no había fichero anterior, no queda ni el fichero ni el temporal."""
		content = FakeAsyncByteStream([b"abc", b"def"], fail_after_chunks=1);

		with self.assertRaises(FileStorageError):
			await self._storage.save("model.ifc", content, self._LIMIT);

		self.assertEqual([], self._list_directory());
		self.assertEqual(0, self._storage.get_size("model.ifc"));

	async def test_save_failure_keeps_the_previous_file_and_leaves_no_temp(self) -> None:
		"""Si falla a mitad, el fichero anterior se conserva intacto y no queda el `.tmp`."""
		await self._storage.save("model.ifc", FakeAsyncByteStream([b"contenido original"]), self._LIMIT);
		content = FakeAsyncByteStream([b"nuevo", b"roto", b"parcial"], fail_after_chunks=2);

		with self.assertRaises(FileStorageError):
			await self._storage.save("model.ifc", content, self._LIMIT);

		self.assertEqual(b"contenido original", (self._storage_directory / "model.ifc").read_bytes());
		self.assertEqual(["model.ifc"], self._list_directory());

	async def test_save_failure_on_first_chunk_keeps_the_previous_file(self) -> None:
		"""Un fallo antes de recibir ningún trozo tampoco estropea el fichero anterior."""
		await self._storage.save("model.ifc", FakeAsyncByteStream([b"original"]), self._LIMIT);

		with self.assertRaises(FileStorageError):
			await self._storage.save("model.ifc", FakeAsyncByteStream([b"x"], fail_after_chunks=0), self._LIMIT);

		self.assertEqual(b"original", (self._storage_directory / "model.ifc").read_bytes());

	async def test_save_in_a_missing_subfolder_raises_file_storage_error(self) -> None:
		"""Un nombre con una subcarpeta que no existe no se puede escribir: `FileStorageError`."""
		with self.assertRaises(FileStorageError):
			await self._storage.save("sub/model.ifc", FakeAsyncByteStream([b"x"]), self._LIMIT);

	async def test_save_in_a_file_path_as_directory_raises_file_storage_error(self) -> None:
		"""Si la ruta de almacenamiento es un fichero y no una carpeta, `save` lanza `FileStorageError`."""
		blocked_path = self._root / "bloqueado";
		blocked_path.write_bytes(b"soy un fichero");
		storage = LocalBIMModelFileStorage(blocked_path);

		with self.assertRaises(FileStorageError):
			await storage.save("model.ifc", FakeAsyncByteStream([b"x"]), self._LIMIT);

	async def test_save_over_the_size_limit_aborts_and_leaves_nothing(self) -> None:
		"""Si el fichero supera el límite recibido, `save` lanza `BIMModelContentTooLargeError` y no deja ni fichero ni temporal."""
		content = FakeAsyncByteStream([b"abcd", b"efgh", b"ijkl"]);

		with self.assertRaises(BIMModelContentTooLargeError):
			await self._storage.save("model.ifc", content, 10);

		self.assertEqual([], self._list_directory());
		self.assertEqual(0, self._storage.get_size("model.ifc"));

	async def test_save_over_the_size_limit_keeps_the_previous_file(self) -> None:
		"""Una subida que supera el límite no estropea el fichero que ya había."""
		await self._storage.save("model.ifc", FakeAsyncByteStream([b"original"]), self._LIMIT);

		with self.assertRaises(BIMModelContentTooLargeError):
			await self._storage.save("model.ifc", FakeAsyncByteStream([b"123456", b"789012"]), 10);

		self.assertEqual(b"original", (self._storage_directory / "model.ifc").read_bytes());
		self.assertEqual(["model.ifc"], self._list_directory());

	async def test_save_exactly_at_the_size_limit_is_allowed(self) -> None:
		"""Un fichero que mide justo el límite se guarda."""
		await self._storage.save("model.ifc", FakeAsyncByteStream([b"12345", b"67890"]), 10);

		self.assertEqual(b"1234567890", (self._storage_directory / "model.ifc").read_bytes());

	async def test_save_one_byte_over_the_size_limit_is_rejected(self) -> None:
		"""Un fichero que mide un byte más que el límite se rechaza."""
		with self.assertRaises(BIMModelContentTooLargeError):
			await self._storage.save("model.ifc", FakeAsyncByteStream([b"12345", b"678901"]), 10);

		self.assertEqual([], self._list_directory());

	async def test_save_applies_the_limit_given_in_each_call(self) -> None:
		"""El límite no se guarda en el almacenamiento: cada llamada usa el que recibe."""
		content = [b"12345", b"678901"];

		with self.assertRaises(BIMModelContentTooLargeError):
			await self._storage.save("model.ifc", FakeAsyncByteStream(content), 10);

		await self._storage.save("model.ifc", FakeAsyncByteStream(content), 11);

		self.assertEqual(b"12345678901", (self._storage_directory / "model.ifc").read_bytes());

	async def test_save_too_large_message_shows_the_limit_in_megabytes(self) -> None:
		"""El mensaje del error indica el límite en megabytes."""
		with self.assertRaises(BIMModelContentTooLargeError) as context:
			await self._storage.save("model.ifc", FakeAsyncByteStream([b"a" * (1024 * 1024 + 1)]), 1024 * 1024);

		self.assertIn("1 MB", str(context.exception));

	async def test_save_cut_off_by_the_client_leaves_no_partial_file(self) -> None:
		"""Si la subida se corta a mitad, no queda el parcial en el disco."""
		with self.assertRaises(FileStorageError):
			await self._storage.save(
				"model.ifc", FakeAsyncByteStream([b"abc", b"def"], fail_after_chunks=1), self._LIMIT
			);

		self.assertEqual([], self._list_directory());

	# endregion TESTS: SAVE

	# region TESTS: IMPORT FILE

	def test_import_file_copies_the_source(self) -> None:
		"""`import_file` guarda una copia y deja intacto el original."""
		source = self._root / "origen.ifc";
		source.write_bytes(b"contenido del origen");

		self._storage.import_file("copia.ifc", source);

		self.assertEqual(b"contenido del origen", (self._storage_directory / "copia.ifc").read_bytes());
		self.assertEqual(b"contenido del origen", source.read_bytes());

	def test_import_file_creates_the_directory_and_leaves_no_temp(self) -> None:
		"""`import_file` crea la carpeta y no deja el `.tmp`."""
		source = self._root / "origen.ifc";
		source.write_bytes(b"abc");

		self._storage.import_file("copia.ifc", source);

		self.assertEqual(["copia.ifc"], self._list_directory());

	def test_import_file_replaces_the_previous_file(self) -> None:
		"""Importar con un nombre que ya existe sustituye el contenido."""
		source = self._root / "origen.ifc";
		source.write_bytes(b"nuevo");
		self._storage_directory.mkdir();
		(self._storage_directory / "copia.ifc").write_bytes(b"antiguo");

		self._storage.import_file("copia.ifc", source);

		self.assertEqual(b"nuevo", (self._storage_directory / "copia.ifc").read_bytes());

	def test_import_file_with_missing_source_raises_and_keeps_the_previous_file(self) -> None:
		"""Si el origen no existe, lanza `FileStorageError`, conserva el anterior y no deja `.tmp`."""
		self._storage_directory.mkdir();
		(self._storage_directory / "copia.ifc").write_bytes(b"antiguo");

		with self.assertRaises(FileStorageError) as context:
			self._storage.import_file("copia.ifc", self._root / "no_existe.ifc");

		self.assertIn("copia.ifc", str(context.exception));
		self.assertEqual(b"antiguo", (self._storage_directory / "copia.ifc").read_bytes());
		self.assertEqual(["copia.ifc"], self._list_directory());

	# endregion TESTS: IMPORT FILE

	# region TESTS: GET PATH

	async def test_get_path_returns_the_path_of_a_saved_file(self) -> None:
		"""`get_path` devuelve la ruta del fichero guardado."""
		await self._storage.save("model.ifc", FakeAsyncByteStream([b"abc"]), self._LIMIT);

		path = self._storage.get_path("model.ifc");

		self.assertEqual(self._storage_directory / "model.ifc", path);
		self.assertEqual(b"abc", path.read_bytes());

	def test_get_path_of_missing_file_raises_content_not_found(self) -> None:
		"""`get_path` de un fichero que no existe lanza `BIMModelContentNotFoundError`."""
		with self.assertRaises(BIMModelContentNotFoundError):
			self._storage.get_path("no_existe.ifc");

	def test_get_path_of_a_directory_raises_content_not_found(self) -> None:
		"""Una carpeta con ese nombre no cuenta como fichero guardado."""
		(self._storage_directory / "carpeta").mkdir(parents=True);

		with self.assertRaises(BIMModelContentNotFoundError):
			self._storage.get_path("carpeta");

	# endregion TESTS: GET PATH

	# region TESTS: GET SIZE

	async def test_get_size_returns_the_number_of_bytes(self) -> None:
		"""`get_size` devuelve el tamaño en bytes."""
		await self._storage.save("model.ifc", FakeAsyncByteStream([b"abc", b"de"]), self._LIMIT);

		self.assertEqual(5, self._storage.get_size("model.ifc"));

	def test_get_size_of_missing_file_is_zero(self) -> None:
		"""`get_size` de un fichero que no existe es 0, no un error."""
		self.assertEqual(0, self._storage.get_size("no_existe.ifc"));

	# endregion TESTS: GET SIZE

	# region TESTS: DELETE

	async def test_delete_removes_the_file(self) -> None:
		"""`delete` borra el fichero guardado."""
		await self._storage.save("model.ifc", FakeAsyncByteStream([b"abc"]), self._LIMIT);

		self._storage.delete("model.ifc");

		self.assertEqual([], self._list_directory());
		with self.assertRaises(BIMModelContentNotFoundError):
			self._storage.get_path("model.ifc");

	def test_delete_of_missing_file_does_nothing(self) -> None:
		"""Borrar un fichero que no existe no falla."""
		self._storage.delete("no_existe.ifc");

	async def test_delete_twice_is_idempotent(self) -> None:
		"""Borrar dos veces el mismo fichero no falla."""
		await self._storage.save("model.ifc", FakeAsyncByteStream([b"abc"]), self._LIMIT);

		self._storage.delete("model.ifc");
		self._storage.delete("model.ifc");

		self.assertEqual([], self._list_directory());

	async def test_delete_only_removes_the_named_file(self) -> None:
		"""`delete` no toca los demás ficheros."""
		await self._storage.save("a.ifc", FakeAsyncByteStream([b"a"]), self._LIMIT);
		await self._storage.save("b.ifc", FakeAsyncByteStream([b"b"]), self._LIMIT);

		self._storage.delete("a.ifc");

		self.assertEqual(["b.ifc"], self._list_directory());

	def test_delete_of_a_non_empty_directory_name_raises_file_storage_error(self) -> None:
		"""Si el nombre corresponde a una carpeta, no se puede borrar como fichero: `FileStorageError`."""
		(self._storage_directory / "carpeta").mkdir(parents=True);

		with self.assertRaises(FileStorageError):
			self._storage.delete("carpeta");

	# endregion TESTS: DELETE

	# region PRIVATE METHODS

	def _list_directory(self) -> list[str]:
		"""Lista los nombres de lo que hay en la carpeta de almacenamiento.

		Returns:
			Los nombres, ordenados.
		"""
		names: list[str] = [];
		if self._storage_directory.is_dir():
			for entry in self._storage_directory.iterdir():
				names.append(entry.name);
		else:
			pass;  # La carpeta no existe: no hay nada que listar.
		return sorted(names);

	# endregion PRIVATE METHODS

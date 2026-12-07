import tempfile;
import unittest;
from pathlib import Path;

from app.application.exceptions import BIMModelContentNotFoundError, BIMModelContentTooLargeError, FileStorageError;
from tests.fakes import FakeAsyncByteStream, FakeBIMModelFileStorage;


class TestFakeBIMModelFileStorage(unittest.IsolatedAsyncioTestCase):
	"""Pruebas de humo: el doble de almacenamiento cumple el contrato del almacenamiento de ficheros."""

	def setUp(self) -> None:
		"""Crea un almacenamiento vacío."""
		self.storage = FakeBIMModelFileStorage();

	async def test_save_over_the_limit_raises_and_keeps_previous_file(self) -> None:
		"""Si el contenido supera el límite, save lanza BIMModelContentTooLargeError y conserva el fichero anterior."""
		await self.storage.save("a.ifc", FakeAsyncByteStream([b"viejo"]), 10);
		with self.assertRaises(BIMModelContentTooLargeError):
			await self.storage.save("a.ifc", FakeAsyncByteStream([b"123456", b"789012"]), 10);
		self.assertEqual(b"viejo", self.storage.get_content("a.ifc"));
		self.assertEqual(10, self.storage.last_max_size_bytes);

	async def test_save_stores_all_chunks(self) -> None:
		"""save guarda el contenido completo y get_size/get_path lo reflejan."""
		await self.storage.save("a.ifc", FakeAsyncByteStream([b"abc", b"de"]), 1000);
		self.assertEqual(b"abcde", self.storage.get_content("a.ifc"));
		self.assertEqual(5, self.storage.get_size("a.ifc"));
		self.assertEqual("a.ifc", self.storage.get_path("a.ifc").name);

	async def test_save_failure_keeps_previous_file(self) -> None:
		"""Si la lectura falla a mitad, save lanza FileStorageError y conserva el fichero anterior."""
		await self.storage.save("a.ifc", FakeAsyncByteStream([b"viejo"]), 1000);
		with self.assertRaises(FileStorageError):
			await self.storage.save("a.ifc", FakeAsyncByteStream([b"nuevo", b"x"], fail_after_chunks=1), 1000);
		self.assertEqual(b"viejo", self.storage.get_content("a.ifc"));

	async def test_save_replaces_existing_file(self) -> None:
		"""Guardar con un nombre existente lo sustituye."""
		await self.storage.save("a.ifc", FakeAsyncByteStream([b"viejo"]), 1000);
		await self.storage.save("a.ifc", FakeAsyncByteStream([b"nuevo"]), 1000);
		self.assertEqual(b"nuevo", self.storage.get_content("a.ifc"));

	def test_import_file_copies_content(self) -> None:
		"""import_file copia el contenido de un fichero del disco."""
		with tempfile.TemporaryDirectory() as directory:
			source = Path(directory) / "origen.ifc";
			source.write_bytes(b"contenido");
			self.storage.import_file("a.ifc", source);
		self.assertEqual(b"contenido", self.storage.get_content("a.ifc"));

	def test_import_missing_source_raises(self) -> None:
		"""import_file de un origen inexistente lanza FileStorageError."""
		with tempfile.TemporaryDirectory() as directory:
			with self.assertRaises(FileStorageError):
				self.storage.import_file("a.ifc", Path(directory) / "no_existe.ifc");

	def test_get_path_missing_raises(self) -> None:
		"""get_path de un fichero inexistente lanza BIMModelContentNotFoundError."""
		with self.assertRaises(BIMModelContentNotFoundError):
			self.storage.get_path("a.ifc");

	def test_get_size_missing_is_zero(self) -> None:
		"""get_size de un fichero inexistente devuelve 0."""
		self.assertEqual(0, self.storage.get_size("a.ifc"));

	async def test_delete_removes_and_is_idempotent(self) -> None:
		"""delete borra el fichero y no falla si no existía."""
		await self.storage.save("a.ifc", FakeAsyncByteStream([b"abc"]), 1000);
		self.storage.delete("a.ifc");
		self.storage.delete("a.ifc");
		self.assertEqual([], self.storage.get_file_names());

	def test_error_to_raise_is_raised(self) -> None:
		"""Con error_to_raise configurado, las operaciones lanzan esa excepción."""
		self.storage.error_to_raise = FileStorageError("fallo simulado");
		with self.assertRaises(FileStorageError):
			self.storage.delete("a.ifc");

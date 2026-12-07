from collections.abc import AsyncIterator;
from pathlib import Path;
from typing import ClassVar;

from app.application.exceptions import BIMModelContentNotFoundError, BIMModelContentTooLargeError, FileStorageError;
from app.application.ports.outbound import BIMModelFileStorageBase;


class FakeBIMModelFileStorage(BIMModelFileStorageBase):
	"""Almacenamiento de ficheros IFC en memoria que cumple el contrato del real, sin tocar el disco.

	`import_file` sí lee el fichero origen (que debe existir, normalmente en una carpeta temporal).
	"""

	# region PRIVATE CONSTANTS

	_FAKE_DIRECTORY: ClassVar[str] = "fake_storage";
	"""Carpeta ficticia que forma parte de las rutas devueltas por `get_path` (no existe en disco)."""

	# endregion PRIVATE CONSTANTS

	# region CONSTRUCTOR

	def __init__(self) -> None:
		"""Crea el almacenamiento, vacío."""
		self.error_to_raise: FileStorageError | None = None;
		"""Si no es None, todas las operaciones lanzan esta excepción (para probar fallos de almacenamiento)."""

		self.last_max_size_bytes: int | None = None;
		"""Límite de tamaño, en bytes, que recibió la última llamada a `save` (None si todavía no se ha guardado nada)."""

		self._files: dict[str, bytes] = {};
		"""Contenido de los ficheros guardados, por nombre."""

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	async def save(self, stored_file_name: str, content: AsyncIterator[bytes], max_size_bytes: int) -> None:
		"""Guarda un fichero recibido por trozos. Si el contenido falla a mitad o supera el límite, se conserva el anterior.

		Raises:
			BIMModelContentTooLargeError: Si el contenido supera `max_size_bytes`.
			FileStorageError: Si está configurada en `error_to_raise` o falla la lectura del contenido.
		"""
		self._raise_if_configured();
		self.last_max_size_bytes = max_size_bytes;
		received = bytearray();
		try:
			async for chunk in content:
				received.extend(chunk);
				if len(received) > max_size_bytes:
					raise BIMModelContentTooLargeError(f"El fichero supera el tamaño máximo permitido de {max_size_bytes} bytes");
		except OSError as error:
			raise FileStorageError(f"No se pudo guardar el fichero '{stored_file_name}': {error}") from error;
		self._files[stored_file_name] = bytes(received);

	def import_file(self, stored_file_name: str, source: Path) -> None:
		"""Guarda una copia de un fichero del disco.

		Raises:
			FileStorageError: Si está configurada en `error_to_raise` o no se puede leer el origen.
		"""
		self._raise_if_configured();
		try:
			self._files[stored_file_name] = source.read_bytes();
		except OSError as error:
			raise FileStorageError(f"No se pudo copiar el fichero '{source}': {error}") from error;

	def get_path(self, stored_file_name: str) -> Path:
		"""Devuelve una ruta ficticia del fichero guardado.

		Raises:
			BIMModelContentNotFoundError: Si no hay ningún fichero guardado con ese nombre.
		"""
		self._raise_if_configured();
		if stored_file_name not in self._files:
			raise BIMModelContentNotFoundError(f"No hay ningún fichero guardado con el nombre '{stored_file_name}'");
		return Path(self._FAKE_DIRECTORY) / stored_file_name;

	def get_size(self, stored_file_name: str) -> int:
		"""Devuelve el tamaño en bytes de un fichero guardado, o 0 si no existe."""
		self._raise_if_configured();
		size = 0;
		if stored_file_name in self._files:
			size = len(self._files[stored_file_name]);
		else:
			# No hay fichero con ese nombre: el tamaño es 0.
			pass;
		return size;

	def delete(self, stored_file_name: str) -> None:
		"""Borra un fichero guardado. Si no existía, no hace nada."""
		self._raise_if_configured();
		if stored_file_name in self._files:
			del self._files[stored_file_name];
		else:
			# No existía: no hay nada que borrar.
			pass;

	def get_content(self, stored_file_name: str) -> bytes | None:
		"""Devuelve el contenido guardado, para comprobarlo en las pruebas.

		Args:
			stored_file_name: Nombre con el que se guardó el fichero.

		Returns:
			El contenido, o None si no hay ningún fichero con ese nombre.
		"""
		return self._files.get(stored_file_name);

	def get_file_names(self) -> list[str]:
		"""Devuelve los nombres de los ficheros guardados, ordenados, para comprobarlos en las pruebas."""
		return sorted(self._files.keys());

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _raise_if_configured(self) -> None:
		"""Lanza `error_to_raise` si está configurada.

		Raises:
			FileStorageError: La configurada en `error_to_raise`.
		"""
		if self.error_to_raise is not None:
			raise self.error_to_raise;

	# endregion PRIVATE METHODS

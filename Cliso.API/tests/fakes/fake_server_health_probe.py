from collections.abc import Callable;

from app.application.exceptions import FileStorageError, PersistenceError;
from app.application.ports.outbound import ServerHealthProbeBase;


class FakeServerHealthProbe(ServerHealthProbeBase):
	"""Medidor de salud con valores que fija la prueba, sin tocar la base de datos ni el disco."""

	# region CONSTRUCTOR

	def __init__(self) -> None:
		"""Crea el medidor con una base de datos rápida y mucho espacio libre."""
		self.database_milliseconds: int = 10;
		"""Milisegundos que dice haber tardado la base de datos."""

		self.free_disk_megabytes: int = 100000;
		"""Megabytes que dice tener libres el disco."""

		self.database_error: PersistenceError | None = None;
		"""Si no es None, la medición de la base de datos lanza esta excepción."""

		self.disk_error: FileStorageError | None = None;
		"""Si no es None, la lectura del disco lanza esta excepción."""

		self.on_database_measure: Callable[[], None] | None = None;
		"""Si no es None, se ejecuta en mitad de la medición de la base de datos (para probar peticiones simultáneas)."""

		self.database_calls: int = 0;
		"""Veces que se ha medido la base de datos."""

		self.disk_calls: int = 0;
		"""Veces que se ha leído el disco."""

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def measure_database_milliseconds(self) -> int:
		"""Devuelve los milisegundos fijados, o lanza el error fijado.

		Returns:
			Los milisegundos fijados en `database_milliseconds`.

		Raises:
			PersistenceError: Si `database_error` tiene valor.
		"""
		self.database_calls += 1;
		if self.on_database_measure is not None:
			self.on_database_measure();
		else:
			# Nadie quiere intervenir en mitad de la medición
			pass;
		if self.database_error is not None:
			raise self.database_error;
		return self.database_milliseconds;

	def get_free_disk_megabytes(self) -> int:
		"""Devuelve los megabytes fijados, o lanza el error fijado.

		Returns:
			Los megabytes fijados en `free_disk_megabytes`.

		Raises:
			FileStorageError: Si `disk_error` tiene valor.
		"""
		self.disk_calls += 1;
		if self.disk_error is not None:
			raise self.disk_error;
		return self.free_disk_megabytes;

	# endregion PUBLIC METHODS

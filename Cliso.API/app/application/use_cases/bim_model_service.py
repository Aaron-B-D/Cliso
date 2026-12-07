from collections.abc import AsyncIterator;
from pathlib import Path;
from typing import ClassVar;

from app.application.exceptions import (
	ApplicationParameterError,
	BIMModelContentNotFoundError,
	BIMModelValidationError,
);
from app.application.ports.inbound import ApplicationParameterServiceBase, BIMModelServiceBase, PermissionServiceBase;
from app.application.ports.outbound import BIMModelFileStorageBase, BIMModelRepositoryBase;
from app.domain.models import ApplicationParameterType, BIMModel, Permission, Session;
from app.domain.wrappers import BIMModelWrapper;
from app.logger import Logger;


class BIMModelService(BIMModelServiceBase):
	"""Caso de uso de los modelos BIM: gestionar sus datos básicos y su fichero IFC.

	Todas las operaciones se hacen en nombre del usuario de una sesión, y según su rol: consultar los modelos y descargar
	sus ficheros exige `BIM_MODELS_READ`; crearlos, modificarlos y subir sus ficheros, `BIM_MODELS_EDIT`; borrarlos,
	`BIM_MODELS_DELETE`.
	"""

	# region PRIVATE CONSTANTS

	_NAME_MAX_LENGTH: ClassVar[int] = 200;
	"""Longitud máxima del nombre de un modelo (la de la columna `name`)."""

	_FILE_NAME_MAX_LENGTH: ClassVar[int] = 255;
	"""Longitud máxima del nombre de un fichero (la de la columna `file_name`)."""

	_FILE_EXTENSION: ClassVar[str] = ".ifc";
	"""Extensión que deben tener los ficheros de los modelos."""

	_BYTES_PER_MEGABYTE: ClassVar[int] = 1024 * 1024;
	"""Bytes que tiene un megabyte (1 MB = 1024 * 1024 bytes), para pasar el límite de subida de megabytes a bytes."""

	# endregion PRIVATE CONSTANTS

	# region CONSTRUCTOR

	def __init__(
		self,
		repository: BIMModelRepositoryBase,
		file_storage: BIMModelFileStorageBase,
		permission_service: PermissionServiceBase,
		application_parameter_service: ApplicationParameterServiceBase,
	) -> None:
		"""Crea el servicio.

		Args:
			repository: Acceso a los datos de los modelos guardados.
			file_storage: Almacenamiento de los ficheros IFC.
			permission_service: Servicio de permisos, para comprobar lo que puede hacer el usuario de la sesión.
			application_parameter_service: Servicio de parámetros de la aplicación, del que se lee en cada subida el
				tamaño máximo permitido del fichero.
		"""
		self._repository = repository;
		"""Acceso a los datos de los modelos guardados."""

		self._file_storage = file_storage;
		"""Almacenamiento de los ficheros IFC."""

		self._permission_service = permission_service;
		"""Servicio de permisos, para comprobar lo que puede hacer el usuario de la sesión."""

		self._application_parameter_service = application_parameter_service;
		"""Servicio de parámetros de la aplicación, del que se lee en cada subida el tamaño máximo permitido del fichero."""

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def get_bim_models(self, session: Session) -> list[BIMModelWrapper]:
		"""Recupera todos los modelos BIM activos, con el tamaño de su fichero.

		Args:
			session: Sesión del usuario que los pide.

		Returns:
			Los modelos activos (la lista queda vacía si no hay ninguno).

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite consultar modelos.
			FileStorageError: Si no se puede consultar el tamaño de algún fichero.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		self._permission_service.check(session, Permission.BIM_MODELS_READ);
		return [self._wrap(model) for model in self._repository.get_all()];

	def get_bim_model(self, session: Session, model_id: int) -> BIMModelWrapper:
		"""Recupera el modelo BIM activo con ese identificador, con el tamaño de su fichero.

		Args:
			session: Sesión del usuario que lo pide.
			model_id: Identificador del modelo.

		Returns:
			El modelo encontrado.

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite consultar modelos.
			BIMModelNotFoundError: Si no hay ningún modelo activo con ese identificador.
			FileStorageError: Si no se puede consultar el tamaño del fichero.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		self._permission_service.check(session, Permission.BIM_MODELS_READ);
		return self._wrap(self._repository.get_by_id(model_id));

	def add_bim_model(self, session: Session, model: BIMModel) -> BIMModelWrapper:
		"""Añade un modelo BIM con sus datos básicos. El fichero se sube después, con `set_content`.

		Args:
			session: Sesión del usuario que lo crea.
			model: Modelo a añadir (sin `id`).

		Returns:
			El modelo guardado, con el `id` que le ha asignado el sistema y sin fichero (tamaño 0).

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite crear modelos.
			BIMModelValidationError: Si el nombre está vacío o es demasiado largo.
			FileStorageError: Si no se puede consultar el tamaño del fichero.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		self._permission_service.check(session, Permission.BIM_MODELS_EDIT);
		model.name = self._validate_name(model.name);
		saved = self._repository.add(model);
		Logger.info(f"Modelo BIM '{saved.name}' (id {saved.id}) creado por '{session.nick}'.");
		return self._wrap(saved);

	def update_bim_model(self, session: Session, model_id: int, model: BIMModel) -> BIMModelWrapper:
		"""Modifica los datos básicos (nombre, descripción y observaciones) de un modelo BIM. No toca su fichero.

		Args:
			session: Sesión del usuario que lo modifica.
			model_id: Identificador del modelo a modificar.
			model: Modelo con los datos nuevos. Solo se usan su nombre, su descripción y sus observaciones.

		Returns:
			El modelo ya modificado, con el tamaño de su fichero.

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite modificar modelos.
			BIMModelValidationError: Si el nombre está vacío o es demasiado largo.
			BIMModelNotFoundError: Si no hay ningún modelo activo con ese identificador.
			FileStorageError: Si no se puede consultar el tamaño del fichero.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		self._permission_service.check(session, Permission.BIM_MODELS_EDIT);
		name = self._validate_name(model.name);
		stored = self._repository.get_by_id(model_id);
		stored.name = name;
		stored.description = model.description;
		stored.observations = model.observations;
		self._repository.update(stored);
		Logger.info(f"Modelo BIM '{stored.name}' (id {model_id}) modificado por '{session.nick}'.");
		return self._wrap(stored);

	async def set_content(
		self, session: Session, model_id: int, file_name: str, content: AsyncIterator[bytes]
	) -> BIMModelWrapper:
		"""Guarda el fichero IFC de un modelo BIM, recibido por trozos. Si el modelo ya tenía fichero, lo sustituye.

		Args:
			session: Sesión del usuario que sube el fichero.
			model_id: Identificador del modelo.
			file_name: Nombre original del fichero (debe acabar en `.ifc`).
			content: Contenido del fichero, por trozos.

		Returns:
			El modelo, con el nombre y el tamaño del fichero ya actualizados.

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite modificar modelos.
			BIMModelValidationError: Si el nombre del fichero no es válido.
			BIMModelNotFoundError: Si no hay ningún modelo activo con ese identificador.
			BIMModelContentTooLargeError: Si el fichero supera el tamaño máximo permitido, que es el valor vigente del
				parámetro `BIM_MODEL_MAX_FILE_SIZE_MEGABYTES` (se lee en cada subida).
			ApplicationParameterError: Si el parámetro del tamaño máximo no existe o su valor guardado no es un entero.
			FileStorageError: Si no se puede guardar el fichero.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		# 1. Comprobamos el permiso, el nombre y que el modelo existe antes de recibir ni un byte.
		self._permission_service.check(session, Permission.BIM_MODELS_EDIT);
		clean_file_name = self._validate_file_name(file_name);
		stored = self._repository.get_by_id(model_id);
		max_size_bytes = self._get_max_file_size_bytes();

		# 2. Guardamos el fichero y, solo si ha ido bien, anotamos su nombre en el modelo.
		await self._file_storage.save(stored.stored_file_name, content, max_size_bytes);
		stored.file_name = clean_file_name;
		self._repository.update(stored);
		Logger.info(f"Fichero '{clean_file_name}' subido al modelo BIM '{stored.name}' (id {model_id}) por '{session.nick}'.");
		return self._wrap(stored);

	def get_content_path(self, session: Session, model_id: int) -> Path:
		"""Devuelve la ruta del fichero IFC de un modelo BIM, para enviarlo por trozos.

		Args:
			session: Sesión del usuario que descarga el fichero.
			model_id: Identificador del modelo.

		Returns:
			La ruta del fichero guardado.

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite consultar modelos.
			BIMModelNotFoundError: Si no hay ningún modelo activo con ese identificador.
			BIMModelContentNotFoundError: Si el modelo todavía no tiene fichero.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		self._permission_service.check(session, Permission.BIM_MODELS_READ);
		stored = self._repository.get_by_id(model_id);
		if stored.file_name == "":
			raise BIMModelContentNotFoundError(f"El modelo BIM {model_id} todavía no tiene fichero");
		return self._file_storage.get_path(stored.stored_file_name);

	def delete_bim_model(self, session: Session, model_id: int, force: bool) -> None:
		"""Elimina un modelo BIM.

		Args:
			session: Sesión del usuario que lo elimina.
			model_id: Identificador del modelo.
			force: Si es False, el borrado es lógico (el modelo queda inactivo y se conservan sus datos, sus
				visualizaciones y su fichero). Si es True, se borran de verdad el modelo, sus visualizaciones y su fichero.

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite borrar modelos.
			BIMModelNotFoundError: Si no existe el modelo (con `force` False, tiene que estar activo).
			FileStorageError: Si con `force` no se puede borrar el fichero.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		self._permission_service.check(session, Permission.BIM_MODELS_DELETE);
		if force:
			# Con force, primero la base de datos y luego el fichero: si falla el fichero queda uno huérfano en disco,
			# pero nunca un modelo apuntando a un fichero que ya no existe. El nombre del fichero se lee antes de borrar.
			stored = self._repository.get_by_id(model_id, include_inactive=True);
			self._repository.delete(model_id);
			self._file_storage.delete(stored.stored_file_name);
			Logger.info(f"Modelo BIM '{stored.name}' (id {model_id}) borrado definitivamente por '{session.nick}'.");
		else:
			# Se lee antes de desactivar para poder anotar el nombre en el log (falla igual si no existe o ya está inactivo).
			stored = self._repository.get_by_id(model_id);
			self._repository.deactivate(model_id);
			Logger.info(f"Modelo BIM '{stored.name}' (id {model_id}) desactivado por '{session.nick}'.");

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _get_max_file_size_bytes(self) -> int:
		"""Lee el valor vigente del parámetro del tamaño máximo del fichero y lo pasa de megabytes a bytes.

		Returns:
			El tamaño máximo permitido, en bytes (1 MB = 1024 * 1024 bytes).

		Raises:
			ApplicationParameterError: Si el parámetro no existe o su valor guardado no es un entero (la base de datos se
				puede haber editado a mano).
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		value = self._application_parameter_service.get_parameter(
			ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES
		).value;
		try:
			megabytes = int(value);
		except ValueError as error:
			raise ApplicationParameterError(
				f"El parámetro {ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES} no es un número entero: '{value}'"
			) from error;
		return megabytes * self._BYTES_PER_MEGABYTE;

	def _wrap(self, model: BIMModel) -> BIMModelWrapper:
		"""Envuelve un modelo con el tamaño de su fichero.

		Args:
			model: Modelo guardado.

		Returns:
			El modelo junto con el tamaño de su fichero (0 si todavía no tiene).

		Raises:
			FileStorageError: Si no se puede consultar el tamaño del fichero.
		"""
		file_size = 0;
		if model.file_name != "":
			file_size = self._file_storage.get_size(model.stored_file_name);
		return BIMModelWrapper(
			id=model.id,
			name=model.name,
			description=model.description,
			observations=model.observations,
			file_name=model.file_name,
			stored_file_name=model.stored_file_name,
			active=model.active,
			creation_date=model.creation_date,
			update_date=model.update_date,
			file_size=file_size,
		);

	def _validate_name(self, name: str) -> str:
		"""Comprueba el nombre de un modelo.

		Args:
			name: Nombre recibido.

		Returns:
			El nombre sin espacios al principio ni al final.

		Raises:
			BIMModelValidationError: Si el nombre está vacío o supera la longitud máxima.
		"""
		clean_name = name.strip();
		if clean_name == "":
			raise BIMModelValidationError("El nombre del modelo BIM no puede estar vacío");
		if len(clean_name) > self._NAME_MAX_LENGTH:
			raise BIMModelValidationError(f"El nombre del modelo BIM no puede superar los {self._NAME_MAX_LENGTH} caracteres");
		return clean_name;

	def _validate_file_name(self, file_name: str) -> str:
		"""Comprueba el nombre de un fichero IFC.

		Args:
			file_name: Nombre recibido.

		Returns:
			El nombre sin espacios al principio ni al final.

		Raises:
			BIMModelValidationError: Si el nombre está vacío, es demasiado largo, lleva una ruta o no acaba en `.ifc`.
		"""
		clean_file_name = file_name.strip();
		if clean_file_name == "" or len(clean_file_name) > self._FILE_NAME_MAX_LENGTH:
			raise BIMModelValidationError(
				f"El nombre del fichero debe tener entre 1 y {self._FILE_NAME_MAX_LENGTH} caracteres"
			);
		if "/" in clean_file_name or "\\" in clean_file_name:
			raise BIMModelValidationError("El nombre del fichero no puede incluir una ruta");
		if not clean_file_name.lower().endswith(self._FILE_EXTENSION):
			raise BIMModelValidationError(f"El fichero debe tener la extensión {self._FILE_EXTENSION}");
		return clean_file_name;

	# endregion PRIVATE METHODS

from copy import deepcopy;
from datetime import datetime;

from app.application.exceptions import BIMModelNotFoundError;
from app.application.ports.outbound import BIMModelRepositoryBase;
from app.domain.models import BIMModel;


class FakeBIMModelRepository(BIMModelRepositoryBase):
	"""Repositorio de modelos BIM en memoria que cumple el contrato del real, sin base de datos.

	Devuelve siempre copias de lo guardado. El borrado real no arrastra visualizaciones: este doble no conoce otros
	repositorios.
	"""

	# region CONSTRUCTOR

	def __init__(self, models: list[BIMModel] | None = None) -> None:
		"""Crea el repositorio, vacío o con unos modelos ya guardados.

		Args:
			models: Modelos iniciales. Los que no llevan `id` reciben el siguiente libre; los que lo llevan lo conservan.
		"""
		self.error_to_raise: Exception | None = None;
		"""Si no es None, todas las operaciones lanzan esta excepción (para probar fallos de persistencia)."""

		self._models: dict[int, BIMModel] = {};
		"""Modelos guardados, por identificador."""

		self._next_id: int = 1;
		"""Siguiente identificador que se asigna."""

		if models is not None:
			for model in models:
				self._store(model);
		else:
			# Sin modelos iniciales: el repositorio empieza vacío.
			pass;

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def get_all(self) -> list[BIMModel]:
		"""Recupera todos los modelos BIM activos, ordenados por nombre.

		Raises:
			Exception: La de `error_to_raise`, si está configurada.
		"""
		self._raise_if_configured();
		active_models = [deepcopy(model) for model in self._models.values() if model.active];
		active_models.sort(key=lambda model: model.name);
		return active_models;

	def get_by_id(self, model_id: int, include_inactive: bool = False) -> BIMModel:
		"""Recupera el modelo BIM con ese identificador.

		Raises:
			BIMModelNotFoundError: Si no existe el modelo (activo, salvo que `include_inactive` sea True).
		"""
		self._raise_if_configured();
		model = self._models.get(model_id);
		if model is None or (not model.active and not include_inactive):
			raise BIMModelNotFoundError(f"No existe ningún modelo BIM con el identificador {model_id}");
		return deepcopy(model);

	def add(self, model: BIMModel) -> BIMModel:
		"""Guarda un modelo BIM nuevo y le asigna el `id`, igual que la base de datos."""
		self._raise_if_configured();
		model.id = None;
		self._store(model);
		return model;

	def update(self, model: BIMModel) -> None:
		"""Guarda los cambios de nombre, descripción, observaciones y nombre de fichero de un modelo activo, y anota la fecha de modificación.

		Raises:
			BIMModelNotFoundError: Si no hay ningún modelo activo con ese `id`.
		"""
		self._raise_if_configured();
		stored_model = self._get_active(model.id);
		if stored_model is None:
			raise BIMModelNotFoundError(f"No existe ningún modelo BIM activo con el identificador {model.id}");
		update_date = datetime.now();
		stored_model.name = model.name;
		stored_model.description = model.description;
		stored_model.observations = model.observations;
		stored_model.file_name = model.file_name;
		stored_model.update_date = update_date;
		model.update_date = update_date;

	def deactivate(self, model_id: int) -> None:
		"""Borra lógicamente un modelo BIM.

		Raises:
			BIMModelNotFoundError: Si no hay ningún modelo activo con ese identificador.
		"""
		self._raise_if_configured();
		stored_model = self._get_active(model_id);
		if stored_model is None:
			raise BIMModelNotFoundError(f"No existe ningún modelo BIM activo con el identificador {model_id}");
		stored_model.active = False;

	def delete(self, model_id: int) -> None:
		"""Borra de verdad un modelo BIM, activo o no.

		Raises:
			BIMModelNotFoundError: Si no existe el modelo.
		"""
		self._raise_if_configured();
		if model_id not in self._models:
			raise BIMModelNotFoundError(f"No existe ningún modelo BIM con el identificador {model_id}");
		del self._models[model_id];

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _raise_if_configured(self) -> None:
		"""Lanza `error_to_raise` si está configurada.

		Raises:
			Exception: La configurada en `error_to_raise`.
		"""
		if self.error_to_raise is not None:
			raise self.error_to_raise;

	def _store(self, model: BIMModel) -> None:
		"""Guarda una copia del modelo, asignándole el siguiente `id` si no lo tiene.

		Args:
			model: Modelo a guardar. Si no tenía `id`, se le anota el asignado.
		"""
		if model.id is None:
			model.id = self._next_id;
		else:
			# El modelo ya trae su identificador: se respeta.
			pass;
		if model.id >= self._next_id:
			self._next_id = model.id + 1;
		else:
			# El identificador es menor que el siguiente libre: no hay que moverlo.
			pass;
		self._models[model.id] = deepcopy(model);

	def _get_active(self, model_id: int | None) -> BIMModel | None:
		"""Busca un modelo activo en lo guardado (no una copia).

		Args:
			model_id: Identificador del modelo.

		Returns:
			El modelo guardado, o None si no existe o está inactivo.
		"""
		found_model: BIMModel | None = None;
		if model_id is not None:
			candidate = self._models.get(model_id);
			if candidate is not None and candidate.active:
				found_model = candidate;
			else:
				# No existe o está borrado lógicamente: no se encuentra.
				pass;
		else:
			# Sin identificador no se puede buscar.
			pass;
		return found_model;

	# endregion PRIVATE METHODS

from copy import deepcopy;
from datetime import datetime;

from app.application.exceptions import VisualizationNotFoundError;
from app.application.ports.outbound import VisualizationRepositoryBase;
from app.domain.models import Visualization, VisualizationPiece;


class FakeVisualizationRepository(VisualizationRepositoryBase):
	"""Repositorio de visualizaciones en memoria que cumple el contrato del real, sin base de datos.

	Devuelve siempre copias de lo guardado. Las piezas se guardan con la visualización y reciben su propio `id`.
	"""

	# region CONSTRUCTOR

	def __init__(self, visualizations: list[Visualization] | None = None) -> None:
		"""Crea el repositorio, vacío o con unas visualizaciones ya guardadas.

		Args:
			visualizations: Visualizaciones iniciales. Las que no llevan `id` reciben el siguiente libre; las que lo
				llevan lo conservan. Las piezas sin `id` también reciben uno.
		"""
		self.error_to_raise: Exception | None = None;
		"""Si no es None, todas las operaciones lanzan esta excepción (para probar fallos de persistencia)."""

		self._visualizations: dict[int, Visualization] = {};
		"""Visualizaciones guardadas, por identificador."""

		self._next_id: int = 1;
		"""Siguiente identificador de visualización que se asigna."""

		self._next_piece_id: int = 1;
		"""Siguiente identificador de pieza que se asigna."""

		if visualizations is not None:
			for visualization in visualizations:
				self._store(visualization);
		else:
			# Sin visualizaciones iniciales: el repositorio empieza vacío.
			pass;

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def get_all(self, bim_model_id: int | None, visible_to_user_id: int | None, depth: int) -> list[Visualization]:
		"""Recupera las visualizaciones activas, filtradas por modelo y por visibilidad, ordenadas por nombre.

		Raises:
			Exception: La de `error_to_raise`, si está configurada.
		"""
		self._raise_if_configured();
		result: list[Visualization] = [];
		for visualization in self._visualizations.values():
			is_model_ok = bim_model_id is None or visualization.bim_model_id == bim_model_id;
			is_visible = (
				visible_to_user_id is None or visualization.is_public or visualization.user_id == visible_to_user_id
			);
			if visualization.active and is_model_ok and is_visible:
				result.append(self._copy_with_depth(visualization, depth));
			else:
				# No es activa, no es del modelo pedido o el usuario no puede verla.
				pass;
		result.sort(key=lambda item: item.name);
		return result;

	def get_by_id(self, visualization_id: int, depth: int, include_inactive: bool = False) -> Visualization:
		"""Recupera la visualización con ese identificador.

		Raises:
			VisualizationNotFoundError: Si no existe (activa, salvo que `include_inactive` sea True).
		"""
		self._raise_if_configured();
		visualization = self._visualizations.get(visualization_id);
		if visualization is None or (not visualization.active and not include_inactive):
			raise VisualizationNotFoundError(f"No existe ninguna visualización con el identificador {visualization_id}");
		return self._copy_with_depth(visualization, depth);

	def add(self, visualization: Visualization) -> Visualization:
		"""Guarda una visualización nueva y le asigna el `id`, igual que a cada una de sus piezas."""
		self._raise_if_configured();
		visualization.id = None;
		if visualization.pieces is not None:
			for piece in visualization.pieces:
				piece.id = None;
		else:
			# Sin piezas que numerar.
			pass;
		self._store(visualization);
		return visualization;

	def update(self, visualization: Visualization) -> None:
		"""Guarda los cambios de nombre, descripción, observaciones y visibilidad de una visualización activa.

		Si `pieces` no es None, sustituye todas las piezas guardadas (con `id` nuevos); si es None, no las toca.

		Raises:
			VisualizationNotFoundError: Si no hay ninguna visualización activa con ese `id`.
		"""
		self._raise_if_configured();
		stored_visualization: Visualization | None = None;
		if visualization.id is not None:
			candidate = self._visualizations.get(visualization.id);
			if candidate is not None and candidate.active:
				stored_visualization = candidate;
			else:
				# No existe o está borrada lógicamente: no se puede modificar.
				pass;
		else:
			# Sin identificador no se puede buscar.
			pass;
		if stored_visualization is None:
			raise VisualizationNotFoundError(
				f"No existe ninguna visualización activa con el identificador {visualization.id}"
			);
		update_date = datetime.now();
		stored_visualization.name = visualization.name;
		stored_visualization.description = visualization.description;
		stored_visualization.observations = visualization.observations;
		stored_visualization.is_public = visualization.is_public;
		stored_visualization.update_date = update_date;
		visualization.update_date = update_date;
		if visualization.pieces is not None:
			self._assign_piece_ids(visualization.pieces);
			stored_visualization.pieces = deepcopy(visualization.pieces);
		else:
			# `pieces` a None: las piezas guardadas no se tocan.
			pass;

	def deactivate(self, visualization_id: int) -> None:
		"""Borra lógicamente una visualización.

		Raises:
			VisualizationNotFoundError: Si no hay ninguna visualización activa con ese identificador.
		"""
		self._raise_if_configured();
		stored_visualization = self._visualizations.get(visualization_id);
		if stored_visualization is None or not stored_visualization.active:
			raise VisualizationNotFoundError(
				f"No existe ninguna visualización activa con el identificador {visualization_id}"
			);
		stored_visualization.active = False;

	def delete(self, visualization_id: int) -> None:
		"""Borra de verdad una visualización, activa o no, junto con sus piezas.

		Raises:
			VisualizationNotFoundError: Si no existe la visualización.
		"""
		self._raise_if_configured();
		if visualization_id not in self._visualizations:
			raise VisualizationNotFoundError(f"No existe ninguna visualización con el identificador {visualization_id}");
		del self._visualizations[visualization_id];

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _raise_if_configured(self) -> None:
		"""Lanza `error_to_raise` si está configurada.

		Raises:
			Exception: La configurada en `error_to_raise`.
		"""
		if self.error_to_raise is not None:
			raise self.error_to_raise;

	def _store(self, visualization: Visualization) -> None:
		"""Guarda una copia de la visualización, asignándole el siguiente `id` (y a sus piezas) si no lo tienen.

		Args:
			visualization: Visualización a guardar. Se le anotan los `id` asignados.
		"""
		if visualization.id is None:
			visualization.id = self._next_id;
		else:
			# La visualización ya trae su identificador: se respeta.
			pass;
		if visualization.id >= self._next_id:
			self._next_id = visualization.id + 1;
		else:
			# El identificador es menor que el siguiente libre: no hay que moverlo.
			pass;
		if visualization.pieces is not None:
			self._assign_piece_ids(visualization.pieces, only_missing=True);
		else:
			# Sin piezas que numerar.
			pass;
		self._visualizations[visualization.id] = deepcopy(visualization);

	def _assign_piece_ids(self, pieces: list[VisualizationPiece], only_missing: bool = False) -> None:
		"""Asigna identificadores de pieza consecutivos.

		Args:
			pieces: Piezas a numerar.
			only_missing: Si es True, solo numera las que no tienen `id` y respeta el de las demás.
		"""
		for piece in pieces:
			if piece.id is None or not only_missing:
				piece.id = self._next_piece_id;
				self._next_piece_id += 1;
			else:
				# La pieza ya trae su identificador: se respeta.
				if piece.id >= self._next_piece_id:
					self._next_piece_id = piece.id + 1;
				else:
					# El identificador es menor que el siguiente libre: no hay que moverlo.
					pass;

	@staticmethod
	def _copy_with_depth(visualization: Visualization, depth: int) -> Visualization:
		"""Copia una visualización guardada, con sus piezas solo si la profundidad es 1 o más.

		Args:
			visualization: Visualización guardada.
			depth: Profundidad de la recuperación (con 0, `pieces` queda a None).

		Returns:
			La copia.
		"""
		copied = deepcopy(visualization);
		if depth < 1:
			copied.pieces = None;
		else:
			# Con profundidad 1 o más se devuelven también las piezas.
			pass;
		return copied;

	# endregion PRIVATE METHODS

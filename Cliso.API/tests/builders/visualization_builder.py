from datetime import datetime;
from typing import ClassVar;

from app.domain.models import Visualization, VisualizationPiece;


class VisualizationBuilder:
	"""Fábrica de visualizaciones de ejemplo para las pruebas, con valores por defecto válidos.

	Clase estática: no se instancia. La visualización nace sin `id` y sin piezas cargadas (`pieces` a None).
	"""

	# region PUBLIC CONSTANTS

	DEFAULT_CREATION_DATE: ClassVar[datetime] = datetime(2025, 1, 1, 10, 0, 0);
	"""Fecha de creación por defecto, fija para que las pruebas sean deterministas."""

	# endregion PUBLIC CONSTANTS

	# region PUBLIC STATIC METHODS

	@staticmethod
	def build(
		id: int | None = None,
		user_id: int = 1,
		bim_model_id: int = 1,
		name: str = "Visualización",
		description: str = "Descripción de la visualización",
		observations: str = "",
		is_public: bool = False,
		active: bool = True,
		creation_date: datetime = DEFAULT_CREATION_DATE,
		update_date: datetime | None = None,
		pieces: list[VisualizationPiece] | None = None,
	) -> Visualization:
		"""Crea una visualización de ejemplo.

		Args:
			id: Identificador (None si no se ha guardado).
			user_id: Identificador del usuario propietario.
			bim_model_id: Identificador del modelo BIM.
			name: Nombre.
			description: Descripción.
			observations: Observaciones.
			is_public: Si es pública.
			active: Si está activa.
			creation_date: Fecha de creación.
			update_date: Fecha de modificación (None si nunca se ha modificado).
			pieces: Piezas (None si no se han cargado).

		Returns:
			La visualización.
		"""
		return Visualization(
			id=id,
			user_id=user_id,
			bim_model_id=bim_model_id,
			name=name,
			description=description,
			observations=observations,
			is_public=is_public,
			active=active,
			creation_date=creation_date,
			update_date=update_date,
			pieces=pieces,
		);

	# endregion PUBLIC STATIC METHODS

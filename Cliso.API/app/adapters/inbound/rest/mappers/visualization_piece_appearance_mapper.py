from app.adapters.inbound.rest import VisualizationPieceAppearanceDto;
from app.domain.models import VisualizationPieceAppearance;


class VisualizationPieceAppearanceMapper:
	"""Convierte, campo a campo, entre la apariencia de una pieza de dominio y su DTO.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_dto(appearance: VisualizationPieceAppearance) -> VisualizationPieceAppearanceDto:
		"""Convierte una apariencia de dominio en su DTO.

		Args:
			appearance: Apariencia de dominio.

		Returns:
			El DTO de la apariencia.
		"""
		return VisualizationPieceAppearanceDto(
			color=appearance.color,
			opacity=appearance.opacity,
			visible_through_model=appearance.visible_through_model,
		);

	@staticmethod
	def to_domain(dto: VisualizationPieceAppearanceDto) -> VisualizationPieceAppearance:
		"""Convierte un DTO recibido en una apariencia de dominio.

		Args:
			dto: DTO recibido.

		Returns:
			La apariencia de dominio.
		"""
		return VisualizationPieceAppearance(
			color=dto.color,
			opacity=dto.opacity,
			visible_through_model=dto.visible_through_model,
		);

	# endregion PUBLIC STATIC METHODS

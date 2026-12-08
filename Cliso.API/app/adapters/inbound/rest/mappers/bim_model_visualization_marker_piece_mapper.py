from app.adapters.inbound.rest import BIMModelVisualizationMarkerPieceDto;
from app.adapters.inbound.rest.mappers.bim_model_point_mapper import BIMModelPointMapper;
from app.adapters.inbound.rest.mappers.visualization_piece_appearance_mapper import VisualizationPieceAppearanceMapper;
from app.domain.models import BIMModelVisualizationMarkerPiece;


class BIMModelVisualizationMarkerPieceMapper:
	"""Convierte, campo a campo, entre la pieza de marcador de dominio y su DTO.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_dto(piece: BIMModelVisualizationMarkerPiece) -> BIMModelVisualizationMarkerPieceDto:
		"""Convierte un marcador de dominio en su DTO.

		Args:
			piece: Marcador de dominio.

		Returns:
			El DTO del marcador.
		"""
		return BIMModelVisualizationMarkerPieceDto(
			id=piece.id,
			layer_order=piece.layer_order,
			title=piece.title,
			anchor_id=piece.anchor_id,
			description=piece.description,
			dim_when_idle=piece.dim_when_idle,
			highlight_on_select=piece.highlight_on_select,
			icon=piece.icon,
			link=piece.link,
			link_target=piece.link_target,
			size=piece.size,
			text_color=piece.text_color,
			title_position=piece.title_position,
			position=BIMModelPointMapper.to_dto(piece.position),
			appearance=VisualizationPieceAppearanceMapper.to_dto(piece.appearance),
		);

	@staticmethod
	def to_domain(dto: BIMModelVisualizationMarkerPieceDto) -> BIMModelVisualizationMarkerPiece:
		"""Convierte un DTO recibido en un marcador de dominio, sin `id` (lo asigna el sistema al guardar).

		Args:
			dto: DTO recibido.

		Returns:
			El marcador de dominio.
		"""
		return BIMModelVisualizationMarkerPiece(
			layer_order=dto.layer_order,
			title=dto.title,
			anchor_id=dto.anchor_id,
			description=dto.description,
			dim_when_idle=dto.dim_when_idle,
			highlight_on_select=dto.highlight_on_select,
			icon=dto.icon,
			link=dto.link,
			link_target=dto.link_target,
			size=dto.size,
			text_color=dto.text_color,
			title_position=dto.title_position,
			position=BIMModelPointMapper.to_domain(dto.position),
			appearance=VisualizationPieceAppearanceMapper.to_domain(dto.appearance),
		);

	# endregion PUBLIC STATIC METHODS

from app.adapters.inbound.rest import BIMModelNamedPointDto, BIMModelVisualizationPolylinePieceDto;
from app.adapters.inbound.rest.mappers.bim_model_named_point_mapper import BIMModelNamedPointMapper;
from app.adapters.inbound.rest.mappers.visualization_piece_appearance_mapper import VisualizationPieceAppearanceMapper;
from app.domain.models import BIMModelNamedPoint, BIMModelVisualizationPolylinePiece;


class BIMModelVisualizationPolylinePieceMapper:
	"""Convierte, campo a campo, entre la pieza de multilínea de dominio y su DTO.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_dto(piece: BIMModelVisualizationPolylinePiece) -> BIMModelVisualizationPolylinePieceDto:
		"""Convierte una multilínea de dominio en su DTO.

		Args:
			piece: Multilínea de dominio.

		Returns:
			El DTO de la multilínea.
		"""
		points: list[BIMModelNamedPointDto] = [];
		for point in piece.points:
			points.append(BIMModelNamedPointMapper.to_dto(point));
		return BIMModelVisualizationPolylinePieceDto(
			id=piece.id,
			layer_order=piece.layer_order,
			title=piece.title,
			description=piece.description,
			width=piece.width,
			points=points,
			appearance=VisualizationPieceAppearanceMapper.to_dto(piece.appearance),
		);

	@staticmethod
	def to_domain(dto: BIMModelVisualizationPolylinePieceDto) -> BIMModelVisualizationPolylinePiece:
		"""Convierte un DTO recibido en una multilínea de dominio, sin `id` (lo asigna el sistema al guardar).

		Args:
			dto: DTO recibido.

		Returns:
			La multilínea de dominio.
		"""
		points: list[BIMModelNamedPoint] = [];
		for point_dto in dto.points:
			points.append(BIMModelNamedPointMapper.to_domain(point_dto));
		return BIMModelVisualizationPolylinePiece(
			layer_order=dto.layer_order,
			title=dto.title,
			description=dto.description,
			width=dto.width,
			points=points,
			appearance=VisualizationPieceAppearanceMapper.to_domain(dto.appearance),
		);

	# endregion PUBLIC STATIC METHODS

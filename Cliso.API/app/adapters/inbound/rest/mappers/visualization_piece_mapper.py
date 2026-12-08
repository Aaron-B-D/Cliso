from app.adapters.inbound.rest import (
	BIMModelNamedPointDto,
	BIMModelVisualizationMarkerPieceDto,
	BIMModelVisualizationPolylinePieceDto,
);
from app.domain.models import (
	BIMModelNamedPoint,
	BIMModelVisualizationMarkerPiece,
	BIMModelVisualizationPolylinePiece,
	VisualizationPiece,
);


class VisualizationPieceMapper:
	"""Convierte, campo a campo, entre las piezas de dominio y sus DTOs.

	Clase estática: no se instancia. Hay dos tipos de pieza: el marcador y la multilínea.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_dto(piece: VisualizationPiece) -> BIMModelVisualizationMarkerPieceDto | BIMModelVisualizationPolylinePieceDto:
		"""Convierte una pieza de dominio en su DTO, para responder por la API.

		Args:
			piece: Pieza de dominio.

		Returns:
			El DTO de la pieza, del tipo que corresponde a la clase de la pieza.

		Raises:
			ValueError: Si el tipo de la pieza no está soportado.
		"""
		result: BIMModelVisualizationMarkerPieceDto | BIMModelVisualizationPolylinePieceDto;
		if isinstance(piece, BIMModelVisualizationMarkerPiece):
			result = BIMModelVisualizationMarkerPieceDto(
				id=piece.id,
				x=piece.x,
				y=piece.y,
				z=piece.z,
				color=piece.color,
				anchor_id=piece.anchor_id,
				description=piece.description,
				dim_when_idle=piece.dim_when_idle,
				highlight_on_select=piece.highlight_on_select,
				icon=piece.icon,
				link=piece.link,
				link_target=piece.link_target,
				opacity=piece.opacity,
				size=piece.size,
				text_color=piece.text_color,
				title=piece.title,
				title_position=piece.title_position,
				visible_through_model=piece.visible_through_model,
			);
		elif isinstance(piece, BIMModelVisualizationPolylinePiece):
			points: list[BIMModelNamedPointDto] = [];
			for point in piece.points:
				points.append(BIMModelNamedPointDto(x=point.x, y=point.y, z=point.z, name=point.name, description=point.description));
			result = BIMModelVisualizationPolylinePieceDto(
				id=piece.id,
				points=points,
				color=piece.color,
				description=piece.description,
				opacity=piece.opacity,
				title=piece.title,
				visible_through_model=piece.visible_through_model,
				width=piece.width,
			);
		else:
			raise ValueError(f"Tipo de pieza no soportado: '{piece.type}'");
		return result;

	@staticmethod
	def to_domain(dto: BIMModelVisualizationMarkerPieceDto | BIMModelVisualizationPolylinePieceDto) -> VisualizationPiece:
		"""Convierte un DTO recibido por la API en una pieza de dominio, lista para guardar.

		Ignora `id` del DTO: lo asigna el sistema al guardar.

		Args:
			dto: DTO recibido.

		Returns:
			La pieza de dominio, sin `id` hasta que se guarde.
		"""
		result: VisualizationPiece;
		if isinstance(dto, BIMModelVisualizationMarkerPieceDto):
			result = BIMModelVisualizationMarkerPiece(
				x=dto.x,
				y=dto.y,
				z=dto.z,
				color=dto.color,
				anchor_id=dto.anchor_id,
				description=dto.description,
				dim_when_idle=dto.dim_when_idle,
				highlight_on_select=dto.highlight_on_select,
				icon=dto.icon,
				link=dto.link,
				link_target=dto.link_target,
				opacity=dto.opacity,
				size=dto.size,
				text_color=dto.text_color,
				title=dto.title,
				title_position=dto.title_position,
				visible_through_model=dto.visible_through_model,
			);
		else:
			points: list[BIMModelNamedPoint] = [];
			for point_dto in dto.points:
				points.append(
					BIMModelNamedPoint(
						x=point_dto.x, y=point_dto.y, z=point_dto.z, name=point_dto.name, description=point_dto.description
					)
				);
			result = BIMModelVisualizationPolylinePiece(
				points=points,
				color=dto.color,
				description=dto.description,
				opacity=dto.opacity,
				title=dto.title,
				visible_through_model=dto.visible_through_model,
				width=dto.width,
			);
		return result;

	# endregion PUBLIC STATIC METHODS

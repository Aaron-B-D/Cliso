from app.adapters.inbound.rest import BIMModelVisualizationMarkerPieceDto, SupportedVisualizationPieceDto;
from app.adapters.inbound.rest.mappers.bim_model_visualization_marker_piece_mapper import BIMModelVisualizationMarkerPieceMapper;
from app.adapters.inbound.rest.mappers.bim_model_visualization_polyline_piece_mapper import BIMModelVisualizationPolylinePieceMapper;
from app.domain.models import (
	BIMModelVisualizationMarkerPiece,
	BIMModelVisualizationPolylinePiece,
	VisualizationPiece,
);


class VisualizationPieceMapper:
	"""Elige el mapper de cada tipo de pieza para convertir, campo a campo, entre las piezas de dominio y sus DTOs.

	Clase estática: no se instancia. Un tipo de pieza nuevo añade aquí una rama en cada método.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_dto(piece: VisualizationPiece) -> SupportedVisualizationPieceDto:
		"""Convierte una pieza de dominio en su DTO, para responder por la API.

		Args:
			piece: Pieza de dominio.

		Returns:
			El DTO de la pieza, del tipo que corresponde a la clase de la pieza.

		Raises:
			ValueError: Si el tipo de la pieza no está soportado.
		"""
		result: SupportedVisualizationPieceDto;
		if isinstance(piece, BIMModelVisualizationMarkerPiece):
			result = BIMModelVisualizationMarkerPieceMapper.to_dto(piece);
		elif isinstance(piece, BIMModelVisualizationPolylinePiece):
			result = BIMModelVisualizationPolylinePieceMapper.to_dto(piece);
		else:
			raise ValueError(f"Tipo de pieza no soportado: '{piece.type}'");
		return result;

	@staticmethod
	def to_domain(dto: SupportedVisualizationPieceDto) -> VisualizationPiece:
		"""Convierte un DTO recibido por la API en una pieza de dominio, lista para guardar.

		Ignora `id` del DTO: lo asigna el sistema al guardar.

		Args:
			dto: DTO recibido.

		Returns:
			La pieza de dominio, sin `id` hasta que se guarde.
		"""
		result: VisualizationPiece;
		if isinstance(dto, BIMModelVisualizationMarkerPieceDto):
			result = BIMModelVisualizationMarkerPieceMapper.to_domain(dto);
		else:
			# Si se añade un tipo de DTO nuevo, el tipo estrecha aquí y pyright avisa de que falta su rama
			# (con un `elif` por tipo, el modo estricto protestaría de que la comprobación es innecesaria).
			result = BIMModelVisualizationPolylinePieceMapper.to_domain(dto);
		return result;

	# endregion PUBLIC STATIC METHODS

from app.adapters.outbound.persistence.piece_content.visualization_piece_content_reader import VisualizationPieceContentReader;
from app.domain.models import BIMModelNamedPoint;


class BIMModelNamedPointContentMapper:
	"""Convierte, campo a campo, entre un punto con nombre del modelo BIM de dominio y su objeto del JSON guardado.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_data(point: BIMModelNamedPoint) -> dict[str, object]:
		"""Convierte un punto con nombre de dominio en su objeto del JSON.

		Args:
			point: Punto de dominio.

		Returns:
			El objeto del punto, listo para serializar.
		"""
		return {"x": point.x, "y": point.y, "z": point.z, "name": point.name, "description": point.description};

	@staticmethod
	def from_data(piece_id: int, data: dict[str, object]) -> BIMModelNamedPoint:
		"""Construye un punto con nombre con su objeto del JSON.

		Args:
			piece_id: Identificador de la pieza a la que pertenece, para el mensaje de error.
			data: Objeto del punto ya convertido en diccionario.

		Returns:
			El punto de dominio.

		Raises:
			ValueError: Si falta alguna coordenada o algún dato no es válido.
		"""
		return BIMModelNamedPoint(
			x=VisualizationPieceContentReader.read_number(piece_id, data, "x"),
			y=VisualizationPieceContentReader.read_number(piece_id, data, "y"),
			z=VisualizationPieceContentReader.read_number(piece_id, data, "z"),
			name=VisualizationPieceContentReader.read_text(piece_id, data, "name", ""),
			description=VisualizationPieceContentReader.read_text(piece_id, data, "description", ""),
		);

	# endregion PUBLIC STATIC METHODS

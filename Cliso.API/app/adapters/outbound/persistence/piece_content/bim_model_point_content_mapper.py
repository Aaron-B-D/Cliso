from app.adapters.outbound.persistence.piece_content.visualization_piece_content_reader import VisualizationPieceContentReader;
from app.domain.models import BIMModelPoint;


class BIMModelPointContentMapper:
	"""Convierte, campo a campo, entre un punto del modelo BIM de dominio y su objeto del JSON guardado.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_data(point: BIMModelPoint) -> dict[str, object]:
		"""Convierte un punto de dominio en su objeto del JSON.

		Args:
			point: Punto de dominio.

		Returns:
			El objeto del punto, listo para serializar.
		"""
		return {"x": point.x, "y": point.y, "z": point.z};

	@staticmethod
	def from_data(piece_id: int, data: dict[str, object]) -> BIMModelPoint:
		"""Construye un punto con su objeto del JSON.

		Args:
			piece_id: Identificador de la pieza a la que pertenece, para el mensaje de error.
			data: Objeto del punto ya convertido en diccionario.

		Returns:
			El punto de dominio.

		Raises:
			ValueError: Si falta alguna coordenada o no es un número.
		"""
		return BIMModelPoint(
			x=VisualizationPieceContentReader.read_number(piece_id, data, "x"),
			y=VisualizationPieceContentReader.read_number(piece_id, data, "y"),
			z=VisualizationPieceContentReader.read_number(piece_id, data, "z"),
		);

	# endregion PUBLIC STATIC METHODS

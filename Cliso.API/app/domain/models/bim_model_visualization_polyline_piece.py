from dataclasses import dataclass;

from app.domain.models.bim_model_named_point import BIMModelNamedPoint;
from app.domain.models.visualization_piece import VisualizationPiece;
from app.domain.models.visualization_piece_type import VisualizationPieceType;


@dataclass(kw_only=True)
class BIMModelVisualizationPolylinePiece(VisualizationPiece):
	"""Pieza que pinta una multilínea: una serie de puntos del modelo BIM unidos, en el orden en que se guardaron (un recorrido, una ruta...)."""

	# region PUBLIC PROPERTIES

	type: VisualizationPieceType = VisualizationPieceType.POLYLINE;
	"""Tipo de la pieza: siempre multilínea."""

	opacity: float = 1.0;
	"""Opacidad de la línea, de 0 (invisible) a 1 (opaca)."""

	description: str = "";
	"""Descripción de la multilínea."""

	title: str = "";
	"""Título de la multilínea."""

	visible_through_model: bool = True;
	"""Si es True, la línea se ve a través del modelo cuando hay elementos del modelo delante."""

	width: float = 1.0;
	"""Grosor de la línea, en píxeles."""

	points: list[BIMModelNamedPoint];
	"""Puntos de la línea, en el orden en que se unen."""

	color: str = "#FF0000";
	"""Color de la línea, en hexadecimal (`#RRGGBB`)."""

	# endregion PUBLIC PROPERTIES

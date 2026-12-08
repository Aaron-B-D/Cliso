from dataclasses import dataclass, field;

from app.domain.models.bim_model_named_point import BIMModelNamedPoint;
from app.domain.models.visualization_piece import VisualizationPiece;
from app.domain.models.visualization_piece_appearance import VisualizationPieceAppearance;
from app.domain.models.visualization_piece_type import VisualizationPieceType;


@dataclass(kw_only=True)
class BIMModelVisualizationPolylinePiece(VisualizationPiece):
	"""Pieza que pinta una multilínea: una serie de puntos del modelo BIM unidos, en el orden en que se guardaron (un recorrido, una ruta...)."""

	# region PUBLIC PROPERTIES

	type: VisualizationPieceType = field(default=VisualizationPieceType.POLYLINE, init=False);
	"""Tipo de la pieza: siempre multilínea (no se puede indicar al crearla)."""

	description: str = "";
	"""Descripción de la multilínea."""

	width: float = 1.0;
	"""Grosor de la línea, en píxeles."""

	points: list[BIMModelNamedPoint];
	"""Puntos de la línea, en el orden en que se unen."""

	appearance: VisualizationPieceAppearance = field(default_factory=VisualizationPieceAppearance);
	"""Apariencia de la línea: su color, su opacidad y si se ve a través del modelo."""

	# endregion PUBLIC PROPERTIES

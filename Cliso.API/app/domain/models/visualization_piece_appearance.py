from dataclasses import dataclass;


@dataclass(kw_only=True)
class VisualizationPieceAppearance:
	"""Apariencia de una pieza que se pinta sobre el modelo BIM: su color, su opacidad y si se ve a través del modelo."""

	# region PUBLIC PROPERTIES

	color: str = "#FF0000";
	"""Color de la pieza, en hexadecimal (`#RRGGBB`)."""

	opacity: float = 1.0;
	"""Opacidad de la pieza, de 0 (invisible) a 1 (opaca)."""

	visible_through_model: bool = True;
	"""Si es True, la pieza se ve a través del modelo cuando hay elementos del modelo delante."""

	# endregion PUBLIC PROPERTIES

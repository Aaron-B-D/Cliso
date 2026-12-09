from dataclasses import dataclass;
from typing import ClassVar;


@dataclass(kw_only=True)
class VisualizationPieceAppearance:
	"""Apariencia de una pieza que se pinta sobre el modelo BIM: su color, su opacidad y si se ve a través del modelo."""

	# region PUBLIC CONSTANTS

	COLOR_PATTERN: ClassVar[str] = "^#[0-9A-Fa-f]{6}$";
	"""Formato de un color de una pieza: `#RRGGBB`, en hexadecimal. Es el de la apariencia y el de cualquier otro color de una pieza (por ejemplo, el del título de un marcador)."""

	OPACITY_MAX: ClassVar[float] = 1.0;
	"""Opacidad máxima (opaca), incluida."""

	OPACITY_MIN: ClassVar[float] = 0.0;
	"""Opacidad mínima (invisible), incluida."""

	# endregion PUBLIC CONSTANTS

	# region PUBLIC PROPERTIES

	color: str = "#FF0000";
	"""Color de la pieza, en hexadecimal (`#RRGGBB`)."""

	opacity: float = 1.0;
	"""Opacidad de la pieza, de 0 (invisible) a 1 (opaca)."""

	visible_through_model: bool = True;
	"""Si es True, la pieza se ve a través del modelo cuando hay elementos del modelo delante."""

	# endregion PUBLIC PROPERTIES

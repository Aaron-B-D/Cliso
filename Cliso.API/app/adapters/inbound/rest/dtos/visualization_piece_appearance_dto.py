from typing import Annotated;

from pydantic import BaseModel, Field, StringConstraints;


class VisualizationPieceAppearanceDto(BaseModel):
	"""DTO de la apariencia de una pieza que se pinta sobre el modelo BIM, de entrada y de salida."""

	# region PUBLIC PROPERTIES

	color: Annotated[str, StringConstraints(pattern="^#[0-9A-Fa-f]{6}$")] = "#FF0000";
	"""Color de la pieza, en hexadecimal (`#RRGGBB`)."""

	opacity: Annotated[float, Field(ge=0, le=1)] = 1.0;
	"""Opacidad de la pieza, de 0 (invisible) a 1 (opaca)."""

	visible_through_model: bool = True;
	"""Si es True, la pieza se ve a través del modelo cuando hay elementos del modelo delante."""

	# endregion PUBLIC PROPERTIES

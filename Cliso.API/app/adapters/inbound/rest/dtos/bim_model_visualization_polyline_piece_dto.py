from typing import Annotated, Literal;

from pydantic import BaseModel, Field, StringConstraints;

from app.adapters.inbound.rest.dtos.bim_model_named_point_dto import BIMModelNamedPointDto;


class BIMModelVisualizationPolylinePieceDto(BaseModel):
	"""DTO de una pieza de multilínea (una serie de puntos del modelo BIM unidos en orden, como un recorrido), de entrada y de salida."""

	# region PUBLIC PROPERTIES

	opacity: Annotated[float, Field(ge=0, le=1)] = 1.0;
	"""Opacidad de la línea, de 0 (invisible) a 1 (opaca)."""

	description: Annotated[str, StringConstraints(max_length=1000)] = "";
	"""Descripción de la multilínea."""

	title: Annotated[str, StringConstraints(max_length=100)] = "";
	"""Título de la multilínea."""

	visible_through_model: bool = True;
	"""Si es True, la línea se ve a través del modelo cuando hay elementos del modelo delante."""

	width: Annotated[float, Field(gt=0, le=10)] = 1.0;
	"""Grosor de la línea, en píxeles."""

	id: int | None = None;
	"""Identificador. Lo asigna el sistema; se ignora en la entrada."""

	type: Literal["POLYLINE"] = "POLYLINE";
	"""Tipo de la pieza: siempre `POLYLINE`."""

	points: Annotated[list[BIMModelNamedPointDto], Field(min_length=2, max_length=500)];
	"""Puntos de la línea, en el orden en que se unen (entre 2 y 500)."""

	color: Annotated[str, StringConstraints(pattern="^#[0-9A-Fa-f]{6}$")] = "#FF0000";
	"""Color de la línea, en hexadecimal (`#RRGGBB`)."""

	# endregion PUBLIC PROPERTIES

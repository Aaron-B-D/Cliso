from typing import Annotated, Literal;

from pydantic import Field, StringConstraints;

from app.adapters.inbound.rest.dtos.bim_model_named_point_dto import BIMModelNamedPointDto;
from app.adapters.inbound.rest.dtos.visualization_piece_appearance_dto import VisualizationPieceAppearanceDto;
from app.adapters.inbound.rest.dtos.visualization_piece_dto import VisualizationPieceDto;
from app.domain.models import BIMModelVisualizationPolylinePiece;


class BIMModelVisualizationPolylinePieceDto(VisualizationPieceDto):
	"""DTO de una pieza de multilínea (una serie de puntos del modelo BIM unidos en orden, como un recorrido), de entrada y de salida."""

	# region PUBLIC PROPERTIES

	description: Annotated[str, StringConstraints(max_length=BIMModelVisualizationPolylinePiece.DESCRIPTION_MAX)] = "";
	"""Descripción de la multilínea."""

	width: Annotated[float, Field(gt=BIMModelVisualizationPolylinePiece.WIDTH_MIN, le=BIMModelVisualizationPolylinePiece.WIDTH_MAX)] = 1.0;
	"""Grosor de la línea, en píxeles."""

	type: Literal["POLYLINE"] = "POLYLINE";
	"""Tipo de la pieza: siempre `POLYLINE`."""

	points: Annotated[list[BIMModelNamedPointDto], Field(min_length=BIMModelVisualizationPolylinePiece.POINTS_MIN, max_length=BIMModelVisualizationPolylinePiece.POINTS_MAX)];
	"""Puntos de la línea, en el orden en que se unen (entre 2 y 500)."""

	appearance: VisualizationPieceAppearanceDto = Field(default_factory=VisualizationPieceAppearanceDto);
	"""Apariencia de la línea: su color, su opacidad y si se ve a través del modelo."""

	# endregion PUBLIC PROPERTIES

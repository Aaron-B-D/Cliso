"""Alias de tipo: cualquier DTO de pieza de visualización, elegido por su `type`. Es el único sitio de los DTO donde se enumeran los tipos."""

from typing import Annotated;

from pydantic import Field;

from app.adapters.inbound.rest.dtos.bim_model_visualization_marker_piece_dto import BIMModelVisualizationMarkerPieceDto;
from app.adapters.inbound.rest.dtos.bim_model_visualization_polyline_piece_dto import BIMModelVisualizationPolylinePieceDto;

SupportedVisualizationPieceDto = Annotated[
	BIMModelVisualizationMarkerPieceDto | BIMModelVisualizationPolylinePieceDto,
	Field(discriminator="type"),
];

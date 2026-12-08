from typing import Annotated, Literal;

from pydantic import Field, StringConstraints;

from app.adapters.inbound.rest.dtos.bim_model_point_dto import BIMModelPointDto;
from app.adapters.inbound.rest.dtos.visualization_piece_appearance_dto import VisualizationPieceAppearanceDto;
from app.adapters.inbound.rest.dtos.visualization_piece_dto import VisualizationPieceDto;


class BIMModelVisualizationMarkerPieceDto(VisualizationPieceDto):
	"""DTO de una pieza de marcador (un icono de un color, con título, en una coordenada del modelo BIM), de entrada y de salida."""

	# region PUBLIC PROPERTIES

	anchor_id: Annotated[int, Field(ge=0)] | None = None;
	"""Identificador local, dentro del modelo BIM, del elemento al que está anclado el marcador; None si está libre."""

	description: Annotated[str, StringConstraints(max_length=1000)] = "";
	"""Descripción del marcador, que se muestra en su información emergente."""

	dim_when_idle: bool = False;
	"""Si es True, el marcador se atenúa mientras el ratón no está encima de él."""

	highlight_on_select: bool = False;
	"""Si es True, al pulsar el marcador se resalta el elemento al que está anclado."""

	icon: Annotated[str, StringConstraints(pattern="^(PIN|INFO|WARNING|CHECK|FLAG)$")] = "PIN";
	"""Icono del marcador: `PIN`, `INFO`, `WARNING`, `CHECK` o `FLAG`."""

	link: Annotated[str, StringConstraints(pattern=r"^(https?://\S+)?$", max_length=2000)] = "";
	"""Enlace asociado al marcador (solo `http://` o `https://`); vacío si no tiene."""

	link_target: Annotated[str, StringConstraints(pattern="^(CURRENT_TAB|NEW_WINDOW)$")] = "NEW_WINDOW";
	"""Dónde se abre el enlace: `CURRENT_TAB` (pestaña actual) o `NEW_WINDOW` (ventana nueva)."""

	size: Annotated[float, Field(gt=0, le=10)] = 1.0;
	"""Tamaño del marcador, como factor del tamaño normal (1 es el normal)."""

	text_color: Annotated[str, StringConstraints(pattern="^#[0-9A-Fa-f]{6}$")] = "#FFFFFF";
	"""Color del título, en hexadecimal (`#RRGGBB`)."""

	title_position: Annotated[str, StringConstraints(pattern="^(ABOVE|BELOW|RIGHT|HIDDEN)$")] = "BELOW";
	"""Dónde se escribe el título respecto al icono: `ABOVE`, `BELOW`, `RIGHT` o `HIDDEN` (sin título)."""

	type: Literal["MARKER"] = "MARKER";
	"""Tipo de la pieza: siempre `MARKER`."""

	position: BIMModelPointDto;
	"""Coordenada del modelo BIM donde está el marcador."""

	appearance: VisualizationPieceAppearanceDto = Field(default_factory=VisualizationPieceAppearanceDto);
	"""Apariencia del marcador: el color del icono, su opacidad y si se ve a través del modelo."""

	# endregion PUBLIC PROPERTIES

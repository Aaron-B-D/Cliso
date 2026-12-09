from dataclasses import dataclass, field;
from typing import ClassVar;

from app.domain.models.bim_model_point import BIMModelPoint;
from app.domain.models.visualization_piece import VisualizationPiece;
from app.domain.models.visualization_piece_appearance import VisualizationPieceAppearance;
from app.domain.models.visualization_piece_type import VisualizationPieceType;


@dataclass(kw_only=True)
class BIMModelVisualizationMarkerPiece(VisualizationPiece):
	"""Pieza que pinta un marcador (un icono de un color, con título) en una coordenada del modelo BIM, libre o anclado a un elemento."""

	# region PUBLIC CONSTANTS

	ANCHOR_ID_MIN: ClassVar[int] = 0;
	"""Valor mínimo, incluido, del identificador del elemento al que se ancla el marcador."""

	DESCRIPTION_MAX: ClassVar[int] = 1000;
	"""Longitud máxima, incluida, de la descripción de un marcador."""

	ICONS: ClassVar[tuple[str, ...]] = ("PIN", "INFO", "WARNING", "CHECK", "FLAG");
	"""Iconos permitidos para un marcador."""

	LINK_MAX: ClassVar[int] = 2000;
	"""Longitud máxima, incluida, del enlace de un marcador."""

	LINK_PATTERN: ClassVar[str] = r"^(https?://\S+)?$";
	"""Formato del enlace de un marcador: vacío, o `http://` o `https://` seguido de algo."""

	LINK_TARGETS: ClassVar[tuple[str, ...]] = ("CURRENT_TAB", "NEW_WINDOW");
	"""Destinos permitidos del enlace de un marcador."""

	SIZE_MAX: ClassVar[float] = 10.0;
	"""Tamaño máximo de un marcador, incluido."""

	SIZE_MIN: ClassVar[float] = 0.0;
	"""Límite inferior del tamaño de un marcador, excluido (el tamaño debe ser mayor)."""

	TITLE_POSITIONS: ClassVar[tuple[str, ...]] = ("ABOVE", "BELOW", "RIGHT", "HIDDEN");
	"""Posiciones permitidas del título de un marcador."""

	# endregion PUBLIC CONSTANTS

	# region PUBLIC PROPERTIES

	type: VisualizationPieceType = field(default=VisualizationPieceType.MARKER, init=False);
	"""Tipo de la pieza: siempre marcador (no se puede indicar al crearla)."""

	anchor_id: int | None = None;
	"""Identificador local, dentro del modelo BIM, del elemento al que está anclado el marcador; None si está libre."""

	description: str = "";
	"""Descripción del marcador, que se muestra en su información emergente."""

	dim_when_idle: bool = False;
	"""Si es True, el marcador se atenúa mientras el ratón no está encima de él."""

	highlight_on_select: bool = False;
	"""Si es True, al pulsar el marcador se resalta el elemento al que está anclado."""

	icon: str = "PIN";
	"""Icono del marcador (`PIN`, `INFO`, `WARNING`, `CHECK` o `FLAG`)."""

	link: str = "";
	"""Enlace asociado al marcador; vacío si no tiene."""

	link_target: str = "NEW_WINDOW";
	"""Dónde se abre el enlace: `CURRENT_TAB` (pestaña actual) o `NEW_WINDOW` (ventana nueva)."""

	size: float = 1.0;
	"""Tamaño del marcador, como factor del tamaño normal (1 es el normal)."""

	text_color: str = "#FFFFFF";
	"""Color del título, en hexadecimal (`#RRGGBB`)."""

	title_position: str = "BELOW";
	"""Dónde se escribe el título respecto al icono: `ABOVE`, `BELOW`, `RIGHT` o `HIDDEN` (sin título)."""

	position: BIMModelPoint;
	"""Coordenada del modelo BIM donde está el marcador."""

	appearance: VisualizationPieceAppearance = field(default_factory=VisualizationPieceAppearance);
	"""Apariencia del marcador: el color del icono, su opacidad y si se ve a través del modelo."""

	# endregion PUBLIC PROPERTIES

from dataclasses import dataclass;
from typing import ClassVar;

from app.domain.models.visualization_piece_type import VisualizationPieceType;


@dataclass(kw_only=True)
class VisualizationPiece:
	"""Pieza de una visualización: algo que el usuario ha añadido sobre el modelo BIM (un marcador, por ejemplo), por orden de añadido.

	Clase base: cada tipo de pieza la especializa con los datos que necesita para mostrarse.
	"""

	# region PUBLIC CONSTANTS

	TITLE_MAX: ClassVar[int] = 100;
	"""Longitud máxima, incluida, del título de una pieza."""

	# endregion PUBLIC CONSTANTS

	# region PUBLIC PROPERTIES

	id: int | None = None;
	"""Identificador único de la pieza (None mientras no se ha guardado). El orden de añadido es el de los identificadores."""

	type: VisualizationPieceType;
	"""Tipo de la pieza."""

	layer_order: int = 0;
	"""Posición de la pieza entre las de su visualización, como las capas de un editor: 0 es la primera. La asigna el sistema al guardar, según el orden de la lista."""

	title: str = "";
	"""Título de la pieza, con el que se distingue de las demás. Vacío si no tiene."""

	# endregion PUBLIC PROPERTIES

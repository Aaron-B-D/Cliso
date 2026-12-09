from typing import Annotated;

from pydantic import BaseModel, StringConstraints;

from app.domain.models import VisualizationPiece;


class VisualizationPieceDto(BaseModel):
	"""DTO base de las piezas de una visualización, de entrada y de salida: lo que tienen todas las piezas, sea cual sea su tipo.

	Todas las piezas tienen además un `type`, pero no se declara aquí: cada DTO lo declara como `Literal` con su valor, que es lo que
	usa la API para elegir el DTO (unión discriminada), y `pyright` no admite estrechar en un hijo un campo `str` de la base.
	"""

	# region PUBLIC PROPERTIES

	id: int | None = None;
	"""Identificador. Lo asigna el sistema; se ignora en la entrada."""

	layer_order: int = 0;
	"""Posición de la pieza entre las de su visualización (0 es la primera). El sistema lo reasigna al guardar, según el orden de la lista, así que lo que se envíe se descarta."""

	title: Annotated[str, StringConstraints(max_length=VisualizationPiece.TITLE_MAX)] = "";
	"""Título de la pieza, con el que se distingue de las demás. Vacío si no tiene."""

	# endregion PUBLIC PROPERTIES

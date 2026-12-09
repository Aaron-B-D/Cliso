from typing import ClassVar, cast;

from app.adapters.outbound.persistence.piece_content.bim_model_named_point_content_mapper import BIMModelNamedPointContentMapper;
from app.adapters.outbound.persistence.piece_content.visualization_piece_appearance_content_mapper import (
	VisualizationPieceAppearanceContentMapper,
);
from app.adapters.outbound.persistence.piece_content.visualization_piece_content_reader import VisualizationPieceContentReader;
from app.domain.models import BIMModelNamedPoint, BIMModelVisualizationPolylinePiece;


class BIMModelVisualizationPolylinePieceContentMapper:
	"""Convierte, campo a campo, entre la pieza de multilínea de dominio y su objeto del JSON guardado.

	Clase estática: no se instancia.
	"""

	# region PUBLIC CONSTANTS

	CURRENT_VERSION: ClassVar[int] = 1;
	"""Versión actual del formato del JSON de una multilínea. Es la que se escribe al guardar."""

	# endregion PUBLIC CONSTANTS

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_data(piece: BIMModelVisualizationPolylinePiece) -> dict[str, object]:
		"""Convierte una multilínea de dominio en los datos de su JSON (sin el `type`, que se guarda en su propia columna).

		Args:
			piece: Multilínea de dominio.

		Returns:
			Los datos de la multilínea, listos para serializar (no incluye el `id`).
		"""
		points: list[dict[str, object]] = [];
		for point in piece.points:
			points.append(BIMModelNamedPointContentMapper.to_data(point));
		data: dict[str, object] = {};
		data["title"] = piece.title;
		data["layer_order"] = piece.layer_order;
		data["appearance"] = VisualizationPieceAppearanceContentMapper.to_data(piece.appearance);
		data["description"] = piece.description;
		data["width"] = piece.width;
		data["points"] = points;
		return data;

	@staticmethod
	def from_data(piece_id: int, data: dict[str, object]) -> BIMModelVisualizationPolylinePiece:
		"""Construye una multilínea con los datos de su JSON.

		Args:
			piece_id: Identificador de la pieza (el de su fila).
			data: JSON de la pieza ya convertido en diccionario.

		Returns:
			La multilínea.

		Raises:
			ValueError: Si falta algún dato, alguno no es válido o tiene menos de dos puntos.
		"""
		reader = VisualizationPieceContentReader;
		# Lo que falta en el JSON toma el valor por defecto de la clase de dominio, el único sitio donde se define.
		default = BIMModelVisualizationPolylinePiece;
		items = reader.read_list(piece_id, data, "points");
		if len(items) < default.POINTS_MIN:
			raise ValueError(f"El dato 'points' de la pieza {piece_id} debe tener al menos {default.POINTS_MIN} puntos");

		points: list[BIMModelNamedPoint] = [];
		for item in items:
			if not isinstance(item, dict):
				raise ValueError(f"Un punto de la pieza {piece_id} no es un objeto JSON");
			points.append(BIMModelNamedPointContentMapper.from_data(piece_id, cast(dict[str, object], item)));

		return BIMModelVisualizationPolylinePiece(
			id=piece_id,
			title=reader.read_text(piece_id, data, "title", default.title),
			layer_order=reader.read_non_negative_int(piece_id, data, "layer_order", default.layer_order),
			appearance=VisualizationPieceAppearanceContentMapper.from_data(piece_id, reader.read_object(piece_id, data, "appearance")),
			description=reader.read_text(piece_id, data, "description", default.description),
			width=reader.read_range(piece_id, data, "width", default.width, default.WIDTH_MIN, default.WIDTH_MAX, False),
			points=points,
		);

	# endregion PUBLIC STATIC METHODS

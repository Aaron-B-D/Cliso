from typing import ClassVar;

from app.adapters.outbound.persistence.piece_content.bim_model_point_content_mapper import BIMModelPointContentMapper;
from app.adapters.outbound.persistence.piece_content.visualization_piece_appearance_content_mapper import (
	VisualizationPieceAppearanceContentMapper,
);
from app.adapters.outbound.persistence.piece_content.visualization_piece_content_reader import VisualizationPieceContentReader;
from app.domain.models import BIMModelVisualizationMarkerPiece;


class BIMModelVisualizationMarkerPieceContentMapper:
	"""Convierte, campo a campo, entre la pieza de marcador de dominio y su objeto del JSON guardado.

	Clase estática: no se instancia.
	"""

	# region PUBLIC CONSTANTS

	CURRENT_VERSION: ClassVar[int] = 1;
	"""Versión actual del formato del JSON de un marcador. Es la que se escribe al guardar."""

	# endregion PUBLIC CONSTANTS

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_data(piece: BIMModelVisualizationMarkerPiece) -> dict[str, object]:
		"""Convierte un marcador de dominio en los datos de su JSON (sin el `type`, que se guarda en su propia columna).

		Args:
			piece: Marcador de dominio.

		Returns:
			Los datos del marcador, listos para serializar (no incluye el `id`).
		"""
		data: dict[str, object] = {};
		data["title"] = piece.title;
		data["layer_order"] = piece.layer_order;
		data["position"] = BIMModelPointContentMapper.to_data(piece.position);
		data["appearance"] = VisualizationPieceAppearanceContentMapper.to_data(piece.appearance);
		data["anchor_id"] = piece.anchor_id;
		data["description"] = piece.description;
		data["dim_when_idle"] = piece.dim_when_idle;
		data["highlight_on_select"] = piece.highlight_on_select;
		data["icon"] = piece.icon;
		data["link"] = piece.link;
		data["link_target"] = piece.link_target;
		data["size"] = piece.size;
		data["text_color"] = piece.text_color;
		data["title_position"] = piece.title_position;
		return data;

	@staticmethod
	def from_data(piece_id: int, data: dict[str, object]) -> BIMModelVisualizationMarkerPiece:
		"""Construye un marcador con los datos de su JSON.

		Args:
			piece_id: Identificador de la pieza (el de su fila).
			data: JSON de la pieza ya convertido en diccionario.

		Returns:
			El marcador.

		Raises:
			ValueError: Si falta algún dato obligatorio o alguno no es válido.
		"""
		reader = VisualizationPieceContentReader;
		# Lo que falta en el JSON toma el valor por defecto de la clase de dominio, el único sitio donde se define.
		default = BIMModelVisualizationMarkerPiece;
		anchor_id = reader.read_optional_int(piece_id, data, "anchor_id");
		if anchor_id is not None and anchor_id < default.ANCHOR_ID_MIN:
			raise ValueError(f"El dato 'anchor_id' de la pieza {piece_id} no puede ser menor que {default.ANCHOR_ID_MIN}: {anchor_id}");
		return BIMModelVisualizationMarkerPiece(
			id=piece_id,
			title=reader.read_text(piece_id, data, "title", default.title),
			layer_order=reader.read_non_negative_int(piece_id, data, "layer_order", default.layer_order),
			position=BIMModelPointContentMapper.from_data(piece_id, reader.read_object(piece_id, data, "position")),
			appearance=VisualizationPieceAppearanceContentMapper.from_data(piece_id, reader.read_object(piece_id, data, "appearance")),
			anchor_id=anchor_id,
			description=reader.read_text(piece_id, data, "description", default.description),
			dim_when_idle=reader.read_bool(piece_id, data, "dim_when_idle", default.dim_when_idle),
			highlight_on_select=reader.read_bool(piece_id, data, "highlight_on_select", default.highlight_on_select),
			icon=reader.read_choice(piece_id, data, "icon", default.icon, default.ICONS),
			link=reader.read_text(piece_id, data, "link", default.link),
			link_target=reader.read_choice(piece_id, data, "link_target", default.link_target, default.LINK_TARGETS),
			size=reader.read_range(piece_id, data, "size", default.size, default.SIZE_MIN, default.SIZE_MAX, False),
			text_color=reader.read_color(piece_id, data, "text_color", default.text_color),
			title_position=reader.read_choice(piece_id, data, "title_position", default.title_position, default.TITLE_POSITIONS),
		);

	# endregion PUBLIC STATIC METHODS

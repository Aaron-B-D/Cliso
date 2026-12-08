import json;
from typing import cast;

from app.adapters.outbound.persistence.piece_content.bim_model_visualization_marker_piece_content_mapper import (
	BIMModelVisualizationMarkerPieceContentMapper,
);
from app.adapters.outbound.persistence.piece_content.bim_model_visualization_polyline_piece_content_mapper import (
	BIMModelVisualizationPolylinePieceContentMapper,
);
from app.domain.models import (
	BIMModelVisualizationMarkerPiece,
	BIMModelVisualizationPolylinePiece,
	VisualizationPiece,
	VisualizationPieceType,
);


class VisualizationPieceContentMapper:
	"""Elige el mapper de cada tipo de pieza para convertir entre una pieza de dominio y los datos que se guardan de ella.

	Clase estática: no se instancia. De cada pieza se guardan tres datos: su tipo (`type`), la versión del formato de su
	contenido (`content_version`) y el contenido en JSON (`content`), que no lleva ni el `id` ni el tipo. El tipo decide
	a qué clase se convierte el contenido. Un tipo de pieza nuevo añade aquí una rama en cada método.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_content(piece: VisualizationPiece) -> str:
		"""Convierte una pieza de dominio en el JSON que se guarda.

		Args:
			piece: Pieza de dominio.

		Returns:
			El JSON con los datos propios del tipo de la pieza (no incluye ni el `id` ni el tipo).

		Raises:
			ValueError: Si el tipo de la pieza no está soportado.
		"""
		data: dict[str, object] = {};
		if isinstance(piece, BIMModelVisualizationMarkerPiece):
			data = BIMModelVisualizationMarkerPieceContentMapper.to_data(piece);
		elif isinstance(piece, BIMModelVisualizationPolylinePiece):
			data = BIMModelVisualizationPolylinePieceContentMapper.to_data(piece);
		else:
			raise ValueError(f"Tipo de pieza no soportado: '{piece.type}'");
		return json.dumps(data);

	@staticmethod
	def get_version(piece: VisualizationPiece) -> int:
		"""Devuelve la versión del formato del contenido con la que se guarda una pieza (la actual de su tipo).

		Args:
			piece: Pieza de dominio.

		Returns:
			La versión actual del formato del contenido de ese tipo de pieza.

		Raises:
			ValueError: Si el tipo de la pieza no está soportado.
		"""
		version: int;
		if isinstance(piece, BIMModelVisualizationMarkerPiece):
			version = BIMModelVisualizationMarkerPieceContentMapper.CURRENT_VERSION;
		elif isinstance(piece, BIMModelVisualizationPolylinePiece):
			version = BIMModelVisualizationPolylinePieceContentMapper.CURRENT_VERSION;
		else:
			raise ValueError(f"Tipo de pieza no soportado: '{piece.type}'");
		return version;

	@staticmethod
	def to_piece(piece_id: int, piece_type: str, content_version: int, content: str) -> VisualizationPiece:
		"""Convierte los datos guardados de una pieza en una pieza de dominio.

		Args:
			piece_id: Identificador de la pieza (el de su fila).
			piece_type: Tipo de la pieza (columna `type`).
			content_version: Versión del formato del contenido (columna `content_version`).
			content: JSON de la pieza.

		Returns:
			La pieza de dominio, de la clase que indica su tipo.

		Raises:
			ValueError: Si el tipo no está soportado, la versión del contenido no es la actual de ese tipo, el JSON no es
				válido o falta algún dato.
		"""
		result: VisualizationPiece;
		if piece_type == VisualizationPieceType.MARKER.value:
			data = VisualizationPieceContentMapper._read_data(
				piece_id, piece_type, content_version, BIMModelVisualizationMarkerPieceContentMapper.CURRENT_VERSION, content
			);
			result = BIMModelVisualizationMarkerPieceContentMapper.from_data(piece_id, data);
		elif piece_type == VisualizationPieceType.POLYLINE.value:
			data = VisualizationPieceContentMapper._read_data(
				piece_id, piece_type, content_version, BIMModelVisualizationPolylinePieceContentMapper.CURRENT_VERSION, content
			);
			result = BIMModelVisualizationPolylinePieceContentMapper.from_data(piece_id, data);
		else:
			raise ValueError(f"Tipo de pieza no soportado en la pieza {piece_id}: '{piece_type}'");
		return result;

	# endregion PUBLIC STATIC METHODS

	# region PRIVATE STATIC METHODS

	@staticmethod
	def _read_data(piece_id: int, piece_type: str, content_version: int, current_version: int, content: str) -> dict[str, object]:
		"""Comprueba la versión del contenido y lo convierte en un diccionario.

		Todavía no hay cambios de formato que convertir: solo se acepta la versión actual de cada tipo.

		Args:
			piece_id: Identificador de la pieza.
			piece_type: Tipo de la pieza.
			content_version: Versión del formato con que se guardó el contenido.
			current_version: Versión actual del formato de ese tipo.
			content: JSON de la pieza.

		Returns:
			Los datos del contenido.

		Raises:
			ValueError: Si la versión no es la actual o el JSON no es un objeto válido.
		"""
		if content_version != current_version:
			raise ValueError(
				f"La pieza {piece_id} ({piece_type}) está guardada con la versión {content_version} del contenido y solo se "
				f"puede leer la {current_version}"
			);
		parsed: object = json.loads(content);
		if not isinstance(parsed, dict):
			raise ValueError(f"El contenido de la pieza {piece_id} no es un objeto JSON");
		return cast(dict[str, object], parsed);

	# endregion PRIVATE STATIC METHODS

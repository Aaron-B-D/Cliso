from app.adapters.outbound.persistence.piece_content.visualization_piece_content_reader import VisualizationPieceContentReader;
from app.domain.models import VisualizationPieceAppearance;


class VisualizationPieceAppearanceContentMapper:
	"""Convierte, campo a campo, entre la apariencia de una pieza de dominio y su objeto del JSON guardado.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_data(appearance: VisualizationPieceAppearance) -> dict[str, object]:
		"""Convierte una apariencia de dominio en su objeto del JSON.

		Args:
			appearance: Apariencia de dominio.

		Returns:
			El objeto de la apariencia, listo para serializar.
		"""
		return {
			"color": appearance.color,
			"opacity": appearance.opacity,
			"visible_through_model": appearance.visible_through_model,
		};

	@staticmethod
	def from_data(piece_id: int, data: dict[str, object]) -> VisualizationPieceAppearance:
		"""Construye una apariencia con su objeto del JSON.

		Args:
			piece_id: Identificador de la pieza a la que pertenece, para el mensaje de error.
			data: Objeto de la apariencia ya convertido en diccionario.

		Returns:
			La apariencia de dominio.

		Raises:
			ValueError: Si algún dato no es válido o está fuera de rango.
		"""
		# Lo que falta en el JSON toma el valor por defecto de la apariencia de dominio, el único sitio donde se define.
		default = VisualizationPieceAppearance();
		return VisualizationPieceAppearance(
			color=VisualizationPieceContentReader.read_color(piece_id, data, "color", default.color),
			opacity=VisualizationPieceContentReader.read_range(piece_id, data, "opacity", default.opacity, VisualizationPieceAppearance.OPACITY_MIN, VisualizationPieceAppearance.OPACITY_MAX, True),
			visible_through_model=VisualizationPieceContentReader.read_bool(piece_id, data, "visible_through_model", default.visible_through_model),
		);

	# endregion PUBLIC STATIC METHODS

from app.domain.models import BIMModelPoint, BIMModelVisualizationMarkerPiece, VisualizationPieceAppearance;


class MarkerPieceBuilder:
	"""Fábrica de piezas marcador de ejemplo para las pruebas, con valores por defecto válidos.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def build(
		id: int | None = None, x: float = 1.0, y: float = 2.0, z: float = 3.0, color: str = "#FF0000"
	) -> BIMModelVisualizationMarkerPiece:
		"""Crea un marcador de ejemplo.

		Args:
			id: Identificador (None si no se ha guardado).
			x: Coordenada X.
			y: Coordenada Y.
			z: Coordenada Z.
			color: Color en hexadecimal (`#RRGGBB`).

		Returns:
			La pieza marcador.
		"""
		return BIMModelVisualizationMarkerPiece(
			id=id, position=BIMModelPoint(x=x, y=y, z=z), appearance=VisualizationPieceAppearance(color=color)
		);

	@staticmethod
	def build_full() -> BIMModelVisualizationMarkerPiece:
		"""Crea un marcador con TODOS los datos distintos de su valor por defecto, para comprobar que ninguno se pierde al convertirlo.

		Si se añade un campo con valor por defecto al marcador, hay que darle aquí un valor distinto del defecto
		(`test_visualization_piece_type_sync` lo comprueba).

		Returns:
			La pieza marcador, sin `id`.
		"""
		return BIMModelVisualizationMarkerPiece(
			layer_order=3,
			title="Título",
			position=BIMModelPoint(x=1.5, y=-2.5, z=3.5),
			appearance=VisualizationPieceAppearance(color="#123456", opacity=0.5, visible_through_model=False),
			anchor_id=42,
			description="Descripción",
			dim_when_idle=True,
			highlight_on_select=True,
			icon="FLAG",
			link="https://ejemplo.org",
			link_target="CURRENT_TAB",
			size=2.0,
			text_color="#000000",
			title_position="ABOVE",
		);

	# endregion PUBLIC STATIC METHODS

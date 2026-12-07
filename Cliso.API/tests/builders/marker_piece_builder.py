from app.domain.models import BIMModelVisualizationMarkerPiece;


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
		return BIMModelVisualizationMarkerPiece(id=id, x=x, y=y, z=z, color=color);

	# endregion PUBLIC STATIC METHODS

from app.domain.models import BIMModelNamedPoint, BIMModelVisualizationPolylinePiece, VisualizationPieceAppearance;


class PolylinePieceBuilder:
	"""Fábrica de piezas multilínea de ejemplo para las pruebas, con valores por defecto válidos.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def build(
		id: int | None = None, points: list[BIMModelNamedPoint] | None = None, color: str = "#FF0000"
	) -> BIMModelVisualizationPolylinePiece:
		"""Crea una multilínea de ejemplo.

		Args:
			id: Identificador (None si no se ha guardado).
			points: Puntos de la línea. Si es None, dos puntos de ejemplo.
			color: Color en hexadecimal (`#RRGGBB`).

		Returns:
			La pieza multilínea.
		"""
		line_points: list[BIMModelNamedPoint];
		if points is None:
			line_points = [BIMModelNamedPoint(x=0.0, y=0.0, z=0.0), BIMModelNamedPoint(x=1.0, y=2.0, z=3.0)];
		else:
			line_points = points;
		return BIMModelVisualizationPolylinePiece(
			id=id, points=line_points, appearance=VisualizationPieceAppearance(color=color)
		);

	@staticmethod
	def build_full() -> BIMModelVisualizationPolylinePiece:
		"""Crea una multilínea con TODOS los datos distintos de su valor por defecto, para comprobar que ninguno se pierde al convertirla.

		Si se añade un campo con valor por defecto a la multilínea, hay que darle aquí un valor distinto del defecto
		(`test_visualization_piece_type_sync` lo comprueba).

		Returns:
			La pieza multilínea, sin `id`.
		"""
		return BIMModelVisualizationPolylinePiece(
			layer_order=3,
			points=[
				BIMModelNamedPoint(x=1.0, y=-2.0, z=3.25, name="Puerta", description="Entrada principal"),
				BIMModelNamedPoint(x=0.0, y=0.0, z=0.0, name="Pasillo"),
				BIMModelNamedPoint(x=9.0, y=8.0, z=7.0),
			],
			title="Ruta",
			appearance=VisualizationPieceAppearance(color="#123456", opacity=0.5, visible_through_model=False),
			description="Recorrido de evacuación",
			width=2.5,
		);

	# endregion PUBLIC STATIC METHODS

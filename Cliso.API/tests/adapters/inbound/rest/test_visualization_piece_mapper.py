import unittest;

from app.adapters.inbound.rest import (
	BIMModelNamedPointDto,
	BIMModelVisualizationMarkerPieceDto,
	BIMModelVisualizationPolylinePieceDto,
	VisualizationPieceMapper,
);
from app.domain.models import (
	BIMModelNamedPoint,
	BIMModelVisualizationMarkerPiece,
	BIMModelVisualizationPolylinePiece,
	VisualizationPiece,
	VisualizationPieceType,
);
from tests.builders import MarkerPieceBuilder, PolylinePieceBuilder;


class TestVisualizationPieceMapper(unittest.TestCase):
	"""Pruebas de la conversión entre las piezas de dominio y sus DTOs."""

	# region PUBLIC METHODS

	def test_to_dto_copies_every_field(self) -> None:
		"""Una pieza marcador se convierte copiando id, coordenadas y color."""
		piece = MarkerPieceBuilder.build(id=3, x=1.5, y=-2.5, z=10.0, color="#00FF00");

		dto = VisualizationPieceMapper.to_dto(piece);

		assert isinstance(dto, BIMModelVisualizationMarkerPieceDto);
		self.assertEqual(3, dto.id);
		self.assertEqual("MARKER", dto.type);
		self.assertEqual(1.5, dto.x);
		self.assertEqual(-2.5, dto.y);
		self.assertEqual(10.0, dto.z);
		self.assertEqual("#00FF00", dto.color);

	def test_to_dto_of_unsupported_piece_raises_value_error(self) -> None:
		"""Una pieza que no es un marcador (tipo no soportado) lanza ValueError."""
		piece = VisualizationPiece(id=1, type=VisualizationPieceType.MARKER);

		with self.assertRaises(ValueError) as context:
			VisualizationPieceMapper.to_dto(piece);

		self.assertIn("no soportado", str(context.exception));

	def test_to_domain_copies_fields(self) -> None:
		"""Un DTO se convierte en un marcador de dominio con las mismas coordenadas y color."""
		dto = BIMModelVisualizationMarkerPieceDto(x=1.0, y=2.0, z=3.0, color="#0000FF");

		piece = VisualizationPieceMapper.to_domain(dto);

		self.assertIsInstance(piece, BIMModelVisualizationMarkerPiece);
		if isinstance(piece, BIMModelVisualizationMarkerPiece):
			self.assertEqual(1.0, piece.x);
			self.assertEqual(2.0, piece.y);
			self.assertEqual(3.0, piece.z);
			self.assertEqual("#0000FF", piece.color);
			self.assertEqual(VisualizationPieceType.MARKER, piece.type);
		else:
			self.fail("La pieza de dominio no es un marcador");

	def test_to_domain_ignores_the_dto_id(self) -> None:
		"""El id que mande el cliente se ignora: lo asigna el sistema al guardar."""
		dto = BIMModelVisualizationMarkerPieceDto(id=77, x=0.0, y=0.0, z=0.0);

		piece = VisualizationPieceMapper.to_domain(dto);

		self.assertIsNone(piece.id);

	def test_to_domain_uses_default_color(self) -> None:
		"""Si el DTO no trae color, la pieza lleva el rojo por defecto."""
		dto = BIMModelVisualizationMarkerPieceDto(x=0.0, y=0.0, z=0.0);

		piece = VisualizationPieceMapper.to_domain(dto);

		if isinstance(piece, BIMModelVisualizationMarkerPiece):
			self.assertEqual("#FF0000", piece.color);
		else:
			self.fail("La pieza de dominio no es un marcador");

	def test_to_dto_of_a_polyline_copies_every_field_and_keeps_the_point_order(self) -> None:
		"""Una multilínea se convierte copiando id, puntos (en su orden) y datos de aspecto."""
		piece = BIMModelVisualizationPolylinePiece(
			id=4,
			points=[BIMModelNamedPoint(x=1.0, y=2.0, z=3.0), BIMModelNamedPoint(x=-4.0, y=5.5, z=6.0), BIMModelNamedPoint(x=0.0, y=0.0, z=9.0)],
			color="#00FF00",
			opacity=0.5,
			title="Ruta",
			visible_through_model=False,
			width=2.5,
		);

		dto = VisualizationPieceMapper.to_dto(piece);

		assert isinstance(dto, BIMModelVisualizationPolylinePieceDto);
		self.assertEqual(4, dto.id);
		self.assertEqual("POLYLINE", dto.type);
		self.assertEqual([(1.0, 2.0, 3.0), (-4.0, 5.5, 6.0), (0.0, 0.0, 9.0)], [(p.x, p.y, p.z) for p in dto.points]);
		self.assertEqual("#00FF00", dto.color);
		self.assertEqual(0.5, dto.opacity);
		self.assertEqual("Ruta", dto.title);
		self.assertFalse(dto.visible_through_model);
		self.assertEqual(2.5, dto.width);

	def test_to_domain_of_a_polyline_dto_copies_fields_and_ignores_the_id(self) -> None:
		"""Un DTO de multilínea se convierte en una multilínea de dominio, sin `id`, con los mismos puntos y datos."""
		dto = BIMModelVisualizationPolylinePieceDto(
			id=77,
			points=[BIMModelNamedPointDto(x=1.0, y=2.0, z=3.0), BIMModelNamedPointDto(x=4.0, y=5.0, z=6.0)],
			color="#0000FF",
			opacity=0.25,
			title="Recorrido",
			visible_through_model=False,
			width=3.0,
		);

		piece = VisualizationPieceMapper.to_domain(dto);

		assert isinstance(piece, BIMModelVisualizationPolylinePiece);
		self.assertIsNone(piece.id);
		self.assertEqual(VisualizationPieceType.POLYLINE, piece.type);
		self.assertEqual([BIMModelNamedPoint(x=1.0, y=2.0, z=3.0), BIMModelNamedPoint(x=4.0, y=5.0, z=6.0)], piece.points);
		self.assertEqual("#0000FF", piece.color);
		self.assertEqual(0.25, piece.opacity);
		self.assertEqual("Recorrido", piece.title);
		self.assertFalse(piece.visible_through_model);
		self.assertEqual(3.0, piece.width);

	def test_a_polyline_survives_to_dto_and_back(self) -> None:
		"""Ida y vuelta de una multilínea: la pieza resultante es igual a la original (salvo el `id`, que se descarta)."""
		original = PolylinePieceBuilder.build(id=None, color="#123456");

		result = VisualizationPieceMapper.to_domain(VisualizationPieceMapper.to_dto(original));

		self.assertEqual(original, result);

	# endregion PUBLIC METHODS

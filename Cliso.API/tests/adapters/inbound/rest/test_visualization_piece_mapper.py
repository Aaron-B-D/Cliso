import unittest;

from app.adapters.inbound.rest import (
	BIMModelNamedPointDto,
	BIMModelPointDto,
	BIMModelVisualizationMarkerPieceDto,
	BIMModelVisualizationPolylinePieceDto,
	VisualizationPieceAppearanceDto,
	VisualizationPieceMapper,
);
from app.domain.models import (
	BIMModelNamedPoint,
	BIMModelVisualizationMarkerPiece,
	BIMModelVisualizationPolylinePiece,
	VisualizationPiece,
	VisualizationPieceAppearance,
	VisualizationPieceType,
);
from tests.builders import MarkerPieceBuilder, PolylinePieceBuilder;


class TestVisualizationPieceMapper(unittest.TestCase):
	"""Pruebas de la conversión entre las piezas de dominio y sus DTOs, que elige el mapper de cada tipo."""

	# region PUBLIC METHODS

	def test_to_dto_copies_every_field(self) -> None:
		"""Una pieza marcador se convierte copiando id, posición y apariencia."""
		piece = MarkerPieceBuilder.build(id=3, x=1.5, y=-2.5, z=10.0, color="#00FF00");

		dto = VisualizationPieceMapper.to_dto(piece);

		assert isinstance(dto, BIMModelVisualizationMarkerPieceDto);
		self.assertEqual(3, dto.id);
		self.assertEqual("MARKER", dto.type);
		self.assertEqual(1.5, dto.position.x);
		self.assertEqual(-2.5, dto.position.y);
		self.assertEqual(10.0, dto.position.z);
		self.assertEqual("#00FF00", dto.appearance.color);

	def test_to_dto_of_unsupported_piece_raises_value_error(self) -> None:
		"""Una pieza que no es de ningún tipo soportado lanza ValueError."""
		piece = VisualizationPiece(id=1, type=VisualizationPieceType.MARKER);

		with self.assertRaises(ValueError) as context:
			VisualizationPieceMapper.to_dto(piece);

		self.assertIn("no soportado", str(context.exception));

	def test_to_domain_copies_fields(self) -> None:
		"""Un DTO se convierte en un marcador de dominio con la misma posición y apariencia."""
		dto = BIMModelVisualizationMarkerPieceDto(
			position=BIMModelPointDto(x=1.0, y=2.0, z=3.0), appearance=VisualizationPieceAppearanceDto(color="#0000FF")
		);

		piece = VisualizationPieceMapper.to_domain(dto);

		assert isinstance(piece, BIMModelVisualizationMarkerPiece);
		self.assertEqual((1.0, 2.0, 3.0), (piece.position.x, piece.position.y, piece.position.z));
		self.assertEqual("#0000FF", piece.appearance.color);
		self.assertEqual(VisualizationPieceType.MARKER, piece.type);

	def test_to_domain_ignores_the_dto_id(self) -> None:
		"""El id que mande el cliente se ignora: lo asigna el sistema al guardar."""
		dto = BIMModelVisualizationMarkerPieceDto(id=77, position=BIMModelPointDto(x=0.0, y=0.0, z=0.0));

		piece = VisualizationPieceMapper.to_domain(dto);

		self.assertIsNone(piece.id);

	def test_to_domain_uses_the_default_appearance(self) -> None:
		"""Si el DTO no trae apariencia, la pieza lleva la de por defecto."""
		dto = BIMModelVisualizationMarkerPieceDto(position=BIMModelPointDto(x=0.0, y=0.0, z=0.0));

		piece = VisualizationPieceMapper.to_domain(dto);

		assert isinstance(piece, BIMModelVisualizationMarkerPiece);
		self.assertEqual(VisualizationPieceAppearance(), piece.appearance);

	def test_to_dto_of_a_polyline_copies_every_field_and_keeps_the_point_order(self) -> None:
		"""Una multilínea se convierte copiando id, título, puntos (en su orden) y apariencia."""
		piece = BIMModelVisualizationPolylinePiece(
			id=4,
			points=[BIMModelNamedPoint(x=1.0, y=2.0, z=3.0), BIMModelNamedPoint(x=-4.0, y=5.5, z=6.0), BIMModelNamedPoint(x=0.0, y=0.0, z=9.0)],
			appearance=VisualizationPieceAppearance(color="#00FF00", opacity=0.5, visible_through_model=False),
			title="Ruta",
			width=2.5,
		);

		dto = VisualizationPieceMapper.to_dto(piece);

		assert isinstance(dto, BIMModelVisualizationPolylinePieceDto);
		self.assertEqual(4, dto.id);
		self.assertEqual("POLYLINE", dto.type);
		self.assertEqual([(1.0, 2.0, 3.0), (-4.0, 5.5, 6.0), (0.0, 0.0, 9.0)], [(p.x, p.y, p.z) for p in dto.points]);
		self.assertEqual("#00FF00", dto.appearance.color);
		self.assertEqual(0.5, dto.appearance.opacity);
		self.assertEqual("Ruta", dto.title);
		self.assertFalse(dto.appearance.visible_through_model);
		self.assertEqual(2.5, dto.width);

	def test_to_domain_of_a_polyline_dto_copies_fields_and_ignores_the_id(self) -> None:
		"""Un DTO de multilínea se convierte en una multilínea de dominio, sin `id`, con los mismos puntos y datos."""
		dto = BIMModelVisualizationPolylinePieceDto(
			id=77,
			points=[BIMModelNamedPointDto(x=1.0, y=2.0, z=3.0), BIMModelNamedPointDto(x=4.0, y=5.0, z=6.0)],
			appearance=VisualizationPieceAppearanceDto(color="#0000FF", opacity=0.25, visible_through_model=False),
			title="Recorrido",
			width=3.0,
		);

		piece = VisualizationPieceMapper.to_domain(dto);

		assert isinstance(piece, BIMModelVisualizationPolylinePiece);
		self.assertIsNone(piece.id);
		self.assertEqual(VisualizationPieceType.POLYLINE, piece.type);
		self.assertEqual([BIMModelNamedPoint(x=1.0, y=2.0, z=3.0), BIMModelNamedPoint(x=4.0, y=5.0, z=6.0)], piece.points);
		self.assertEqual(VisualizationPieceAppearance(color="#0000FF", opacity=0.25, visible_through_model=False), piece.appearance);
		self.assertEqual("Recorrido", piece.title);
		self.assertEqual(3.0, piece.width);

	def test_a_polyline_survives_to_dto_and_back(self) -> None:
		"""Ida y vuelta de una multilínea: la pieza resultante es igual a la original (salvo el `id`, que se descarta)."""
		original = PolylinePieceBuilder.build(id=None, color="#123456");

		result = VisualizationPieceMapper.to_domain(VisualizationPieceMapper.to_dto(original));

		self.assertEqual(original, result);

	# endregion PUBLIC METHODS

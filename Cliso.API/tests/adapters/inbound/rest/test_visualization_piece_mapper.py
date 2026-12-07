import unittest;

from app.adapters.inbound.rest import BIMModelVisualizationMarkerPieceDto, VisualizationPieceMapper;
from app.domain.models import BIMModelVisualizationMarkerPiece, VisualizationPiece, VisualizationPieceType;
from tests.builders import MarkerPieceBuilder;


class TestVisualizationPieceMapper(unittest.TestCase):
	"""Pruebas de la conversión entre las piezas de dominio y sus DTOs."""

	# region PUBLIC METHODS

	def test_to_dto_copies_every_field(self) -> None:
		"""Una pieza marcador se convierte copiando id, coordenadas y color."""
		piece = MarkerPieceBuilder.build(id=3, x=1.5, y=-2.5, z=10.0, color="#00FF00");

		dto = VisualizationPieceMapper.to_dto(piece);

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

	# endregion PUBLIC METHODS

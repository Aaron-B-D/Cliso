import unittest;

from app.domain.models import BIMModelVisualizationMarkerPiece, Visualization, VisualizationPiece, VisualizationPieceType;


class TestVisualization(unittest.TestCase):
	"""Pruebas de los valores por defecto de una visualización y de sus piezas."""

	def test_defaults(self) -> None:
		"""Una visualización nueva es privada, activa, sin id y sin piezas cargadas."""
		visualization = Visualization(user_id=1, bim_model_id=2, name="Vista");

		self.assertIsNone(visualization.id);
		self.assertFalse(visualization.is_public);
		self.assertTrue(visualization.active);
		self.assertIsNone(visualization.update_date);
		self.assertIsNone(visualization.pieces);
		self.assertEqual(visualization.description, "");
		self.assertEqual(visualization.observations, "");

	def test_none_pieces_differs_from_empty_pieces(self) -> None:
		"""Una lista vacía de piezas (sin piezas) no es lo mismo que None (no cargadas)."""
		not_loaded = Visualization(user_id=1, bim_model_id=2, name="A");
		empty = Visualization(user_id=1, bim_model_id=2, name="B", pieces=[]);

		self.assertIsNone(not_loaded.pieces);
		self.assertEqual(empty.pieces, []);

	def test_pieces_keep_their_order(self) -> None:
		"""Las piezas se conservan en el orden en que se indican."""
		first = BIMModelVisualizationMarkerPiece(x=1.0, y=1.0, z=1.0);
		second = BIMModelVisualizationMarkerPiece(x=2.0, y=2.0, z=2.0);
		pieces: list[VisualizationPiece] = [first, second];

		visualization = Visualization(user_id=1, bim_model_id=2, name="Vista", pieces=pieces);

		self.assertIs(visualization.pieces[0] if visualization.pieces else None, first);
		self.assertIs(visualization.pieces[1] if visualization.pieces else None, second);

	def test_marker_piece_defaults(self) -> None:
		"""Una pieza marcador es de tipo marcador, de color rojo por defecto y sin id."""
		piece = BIMModelVisualizationMarkerPiece(x=1.5, y=2.5, z=3.5);

		self.assertEqual(piece.type, VisualizationPieceType.MARKER);
		self.assertEqual(piece.color, "#FF0000");
		self.assertIsNone(piece.id);
		self.assertEqual((piece.x, piece.y, piece.z), (1.5, 2.5, 3.5));

	def test_marker_piece_is_a_visualization_piece(self) -> None:
		"""La pieza marcador es una especialización de VisualizationPiece."""
		piece = BIMModelVisualizationMarkerPiece(x=0.0, y=0.0, z=0.0, color="#00FF00");

		self.assertIsInstance(piece, VisualizationPiece);
		self.assertEqual(piece.color, "#00FF00");


if __name__ == "__main__":
	unittest.main();

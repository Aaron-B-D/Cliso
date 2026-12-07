import json;
import unittest;

from app.adapters.outbound.persistence import VisualizationPieceContentMapper;
from app.domain.models import BIMModelVisualizationMarkerPiece, VisualizationPiece, VisualizationPieceType;
from tests.builders import MarkerPieceBuilder;


class TestVisualizationPieceContentMapper(unittest.TestCase):
	"""Pruebas de `VisualizationPieceContentMapper`: pieza de dominio <-> JSON de la columna `content`."""

	# region TESTS: TO CONTENT

	def test_to_content_writes_the_type_and_every_field_but_not_the_id(self) -> None:
		"""`to_content` escribe el tipo y los datos del marcador, sin el `id`."""
		piece = MarkerPieceBuilder.build(id=5, x=1.5, y=2.5, z=3.5, color="#00FF00");

		data = json.loads(VisualizationPieceContentMapper.to_content(piece));

		self.assertEqual("MARKER", data["type"]);
		self.assertEqual(1.5, data["x"]);
		self.assertEqual(2.5, data["y"]);
		self.assertEqual(3.5, data["z"]);
		self.assertEqual("#00FF00", data["color"]);
		self.assertNotIn("id", data);
		self.assertEqual(18, len(data));

	def test_to_content_raises_for_an_unsupported_piece_type(self) -> None:
		"""Una pieza que no es un marcador lanza `ValueError`."""
		piece = VisualizationPiece(type=VisualizationPieceType.MARKER);

		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_content(piece);

	# endregion TESTS: TO CONTENT

	# region TESTS: ROUND TRIP

	def test_round_trip_keeps_every_field(self) -> None:
		"""Ida y vuelta: la pieza resultante tiene los mismos datos, con el `id` que se pasa."""
		original = BIMModelVisualizationMarkerPiece(
			id=None,
			x=1.0,
			y=-2.0,
			z=3.25,
			color="#ABCDEF",
			anchor_id=42,
			description="Descripción",
			dim_when_idle=True,
			highlight_on_select=True,
			icon="FLAG",
			link="https://ejemplo.org",
			link_target="CURRENT_TAB",
			opacity=0.5,
			size=2.0,
			text_color="#000000",
			title="Título",
			title_position="ABOVE",
			visible_through_model=False,
		);

		content = VisualizationPieceContentMapper.to_content(original);
		result = VisualizationPieceContentMapper.to_piece(7, content);

		assert isinstance(result, BIMModelVisualizationMarkerPiece);
		original.id = 7;
		self.assertEqual(original, result);

	# endregion TESTS: ROUND TRIP

	# region TESTS: TO PIECE DEFAULTS

	def test_to_piece_applies_defaults_to_missing_optional_data(self) -> None:
		"""Un JSON antiguo, solo con tipo y coordenadas y color, se lee con los valores por defecto."""
		content = json.dumps({"type": "MARKER", "x": 1, "y": 2, "z": 3, "color": "#112233"});

		piece = VisualizationPieceContentMapper.to_piece(3, content);

		assert isinstance(piece, BIMModelVisualizationMarkerPiece);
		self.assertEqual(3, piece.id);
		self.assertEqual(1.0, piece.x);
		self.assertIsNone(piece.anchor_id);
		self.assertEqual("", piece.description);
		self.assertEqual("PIN", piece.icon);
		self.assertEqual("NEW_WINDOW", piece.link_target);
		self.assertEqual(1.0, piece.opacity);
		self.assertEqual(1.0, piece.size);
		self.assertEqual("#FFFFFF", piece.text_color);
		self.assertEqual("BELOW", piece.title_position);
		self.assertTrue(piece.visible_through_model);
		self.assertFalse(piece.dim_when_idle);

	# endregion TESTS: TO PIECE DEFAULTS

	# region TESTS: TO PIECE INVALID CONTENT

	def test_to_piece_raises_if_the_content_is_not_json(self) -> None:
		"""Un texto que no es JSON lanza `ValueError` (`JSONDecodeError` lo es)."""
		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_piece(1, "esto no es json");

	def test_to_piece_raises_if_the_json_is_not_an_object(self) -> None:
		"""Un JSON que no es un objeto lanza `ValueError`."""
		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_piece(1, "[1, 2, 3]");

	def test_to_piece_raises_if_the_type_is_missing_or_unsupported(self) -> None:
		"""Sin tipo, o con un tipo desconocido, lanza `ValueError`."""
		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_piece(1, json.dumps({"x": 1, "y": 2, "z": 3, "color": "#FFFFFF"}));
		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_piece(
				1, json.dumps({"type": "OTRO", "x": 1, "y": 2, "z": 3, "color": "#FFFFFF"})
			);

	def test_to_piece_raises_if_a_required_coordinate_is_missing_or_not_a_number(self) -> None:
		"""Una coordenada que falta, es un texto o es un booleano lanza `ValueError`."""
		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_piece(1, json.dumps({"type": "MARKER", "y": 2, "z": 3, "color": "#FFFFFF"}));
		with self.assertRaises(ValueError):
			self._to_piece_with({"x": "uno"});
		with self.assertRaises(ValueError):
			self._to_piece_with({"x": True});

	def test_to_piece_raises_if_the_color_is_missing_or_not_a_valid_hex_color(self) -> None:
		"""Un `color` que falta, no es texto o no es `#RRGGBB`, o un `text_color` que no es `#RRGGBB`, lanza `ValueError`."""
		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_piece(1, json.dumps({"type": "MARKER", "x": 1, "y": 2, "z": 3}));
		with self.assertRaises(ValueError):
			self._to_piece_with({"color": 5});
		with self.assertRaises(ValueError):
			self._to_piece_with({"color": "rojo"});
		with self.assertRaises(ValueError):
			self._to_piece_with({"color": "#12345"});
		with self.assertRaises(ValueError):
			self._to_piece_with({"color": "#GGGGGG"});
		with self.assertRaises(ValueError):
			self._to_piece_with({"text_color": "#FFF"});
		with self.assertRaises(ValueError):
			self._to_piece_with({"text_color": "#GGGGGG"});

	def test_to_piece_accepts_a_valid_color_in_any_case(self) -> None:
		"""Un `color` `#RRGGBB` válido, en mayúsculas o minúsculas, se lee tal cual."""
		upper = self._to_piece_with({"color": "#ABCDEF"});
		lower = self._to_piece_with({"color": "#abcdef"});

		assert isinstance(upper, BIMModelVisualizationMarkerPiece);
		assert isinstance(lower, BIMModelVisualizationMarkerPiece);
		self.assertEqual("#ABCDEF", upper.color);
		self.assertEqual("#abcdef", lower.color);

	def test_to_piece_raises_if_a_value_is_out_of_range(self) -> None:
		"""Opacidad fuera de [0, 1] o tamaño fuera de (0, 10] lanza `ValueError`."""
		with self.assertRaises(ValueError):
			self._to_piece_with({"opacity": -0.1});
		with self.assertRaises(ValueError):
			self._to_piece_with({"opacity": 1.5});
		with self.assertRaises(ValueError):
			self._to_piece_with({"size": 0});
		with self.assertRaises(ValueError):
			self._to_piece_with({"size": 11});

	def test_to_piece_accepts_the_range_limits(self) -> None:
		"""El máximo es válido en opacidad (1) y tamaño (10)."""
		piece = self._to_piece_with({"opacity": 1, "size": 10});

		assert isinstance(piece, BIMModelVisualizationMarkerPiece);
		self.assertEqual(1.0, piece.opacity);
		self.assertEqual(10.0, piece.size);

	def test_to_piece_raises_if_a_choice_is_not_allowed(self) -> None:
		"""Icono, destino del enlace o posición del título no permitidos lanzan `ValueError`."""
		with self.assertRaises(ValueError):
			self._to_piece_with({"icon": "STAR"});
		with self.assertRaises(ValueError):
			self._to_piece_with({"link_target": "POPUP"});
		with self.assertRaises(ValueError):
			self._to_piece_with({"title_position": "LEFT"});

	def test_to_piece_raises_if_a_boolean_text_or_anchor_has_the_wrong_type(self) -> None:
		"""Un booleano, un texto o un `anchor_id` con tipo equivocado lanzan `ValueError`."""
		with self.assertRaises(ValueError):
			self._to_piece_with({"dim_when_idle": "sí"});
		with self.assertRaises(ValueError):
			self._to_piece_with({"title": 5});
		with self.assertRaises(ValueError):
			self._to_piece_with({"anchor_id": "x"});
		with self.assertRaises(ValueError):
			self._to_piece_with({"anchor_id": True});

	# endregion TESTS: TO PIECE INVALID CONTENT

	# region PRIVATE METHODS

	def _to_piece_with(self, changes: dict[str, object]) -> VisualizationPiece:
		"""Convierte un JSON de marcador válido al que se le han cambiado los datos indicados."""
		data: dict[str, object] = {"type": "MARKER", "x": 1, "y": 2, "z": 3, "color": "#FFFFFF"};
		for key in changes:
			data[key] = changes[key];
		return VisualizationPieceContentMapper.to_piece(1, json.dumps(data));

	# endregion PRIVATE METHODS

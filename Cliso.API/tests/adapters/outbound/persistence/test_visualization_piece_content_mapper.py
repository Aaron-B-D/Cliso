import json;
import unittest;

from app.adapters.outbound.persistence import VisualizationPieceContentMapper;
from app.domain.models import (
	BIMModelNamedPoint,
	BIMModelPoint,
	BIMModelVisualizationMarkerPiece,
	BIMModelVisualizationPolylinePiece,
	VisualizationPiece,
	VisualizationPieceAppearance,
	VisualizationPieceType,
);
from tests.builders import MarkerPieceBuilder;


class TestVisualizationPieceContentMapper(unittest.TestCase):
	"""Pruebas de `VisualizationPieceContentMapper`: pieza de dominio <-> tipo, versión y JSON de la fila de la pieza."""

	# region TESTS: TO CONTENT

	def test_to_content_writes_every_field_but_neither_the_id_nor_the_type(self) -> None:
		"""`to_content` escribe los datos del marcador (posición y apariencia como objetos), sin el `id` ni el tipo."""
		piece = MarkerPieceBuilder.build(id=5, x=1.5, y=2.5, z=3.5, color="#00FF00");

		data = json.loads(VisualizationPieceContentMapper.to_content(piece));

		self.assertEqual({"x": 1.5, "y": 2.5, "z": 3.5}, data["position"]);
		self.assertEqual({"color": "#00FF00", "opacity": 1.0, "visible_through_model": True}, data["appearance"]);
		self.assertNotIn("id", data);
		self.assertNotIn("type", data);
		self.assertNotIn("x", data);
		self.assertNotIn("color", data);
		self.assertEqual(0, data["layer_order"]);
		self.assertEqual(14, len(data));

	def test_get_version_is_the_current_version_of_each_type(self) -> None:
		"""`get_version` devuelve la versión actual del formato del contenido de cada tipo (hoy, la 1)."""
		marker = MarkerPieceBuilder.build();
		polyline = BIMModelVisualizationPolylinePiece(id=None, points=[]);

		self.assertEqual(1, VisualizationPieceContentMapper.get_version(marker));
		self.assertEqual(1, VisualizationPieceContentMapper.get_version(polyline));

	def test_get_version_raises_for_an_unsupported_piece_type(self) -> None:
		"""Una pieza que no es de ninguna clase soportada lanza `ValueError`."""
		piece = VisualizationPiece(type=VisualizationPieceType.MARKER);

		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.get_version(piece);

	def test_to_content_raises_for_an_unsupported_piece_type(self) -> None:
		"""Una pieza que no es de ninguna clase soportada lanza `ValueError`."""
		piece = VisualizationPiece(type=VisualizationPieceType.MARKER);

		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_content(piece);

	# endregion TESTS: TO CONTENT

	# region TESTS: ROUND TRIP

	def test_round_trip_keeps_every_field(self) -> None:
		"""Ida y vuelta: la pieza resultante tiene los mismos datos, con el `id` que se pasa."""
		original = BIMModelVisualizationMarkerPiece(
			id=None,
			title="Título",
			position=BIMModelPoint(x=1.0, y=-2.0, z=3.25),
			appearance=VisualizationPieceAppearance(color="#ABCDEF", opacity=0.5, visible_through_model=False),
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

		content = VisualizationPieceContentMapper.to_content(original);
		result = VisualizationPieceContentMapper.to_piece(
			7, original.type.value, VisualizationPieceContentMapper.get_version(original), content
		);

		assert isinstance(result, BIMModelVisualizationMarkerPiece);
		original.id = 7;
		self.assertEqual(original, result);

	# endregion TESTS: ROUND TRIP

	# region TESTS: TO PIECE DEFAULTS

	def test_to_piece_applies_defaults_to_missing_optional_data(self) -> None:
		"""Un JSON solo con posición y apariencia vacía se lee con los valores por defecto."""
		piece = self._marker_with({});

		assert isinstance(piece, BIMModelVisualizationMarkerPiece);
		self.assertEqual(1, piece.id);
		self.assertEqual(1.0, piece.position.x);
		self.assertEqual(VisualizationPieceAppearance(), piece.appearance);
		self.assertEqual("", piece.title);
		self.assertIsNone(piece.anchor_id);
		self.assertEqual("", piece.description);
		self.assertEqual("PIN", piece.icon);
		self.assertEqual("NEW_WINDOW", piece.link_target);
		self.assertEqual(1.0, piece.size);
		self.assertEqual("#FFFFFF", piece.text_color);
		self.assertEqual("BELOW", piece.title_position);
		self.assertFalse(piece.dim_when_idle);

	# endregion TESTS: TO PIECE DEFAULTS

	# region TESTS: TO PIECE INVALID CONTENT

	def test_to_piece_raises_if_the_content_is_not_json(self) -> None:
		"""Un texto que no es JSON lanza `ValueError` (`JSONDecodeError` lo es)."""
		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_piece(1, "MARKER", 1, "esto no es json");

	def test_to_piece_raises_if_the_json_is_not_an_object(self) -> None:
		"""Un JSON que no es un objeto lanza `ValueError`."""
		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_piece(1, "MARKER", 1, "[1, 2, 3]");

	def test_to_piece_raises_if_the_type_is_unsupported(self) -> None:
		"""Con un tipo desconocido o vacío, lanza `ValueError`."""
		content = json.dumps({"position": {"x": 1, "y": 2, "z": 3}, "appearance": {}});

		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_piece(1, "OTRO", 1, content);
		with self.assertRaises(ValueError):
			VisualizationPieceContentMapper.to_piece(1, "", 1, content);

	def test_to_piece_raises_if_the_content_version_is_not_the_current_one(self) -> None:
		"""Una versión del contenido distinta de la actual del tipo (anterior o posterior) lanza `ValueError` y la nombra."""
		content = json.dumps({"position": {"x": 1, "y": 2, "z": 3}, "appearance": {}});

		for piece_type in ("MARKER", "POLYLINE"):
			for version in (0, 2):
				with self.assertRaises(ValueError) as context:
					VisualizationPieceContentMapper.to_piece(9, piece_type, version, content);

				self.assertIn(f"versión {version}", str(context.exception));

	def test_a_marker_saved_with_the_old_loose_coordinates_is_rejected(self) -> None:
		"""El JSON antiguo del marcador (`x`, `y`, `z` y `color` sueltos) ya no se lee: no hay migración, la base se rehace."""
		content = json.dumps({"x": 1, "y": 2, "z": 3, "color": "#112233"});

		with self.assertRaises(ValueError) as context:
			VisualizationPieceContentMapper.to_piece(4, "MARKER", 1, content);

		self.assertIn("position", str(context.exception));

	def test_to_piece_raises_if_position_is_missing_or_invalid(self) -> None:
		"""Una `position` que falta, no es un objeto o tiene una coordenada que falta, es un texto o un booleano lanza `ValueError`."""
		with self.assertRaises(ValueError):
			self._marker_without("position");
		with self.assertRaises(ValueError):
			self._marker_with({"position": 5});
		with self.assertRaises(ValueError):
			self._marker_with({"position": {"y": 2, "z": 3}});
		with self.assertRaises(ValueError):
			self._marker_with({"position": {"x": "uno", "y": 2, "z": 3}});
		with self.assertRaises(ValueError):
			self._marker_with({"position": {"x": True, "y": 2, "z": 3}});

	def test_to_piece_raises_if_appearance_is_missing_or_not_an_object(self) -> None:
		"""Una `appearance` que falta o no es un objeto lanza `ValueError`."""
		with self.assertRaises(ValueError):
			self._marker_without("appearance");
		with self.assertRaises(ValueError):
			self._marker_with({"appearance": "roja"});

	def test_to_piece_raises_if_the_color_is_not_a_valid_hex_color(self) -> None:
		"""Un `color` de la apariencia que no es texto o no es `#RRGGBB`, o un `text_color` que no es `#RRGGBB`, lanza `ValueError`."""
		with self.assertRaises(ValueError):
			self._marker_with({"appearance": {"color": 5}});
		with self.assertRaises(ValueError):
			self._marker_with({"appearance": {"color": "rojo"}});
		with self.assertRaises(ValueError):
			self._marker_with({"appearance": {"color": "#12345"}});
		with self.assertRaises(ValueError):
			self._marker_with({"appearance": {"color": "#GGGGGG"}});
		with self.assertRaises(ValueError):
			self._marker_with({"text_color": "#FFF"});
		with self.assertRaises(ValueError):
			self._marker_with({"text_color": "#GGGGGG"});

	def test_to_piece_accepts_a_valid_color_in_any_case(self) -> None:
		"""Un `color` `#RRGGBB` válido, en mayúsculas o minúsculas, se lee tal cual."""
		upper = self._marker_with({"appearance": {"color": "#ABCDEF"}});
		lower = self._marker_with({"appearance": {"color": "#abcdef"}});

		assert isinstance(upper, BIMModelVisualizationMarkerPiece);
		assert isinstance(lower, BIMModelVisualizationMarkerPiece);
		self.assertEqual("#ABCDEF", upper.appearance.color);
		self.assertEqual("#abcdef", lower.appearance.color);

	def test_to_piece_raises_if_a_value_is_out_of_range(self) -> None:
		"""Opacidad fuera de [0, 1] o tamaño fuera de (0, 10] lanza `ValueError`."""
		with self.assertRaises(ValueError):
			self._marker_with({"appearance": {"opacity": -0.1}});
		with self.assertRaises(ValueError):
			self._marker_with({"appearance": {"opacity": 1.5}});
		with self.assertRaises(ValueError):
			self._marker_with({"size": 0});
		with self.assertRaises(ValueError):
			self._marker_with({"size": 11});

	def test_to_piece_accepts_the_range_limits(self) -> None:
		"""El máximo es válido en opacidad (1) y tamaño (10)."""
		piece = self._marker_with({"appearance": {"opacity": 1}, "size": 10});

		assert isinstance(piece, BIMModelVisualizationMarkerPiece);
		self.assertEqual(1.0, piece.appearance.opacity);
		self.assertEqual(10.0, piece.size);

	def test_to_piece_raises_if_a_choice_is_not_allowed(self) -> None:
		"""Icono, destino del enlace o posición del título no permitidos lanzan `ValueError`."""
		with self.assertRaises(ValueError):
			self._marker_with({"icon": "STAR"});
		with self.assertRaises(ValueError):
			self._marker_with({"link_target": "POPUP"});
		with self.assertRaises(ValueError):
			self._marker_with({"title_position": "LEFT"});

	def test_to_piece_raises_if_a_boolean_text_or_anchor_has_the_wrong_type(self) -> None:
		"""Un booleano, un texto o un `anchor_id` con tipo equivocado lanzan `ValueError`."""
		with self.assertRaises(ValueError):
			self._marker_with({"dim_when_idle": "sí"});
		with self.assertRaises(ValueError):
			self._marker_with({"appearance": {"visible_through_model": "sí"}});
		with self.assertRaises(ValueError):
			self._marker_with({"title": 5});
		with self.assertRaises(ValueError):
			self._marker_with({"anchor_id": "x"});
		with self.assertRaises(ValueError):
			self._marker_with({"anchor_id": True});

	def test_to_piece_raises_if_the_anchor_is_negative(self) -> None:
		"""Un `anchor_id` negativo se rechaza al leer, igual que lo rechaza el DTO; el cero es válido."""
		with self.assertRaises(ValueError):
			self._marker_with({"anchor_id": -1});
		self._marker_with({"anchor_id": 0});

	def test_to_piece_reads_the_layer_order_and_defaults_to_zero_if_missing(self) -> None:
		"""El orden de capa se lee del JSON; si falta (pieza guardada antes de existir), es 0; negativo o con otro tipo lanza `ValueError`."""
		self.assertEqual(4, self._marker_with({"layer_order": 4}).layer_order);
		self.assertEqual(0, self._marker_with({}).layer_order);
		with self.assertRaises(ValueError):
			self._marker_with({"layer_order": -1});
		with self.assertRaises(ValueError):
			self._marker_with({"layer_order": "1"});

	# endregion TESTS: TO PIECE INVALID CONTENT

	# region TESTS: POLYLINE

	def test_polyline_to_content_writes_the_points_in_order_but_neither_the_id_nor_the_type(self) -> None:
		"""`to_content` de una multilínea escribe los puntos en su orden y la apariencia como objeto, sin el `id` ni el tipo."""
		piece = BIMModelVisualizationPolylinePiece(
			id=5,
			points=[BIMModelNamedPoint(x=1.0, y=2.0, z=3.0), BIMModelNamedPoint(x=4.0, y=5.0, z=6.0)],
			appearance=VisualizationPieceAppearance(color="#00FF00"),
		);

		data = json.loads(VisualizationPieceContentMapper.to_content(piece));

		self.assertNotIn("type", data);
		self.assertEqual(
			[
				{"x": 1.0, "y": 2.0, "z": 3.0, "name": "", "description": ""},
				{"x": 4.0, "y": 5.0, "z": 6.0, "name": "", "description": ""},
			],
			data["points"],
		);
		self.assertEqual({"color": "#00FF00", "opacity": 1.0, "visible_through_model": True}, data["appearance"]);
		self.assertNotIn("id", data);
		self.assertNotIn("color", data);
		self.assertEqual(0, data["layer_order"]);
		self.assertEqual(6, len(data));

	def test_polyline_round_trip_keeps_the_names_and_descriptions(self) -> None:
		"""Ida y vuelta de una multilínea con descripción y puntos con nombre y descripción: no se pierde ninguno."""
		original = BIMModelVisualizationPolylinePiece(
			id=None,
			points=[
				BIMModelNamedPoint(x=1.0, y=2.0, z=3.0, name="Puerta", description="Entrada principal"),
				BIMModelNamedPoint(x=4.0, y=5.0, z=6.0),
			],
			description="Recorrido de evacuación",
		);

		result = VisualizationPieceContentMapper.to_piece(
			7, original.type.value, VisualizationPieceContentMapper.get_version(original), VisualizationPieceContentMapper.to_content(original)
		);

		assert isinstance(result, BIMModelVisualizationPolylinePiece);
		self.assertEqual("Recorrido de evacuación", result.description);
		self.assertEqual("Puerta", result.points[0].name);
		self.assertEqual("Entrada principal", result.points[0].description);
		self.assertEqual("", result.points[1].name);

	def test_polyline_points_without_names_are_read_with_empty_names(self) -> None:
		"""Un punto sin nombre ni descripción en el JSON se lee con ambos vacíos."""
		piece = self._polyline_with({});

		assert isinstance(piece, BIMModelVisualizationPolylinePiece);
		self.assertEqual("", piece.description);
		self.assertEqual("", piece.points[0].name);
		self.assertEqual("", piece.points[0].description);

	def test_polyline_round_trip_keeps_every_field(self) -> None:
		"""Ida y vuelta de una multilínea: mismos puntos, mismo orden y mismos datos, con el `id` que se pasa."""
		original = BIMModelVisualizationPolylinePiece(
			id=None,
			points=[BIMModelNamedPoint(x=1.0, y=-2.0, z=3.25), BIMModelNamedPoint(x=0.0, y=0.0, z=0.0), BIMModelNamedPoint(x=9.0, y=8.0, z=7.0)],
			appearance=VisualizationPieceAppearance(color="#ABCDEF", opacity=0.5, visible_through_model=False),
			title="Ruta",
			width=2.0,
		);

		content = VisualizationPieceContentMapper.to_content(original);
		result = VisualizationPieceContentMapper.to_piece(
			7, original.type.value, VisualizationPieceContentMapper.get_version(original), content
		);

		assert isinstance(result, BIMModelVisualizationPolylinePiece);
		original.id = 7;
		self.assertEqual(original, result);

	def test_polyline_to_piece_applies_defaults_to_missing_optional_data(self) -> None:
		"""Un JSON de multilínea solo con puntos y apariencia vacía se lee con los valores por defecto."""
		piece = self._polyline_with({});

		assert isinstance(piece, BIMModelVisualizationPolylinePiece);
		self.assertEqual(1, piece.id);
		self.assertEqual(2, len(piece.points));
		self.assertEqual(VisualizationPieceAppearance(), piece.appearance);
		self.assertEqual(1.0, piece.width);
		self.assertEqual("", piece.title);

	def test_polyline_to_piece_raises_if_the_points_are_missing_or_invalid(self) -> None:
		"""Sin `points`, con un `points` que no es una lista, con menos de dos puntos o con un punto mal formado, lanza `ValueError`."""
		two_points: list[dict[str, object]] = [{"x": 0, "y": 0, "z": 0}, {"x": 1, "y": 1, "z": 1}];
		with self.assertRaises(ValueError):
			self._polyline_with({"points": None});
		with self.assertRaises(ValueError):
			self._polyline_with({"points": "no es una lista"});
		with self.assertRaises(ValueError):
			self._polyline_with({"points": []});
		with self.assertRaises(ValueError):
			self._polyline_with({"points": [{"x": 0, "y": 0, "z": 0}]});
		with self.assertRaises(ValueError):
			self._polyline_with({"points": [{"x": 0, "y": 0, "z": 0}, 5]});
		with self.assertRaises(ValueError):
			self._polyline_with({"points": [{"x": 0, "y": 0, "z": 0}, {"x": 1, "y": 1}]});
		with self.assertRaises(ValueError):
			self._polyline_with({"points": [{"x": 0, "y": 0, "z": 0}, {"x": "uno", "y": 1, "z": 1}]});

		valid = self._polyline_with({"points": two_points});

		assert isinstance(valid, BIMModelVisualizationPolylinePiece);
		self.assertEqual(2, len(valid.points));

	def test_a_polyline_saved_with_the_old_loose_color_is_rejected(self) -> None:
		"""El JSON antiguo de la multilínea (`color`, `opacity` y `visible_through_model` sueltos) ya no se lee: falta `appearance`."""
		content = json.dumps({"points": [{"x": 0, "y": 0, "z": 0}, {"x": 1, "y": 1, "z": 1}], "color": "#112233"});

		with self.assertRaises(ValueError) as context:
			VisualizationPieceContentMapper.to_piece(3, "POLYLINE", 1, content);

		self.assertIn("appearance", str(context.exception));

	def test_polyline_to_piece_raises_if_a_value_is_invalid(self) -> None:
		"""Un color que no es `#RRGGBB`, una opacidad fuera de [0, 1] o un grosor fuera de (0, 10] lanza `ValueError`."""
		with self.assertRaises(ValueError):
			self._polyline_with({"appearance": {"color": "rojo"}});
		with self.assertRaises(ValueError):
			self._polyline_with({"appearance": {"opacity": 1.5}});
		with self.assertRaises(ValueError):
			self._polyline_with({"width": 0});
		with self.assertRaises(ValueError):
			self._polyline_with({"width": 11});
		with self.assertRaises(ValueError):
			self._polyline_with({"appearance": {"visible_through_model": "sí"}});
		with self.assertRaises(ValueError):
			self._polyline_with({"title": 5});

	# endregion TESTS: POLYLINE

	# region PRIVATE METHODS

	def _polyline_with(self, changes: dict[str, object]) -> VisualizationPiece:
		"""Convierte un JSON de multilínea válido al que se le han cambiado los datos indicados."""
		data: dict[str, object] = {
			"points": [{"x": 0, "y": 0, "z": 0}, {"x": 1, "y": 1, "z": 1}],
			"appearance": {},
		};
		for key in changes:
			data[key] = changes[key];
		return VisualizationPieceContentMapper.to_piece(1, "POLYLINE", 1, json.dumps(data));

	def _marker_with(self, changes: dict[str, object]) -> VisualizationPiece:
		"""Convierte un JSON de marcador válido al que se le han cambiado los datos indicados."""
		data: dict[str, object] = {"position": {"x": 1, "y": 2, "z": 3}, "appearance": {}};
		for key in changes:
			data[key] = changes[key];
		return VisualizationPieceContentMapper.to_piece(1, "MARKER", 1, json.dumps(data));

	def _marker_without(self, key: str) -> VisualizationPiece:
		"""Convierte un JSON de marcador válido al que se le ha quitado un dato."""
		data: dict[str, object] = {"position": {"x": 1, "y": 2, "z": 3}, "appearance": {}};
		del data[key];
		return VisualizationPieceContentMapper.to_piece(1, "MARKER", 1, json.dumps(data));

	# endregion PRIVATE METHODS

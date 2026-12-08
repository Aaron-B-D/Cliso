import re;
import unittest;
from math import isfinite;

from app.application.use_cases import UserService;
from app.domain.models import (
	BIMModelVisualizationMarkerPiece,
	BIMModelVisualizationPolylinePiece,
	Visualization,
	VisualizationPiece,
	VisualizationPieceType,
);
from app.initializer import DemoData, DemoVisualizationData;


class TestDemoVisualizationData(unittest.TestCase):
	"""Pruebas de `DemoVisualizationData`: visualizaciones de demostración como objetos de dominio, sin guardar y sin tocar disco."""

	# region SETUP

	def setUp(self) -> None:
		"""Prepara los identificadores ficticios de usuarios y modelos, y las visualizaciones demo."""
		self._user_ids: dict[str, int] = {
			UserService.PROTECTED_NICK: 1,
			DemoData.OPERATOR_NICK: 2,
			DemoData.OPERATOR2_NICK: 3,
		};
		self._model_ids: dict[str, int] = {
			DemoData.HOUSE_FILE: 10,
			DemoData.DUPLEX_FILE: 20,
			DemoData.HUB_FILE: 30,
			DemoData.WELLNESS_FILE: 40,
		};
		self._visualizations = DemoVisualizationData.get_visualizations(self._user_ids, self._model_ids);

	# endregion SETUP

	# region TESTS: VISUALIZATIONS

	def test_get_visualizations_has_at_least_three_per_model(self) -> None:
		"""Cada modelo demo tiene al menos tres visualizaciones."""
		for model_id in self._model_ids.values():
			count = len([item for item in self._visualizations if item.bim_model_id == model_id]);

			self.assertGreaterEqual(count, 3);

	def test_get_visualizations_have_no_id(self) -> None:
		"""Ninguna visualización ni pieza (de ningún tipo) lleva `id` (sin guardar)."""
		for visualization in self._visualizations:
			self.assertIsNone(visualization.id);
			for piece in self._get_raw_pieces(visualization):
				self.assertIsNone(piece.id);

	def test_get_visualizations_number_the_layers_of_each_visualization_from_zero(self) -> None:
		"""Las piezas de cada visualización llevan su orden de capa: 0, 1, 2... según su posición en la lista."""
		for visualization in self._visualizations:
			pieces = self._get_raw_pieces(visualization);

			self.assertEqual(list(range(len(pieces))), [piece.layer_order for piece in pieces]);

	def test_get_visualizations_use_only_the_received_users_and_models(self) -> None:
		"""Cada `user_id` y cada `bim_model_id` pertenecen a los diccionarios recibidos."""
		for visualization in self._visualizations:
			self.assertIn(visualization.user_id, self._user_ids.values());
			self.assertIn(visualization.bim_model_id, self._model_ids.values());

	def test_get_visualizations_uses_every_received_model_and_user(self) -> None:
		"""Todos los modelos y todos los usuarios recibidos aparecen en alguna visualización."""
		used_models = {item.bim_model_id for item in self._visualizations};
		used_users = {item.user_id for item in self._visualizations};

		self.assertEqual(set(self._model_ids.values()), used_models);
		self.assertEqual(set(self._user_ids.values()), used_users);

	def test_get_visualizations_maps_each_user_and_model_by_its_key(self) -> None:
		"""Con identificadores distintos de los de siempre, se reparten por la clave correcta."""
		user_ids = {UserService.PROTECTED_NICK: 101, DemoData.OPERATOR_NICK: 102, DemoData.OPERATOR2_NICK: 103};
		model_ids = {
			DemoData.HOUSE_FILE: 201,
			DemoData.DUPLEX_FILE: 202,
			DemoData.HUB_FILE: 203,
			DemoData.WELLNESS_FILE: 204,
		};

		visualizations = DemoVisualizationData.get_visualizations(user_ids, model_ids);

		self.assertEqual(len(self._visualizations), len(visualizations));
		for visualization in visualizations:
			self.assertIn(visualization.user_id, user_ids.values());
			self.assertIn(visualization.bim_model_id, model_ids.values());

	def test_get_visualizations_has_non_empty_names_not_repeated_per_model(self) -> None:
		"""Los nombres no están vacíos, no pasan de 200 caracteres y no se repiten dentro de un modelo."""
		for model_id in self._model_ids.values():
			names = [item.name for item in self._visualizations if item.bim_model_id == model_id];

			self.assertEqual(len(names), len(set(names)));
			for name in names:
				self.assertEqual(name.strip(), name);
				self.assertNotEqual("", name);
				self.assertLessEqual(len(name), 200);

	def test_get_visualizations_mixes_public_and_private(self) -> None:
		"""Hay visualizaciones públicas y privadas, en general y en cada modelo."""
		self.assertTrue(any(item.is_public for item in self._visualizations));
		self.assertTrue(any(not item.is_public for item in self._visualizations));
		for model_id in self._model_ids.values():
			of_model = [item for item in self._visualizations if item.bim_model_id == model_id];

			self.assertTrue(any(item.is_public for item in of_model));
			self.assertTrue(any(not item.is_public for item in of_model));

	def test_get_visualizations_are_active_and_never_modified(self) -> None:
		"""Todas están activas y sin fecha de modificación."""
		for visualization in self._visualizations:
			self.assertTrue(visualization.active);
			self.assertIsNone(visualization.update_date);

	def test_get_visualizations_is_deterministic(self) -> None:
		"""Dos llamadas con los mismos datos devuelven las mismas visualizaciones (nombre, dueño, modelo y piezas)."""
		again = DemoVisualizationData.get_visualizations(self._user_ids, self._model_ids);

		self.assertEqual(len(self._visualizations), len(again));
		for first, second in zip(self._visualizations, again):
			self.assertEqual(first.name, second.name);
			self.assertEqual(first.user_id, second.user_id);
			self.assertEqual(first.bim_model_id, second.bim_model_id);
			self.assertEqual(len(self._get_raw_pieces(first)), len(self._get_raw_pieces(second)));

	# endregion TESTS: VISUALIZATIONS

	# region TESTS: PIECES

	def test_get_visualizations_pieces_exist_and_are_of_a_known_type(self) -> None:
		"""Hay piezas, todas son de un tipo conocido (marcador o multilínea), y como mucho una visualización por modelo se deja vacía a propósito."""
		total = 0;
		for model_id in self._model_ids.values():
			of_model = [item for item in self._visualizations if item.bim_model_id == model_id];
			with_pieces = [item for item in of_model if len(self._get_raw_pieces(item)) > 0];

			self.assertGreaterEqual(len(with_pieces), len(of_model) - 1);
			self.assertGreater(len(with_pieces), 0);
		for visualization in self._visualizations:
			for piece in self._get_raw_pieces(visualization):
				total += 1;
				if isinstance(piece, BIMModelVisualizationMarkerPiece):
					self.assertEqual(VisualizationPieceType.MARKER, piece.type);
				elif isinstance(piece, BIMModelVisualizationPolylinePiece):
					self.assertEqual(VisualizationPieceType.POLYLINE, piece.type);
				else:
					self.fail(f"La pieza demo es de una clase sin comprobar: {type(piece).__name__}");
		self.assertGreater(total, 0);

	def test_get_visualizations_has_at_least_one_piece_of_every_type(self) -> None:
		"""Cada tipo de pieza aparece al menos una vez en los datos demo, para que la demostración los enseñe todos."""
		used_types = {piece.type for visualization in self._visualizations for piece in self._get_raw_pieces(visualization)};

		for piece_type in VisualizationPieceType:
			self.assertIn(piece_type, used_types, f"Los datos demo no tienen ninguna pieza de tipo '{piece_type.value}'");

	def test_get_visualizations_polylines_are_valid(self) -> None:
		"""Cada multilínea demo tiene entre 2 y 500 puntos finitos, color `#RRGGBB`, opacidad en [0, 1], grosor en (0, 10] y título de hasta 100 caracteres."""
		polylines = self._get_all_polylines();

		self.assertGreater(len(polylines), 0);
		for polyline in polylines:
			self.assertGreaterEqual(len(polyline.points), 2);
			self.assertLessEqual(len(polyline.points), 500);
			for point in polyline.points:
				self.assertTrue(isfinite(point.x) and isfinite(point.y) and isfinite(point.z));
			self.assertIsNotNone(re.fullmatch("#[0-9A-Fa-f]{6}", polyline.appearance.color));
			self.assertGreaterEqual(polyline.appearance.opacity, 0);
			self.assertLessEqual(polyline.appearance.opacity, 1);
			self.assertGreater(polyline.width, 0);
			self.assertLessEqual(polyline.width, 10);
			self.assertLessEqual(len(polyline.title), 100);

	def test_get_visualizations_polylines_have_no_repeated_consecutive_points(self) -> None:
		"""Ninguna multilínea demo tiene dos puntos seguidos en el mismo sitio (un tramo de longitud cero no se vería)."""
		for polyline in self._get_all_polylines():
			for index in range(len(polyline.points) - 1):
				first = polyline.points[index];
				second = polyline.points[index + 1];

				self.assertNotEqual(
					(first.x, first.y, first.z), (second.x, second.y, second.z),
					f"La multilínea '{polyline.title}' repite el punto {index}",
				);

	def test_get_visualizations_closed_polylines_are_flat_rectangles(self) -> None:
		"""Las multilíneas cerradas (primer y último punto iguales) son rectángulos: cinco puntos, cuatro vértices distintos y ángulos rectos."""
		closed = 0;
		for polyline in self._get_all_polylines():
			first = polyline.points[0];
			last = polyline.points[-1];
			if (first.x, first.y, first.z) == (last.x, last.y, last.z):
				closed += 1;
				vertices = {(point.x, point.y, point.z) for point in polyline.points};

				self.assertEqual(5, len(polyline.points), f"La multilínea cerrada '{polyline.title}' no tiene cinco puntos");
				self.assertEqual(4, len(vertices), f"La multilínea cerrada '{polyline.title}' no tiene cuatro vértices distintos");
				for index in range(3):
					a = polyline.points[index];
					b = polyline.points[index + 1];
					c = polyline.points[index + 2];
					# Producto escalar de dos lados seguidos: es 0 si forman un ángulo recto (tolerancia de redondeo al milímetro).
					dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) + (b.z - a.z) * (c.z - b.z);

					self.assertAlmostEqual(0.0, dot, delta=0.01, msg=f"La multilínea cerrada '{polyline.title}' no tiene ángulos rectos");
			else:
				# Multilínea abierta: no tiene que ser un rectángulo.
				pass;
		self.assertGreater(closed, 0);

	def test_get_visualizations_piece_coordinates_are_finite(self) -> None:
		"""Ninguna coordenada ni valor numérico de una pieza es NaN ni infinito."""
		for piece in self._get_all_pieces():
			for value in [piece.position.x, piece.position.y, piece.position.z, piece.appearance.opacity, piece.size]:
				self.assertTrue(isfinite(value));

	def test_get_visualizations_piece_colors_are_valid_hexadecimal(self) -> None:
		"""El color del icono y el del título cumplen `#RRGGBB`."""
		for piece in self._get_all_pieces():
			self.assertIsNotNone(re.fullmatch("#[0-9A-Fa-f]{6}", piece.appearance.color));
			self.assertIsNotNone(re.fullmatch("#[0-9A-Fa-f]{6}", piece.text_color));

	def test_get_visualizations_piece_choices_are_valid(self) -> None:
		"""El icono, el destino del enlace y la posición del título son de los valores permitidos."""
		for piece in self._get_all_pieces():
			self.assertIn(piece.icon, ["PIN", "INFO", "WARNING", "CHECK", "FLAG"]);
			self.assertIn(piece.link_target, ["CURRENT_TAB", "NEW_WINDOW"]);
			self.assertIn(piece.title_position, ["ABOVE", "BELOW", "RIGHT", "HIDDEN"]);

	def test_get_visualizations_piece_ranges_are_valid(self) -> None:
		"""La opacidad está entre 0 y 1, el tamaño entre 0 (sin incluir) y 10, y el ancla no es negativa."""
		for piece in self._get_all_pieces():
			self.assertGreaterEqual(piece.appearance.opacity, 0);
			self.assertLessEqual(piece.appearance.opacity, 1);
			self.assertGreater(piece.size, 0);
			self.assertLessEqual(piece.size, 10);
			if piece.anchor_id is not None:
				self.assertGreaterEqual(piece.anchor_id, 0);
			else:
				# Marcador libre: no tiene ancla que comprobar.
				pass;

	def test_get_visualizations_piece_texts_are_valid(self) -> None:
		"""Cada marcador tiene título (máx. 100), la descripción cabe (máx. 1000) y el enlace está vacío o es http(s)."""
		for piece in self._get_all_pieces():
			self.assertNotEqual("", piece.title.strip());
			self.assertLessEqual(len(piece.title), 100);
			self.assertLessEqual(len(piece.description), 1000);
			self.assertIsNotNone(re.fullmatch(r"(https?://\S+)?", piece.link));

	def test_get_visualizations_has_free_and_anchored_markers(self) -> None:
		"""Hay marcadores libres y anclados."""
		pieces = self._get_all_pieces();

		self.assertTrue(any(piece.anchor_id is None for piece in pieces));
		self.assertTrue(any(piece.anchor_id is not None for piece in pieces));

	# endregion TESTS: PIECES

	# region TESTS: MISSING DATA

	def test_get_visualizations_fails_with_key_error_if_a_user_is_missing(self) -> None:
		"""Si falta un usuario en el diccionario, falla con `KeyError` (no inventa identificadores)."""
		for nick in [UserService.PROTECTED_NICK, DemoData.OPERATOR_NICK, DemoData.OPERATOR2_NICK]:
			user_ids = dict(self._user_ids);
			del user_ids[nick];

			with self.assertRaises(KeyError):
				DemoVisualizationData.get_visualizations(user_ids, self._model_ids);

	def test_get_visualizations_fails_with_key_error_if_a_model_is_missing(self) -> None:
		"""Si falta un modelo en el diccionario, falla con `KeyError` (no inventa identificadores)."""
		for file_name in self._model_ids:
			model_ids = dict(self._model_ids);
			del model_ids[file_name];

			with self.assertRaises(KeyError):
				DemoVisualizationData.get_visualizations(self._user_ids, model_ids);

	def test_get_visualizations_fails_with_empty_dictionaries(self) -> None:
		"""Con los diccionarios vacíos falla con `KeyError`."""
		with self.assertRaises(KeyError):
			DemoVisualizationData.get_visualizations({}, {});

	# endregion TESTS: MISSING DATA

	# region PRIVATE METHODS

	def _get_raw_pieces(self, visualization: Visualization) -> list[VisualizationPiece]:
		"""Devuelve todas las piezas de una visualización, de cualquier tipo (lista vacía si no tiene).

		Args:
			visualization: Visualización de la que se leen las piezas.
		"""
		result: list[VisualizationPiece] = [];
		if visualization.pieces is not None:
			result.extend(visualization.pieces);
		else:
			# Sin piezas cargadas: no hay nada que añadir.
			pass;
		return result;

	def _get_pieces(self, visualization: Visualization) -> list[BIMModelVisualizationMarkerPiece]:
		"""Devuelve los marcadores de una visualización (lista vacía si no tiene), sin las piezas de otros tipos.

		Args:
			visualization: Visualización de la que se leen los marcadores.
		"""
		result: list[BIMModelVisualizationMarkerPiece] = [];
		for piece in self._get_raw_pieces(visualization):
			if isinstance(piece, BIMModelVisualizationMarkerPiece):
				result.append(piece);
			else:
				# Otro tipo de pieza: tiene sus propias comprobaciones.
				pass;
		return result;

	def _get_all_polylines(self) -> list[BIMModelVisualizationPolylinePiece]:
		"""Devuelve las multilíneas de todas las visualizaciones demo."""
		result: list[BIMModelVisualizationPolylinePiece] = [];
		for visualization in self._visualizations:
			for piece in self._get_raw_pieces(visualization):
				if isinstance(piece, BIMModelVisualizationPolylinePiece):
					result.append(piece);
				else:
					# Otro tipo de pieza: no es una multilínea.
					pass;
		return result;

	def _get_all_pieces(self) -> list[BIMModelVisualizationMarkerPiece]:
		"""Devuelve las piezas de todas las visualizaciones demo."""
		result: list[BIMModelVisualizationMarkerPiece] = [];
		for visualization in self._visualizations:
			result.extend(self._get_pieces(visualization));
		return result;

	# endregion PRIVATE METHODS

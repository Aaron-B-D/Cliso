import unittest;

from app.adapters.outbound.persistence import VisualizationPieceContentReader;


class TestVisualizationPieceContentReader(unittest.TestCase):
	"""Pruebas de la lectura y validación, dato a dato, del JSON guardado de una pieza."""

	# region PUBLIC METHODS

	def test_read_bool_reads_the_value_or_the_default_and_rejects_other_types(self) -> None:
		"""Un booleano se lee tal cual; si falta toma el valor por defecto; sin él o con otro tipo, lanza `ValueError`."""
		self.assertTrue(VisualizationPieceContentReader.read_bool(1, {"a": True}, "a"));
		self.assertFalse(VisualizationPieceContentReader.read_bool(1, {}, "a", False));
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_bool(1, {}, "a");
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_bool(1, {"a": 1}, "a", True);

	def test_read_text_reads_the_value_or_the_default_and_rejects_other_types(self) -> None:
		"""Un texto se lee tal cual; si falta toma el valor por defecto; sin él o con otro tipo, lanza `ValueError`."""
		self.assertEqual("hola", VisualizationPieceContentReader.read_text(1, {"a": "hola"}, "a"));
		self.assertEqual("", VisualizationPieceContentReader.read_text(1, {}, "a", ""));
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_text(1, {}, "a");
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_text(1, {"a": 5}, "a", "");

	def test_read_number_accepts_integers_and_floats_but_not_booleans(self) -> None:
		"""Un número acepta enteros y decimales (siempre devuelve `float`), pero no booleanos ni textos."""
		self.assertEqual(2.0, VisualizationPieceContentReader.read_number(1, {"a": 2}, "a"));
		self.assertEqual(2.5, VisualizationPieceContentReader.read_number(1, {"a": 2.5}, "a"));
		self.assertEqual(7.0, VisualizationPieceContentReader.read_number(1, {}, "a", 7.0));
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_number(1, {"a": True}, "a");
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_number(1, {"a": "2"}, "a");
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_number(1, {}, "a");

	def test_read_color_requires_the_rrggbb_format(self) -> None:
		"""Un color debe ser `#RRGGBB` (mayúsculas o minúsculas); otro formato lanza `ValueError`."""
		self.assertEqual("#aAbB09", VisualizationPieceContentReader.read_color(1, {"c": "#aAbB09"}, "c"));
		self.assertEqual("#FF0000", VisualizationPieceContentReader.read_color(1, {}, "c", "#FF0000"));
		for invalid in ("FF0000", "#FF00", "#FF00000", "#GG0000", "rojo"):
			with self.subTest(color=invalid):
				with self.assertRaises(ValueError):
					VisualizationPieceContentReader.read_color(1, {"c": invalid}, "c");

	def test_read_range_checks_the_limits_and_whether_the_minimum_is_included(self) -> None:
		"""Un número fuera del rango lanza `ValueError`; el mínimo solo es válido si se indica."""
		self.assertEqual(0.0, VisualizationPieceContentReader.read_range(1, {"a": 0}, "a", 1.0, 0.0, 1.0, True));
		self.assertEqual(1.0, VisualizationPieceContentReader.read_range(1, {"a": 1}, "a", 1.0, 0.0, 1.0, True));
		self.assertEqual(0.5, VisualizationPieceContentReader.read_range(1, {}, "a", 0.5, 0.0, 1.0, True));
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_range(1, {"a": 0}, "a", 1.0, 0.0, 1.0, False);
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_range(1, {"a": 1.01}, "a", 1.0, 0.0, 1.0, True);

	def test_read_choice_only_accepts_the_allowed_values(self) -> None:
		"""Un texto de una lista cerrada solo admite sus valores; el resto lanza `ValueError`."""
		allowed = ("A", "B");
		self.assertEqual("B", VisualizationPieceContentReader.read_choice(1, {"a": "B"}, "a", "A", allowed));
		self.assertEqual("A", VisualizationPieceContentReader.read_choice(1, {}, "a", "A", allowed));
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_choice(1, {"a": "C"}, "a", "A", allowed);

	def test_read_optional_int_returns_none_for_null_or_missing_and_rejects_others(self) -> None:
		"""Un entero opcional devuelve `None` si es null o falta; los decimales, los booleanos y los textos lanzan `ValueError`."""
		self.assertEqual(3, VisualizationPieceContentReader.read_optional_int(1, {"a": 3}, "a"));
		self.assertIsNone(VisualizationPieceContentReader.read_optional_int(1, {"a": None}, "a"));
		self.assertIsNone(VisualizationPieceContentReader.read_optional_int(1, {}, "a"));
		for invalid in (1.5, True, "3"):
			with self.subTest(value=invalid):
				with self.assertRaises(ValueError):
					VisualizationPieceContentReader.read_optional_int(1, {"a": invalid}, "a");

	def test_read_non_negative_int_reads_the_value_or_the_default_and_rejects_others(self) -> None:
		"""Un entero igual o mayor que cero se lee tal cual; si falta toma el valor por defecto; negativos, decimales, booleanos y textos lanzan `ValueError`."""
		self.assertEqual(0, VisualizationPieceContentReader.read_non_negative_int(1, {"a": 0}, "a", 5));
		self.assertEqual(4, VisualizationPieceContentReader.read_non_negative_int(1, {"a": 4}, "a", 5));
		self.assertEqual(5, VisualizationPieceContentReader.read_non_negative_int(1, {}, "a", 5));
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_non_negative_int(1, {"a": -1}, "a", 0);
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_non_negative_int(1, {"a": 1.5}, "a", 0);
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_non_negative_int(1, {"a": True}, "a", 0);
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_non_negative_int(1, {"a": "1"}, "a", 0);

	def test_read_object_and_read_list_require_their_json_type(self) -> None:
		"""Un objeto y una lista JSON se leen tal cual; si faltan o son de otro tipo, lanzan `ValueError`."""
		self.assertEqual({"x": 1}, VisualizationPieceContentReader.read_object(1, {"a": {"x": 1}}, "a"));
		self.assertEqual([1, 2], VisualizationPieceContentReader.read_list(1, {"a": [1, 2]}, "a"));
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_object(1, {"a": []}, "a");
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_object(1, {}, "a");
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_list(1, {"a": {}}, "a");
		with self.assertRaises(ValueError):
			VisualizationPieceContentReader.read_list(1, {}, "a");

	def test_the_error_message_names_the_piece_and_the_data(self) -> None:
		"""El mensaje de error indica la pieza y el dato que falla."""
		with self.assertRaises(ValueError) as context:
			VisualizationPieceContentReader.read_text(42, {}, "titulo");

		self.assertIn("42", str(context.exception));
		self.assertIn("titulo", str(context.exception));

	# endregion PUBLIC METHODS

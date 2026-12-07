import unittest;

from app.logger import LogLevel;


class TestLogLevel(unittest.TestCase):
	"""Pruebas de `LogLevel`: textos y gravedad de cada nivel."""

	def test_severity_grows_from_debug_to_error(self) -> None:
		"""La gravedad es 0, 1, 2 y 3 de `DEBUG` a `ERROR`."""
		self.assertEqual(0, LogLevel.DEBUG.severity);
		self.assertEqual(1, LogLevel.INFO.severity);
		self.assertEqual(2, LogLevel.WARNING.severity);
		self.assertEqual(3, LogLevel.ERROR.severity);

	def test_severity_orders_levels(self) -> None:
		"""Cada nivel es más grave que el anterior."""
		self.assertLess(LogLevel.DEBUG.severity, LogLevel.INFO.severity);
		self.assertLess(LogLevel.INFO.severity, LogLevel.WARNING.severity);
		self.assertLess(LogLevel.WARNING.severity, LogLevel.ERROR.severity);

	def test_values_are_the_configuration_texts(self) -> None:
		"""El valor de cada nivel es el texto del fichero de configuración."""
		self.assertEqual("debug", LogLevel.DEBUG.value);
		self.assertEqual("info", LogLevel.INFO.value);
		self.assertEqual("warning", LogLevel.WARNING.value);
		self.assertEqual("error", LogLevel.ERROR.value);

	def test_level_is_created_from_its_text(self) -> None:
		"""Un nivel se obtiene a partir de su texto."""
		self.assertEqual(LogLevel.WARNING, LogLevel("warning"));

	def test_unknown_text_raises_value_error(self) -> None:
		"""Un texto que no es un nivel lanza `ValueError`."""
		with self.assertRaises(ValueError):
			LogLevel("critical");

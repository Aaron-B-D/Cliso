import unittest;

from app.utils import ApplicationParameterUtils;


class TestApplicationParameterUtils(unittest.TestCase):
	"""Pruebas de ApplicationParameterUtils: comprobaciones sobre el texto de un valor."""

	# region is_positive_integer

	def test_is_positive_integer_accepts_positive_numbers(self) -> None:
		"""Los enteros mayores que cero escritos con dígitos son válidos."""
		self.assertTrue(ApplicationParameterUtils.is_positive_integer("1"));
		self.assertTrue(ApplicationParameterUtils.is_positive_integer("30"));
		self.assertTrue(ApplicationParameterUtils.is_positive_integer("007"));

	def test_is_positive_integer_rejects_zero(self) -> None:
		"""El cero no es positivo, ni escrito con ceros a la izquierda."""
		self.assertFalse(ApplicationParameterUtils.is_positive_integer("0"));
		self.assertFalse(ApplicationParameterUtils.is_positive_integer("000"));

	def test_is_positive_integer_rejects_signs_decimals_and_spaces(self) -> None:
		"""Signos, decimales y espacios no están permitidos."""
		self.assertFalse(ApplicationParameterUtils.is_positive_integer("-5"));
		self.assertFalse(ApplicationParameterUtils.is_positive_integer("+5"));
		self.assertFalse(ApplicationParameterUtils.is_positive_integer("1.5"));
		self.assertFalse(ApplicationParameterUtils.is_positive_integer(" 5"));
		self.assertFalse(ApplicationParameterUtils.is_positive_integer("5 "));

	def test_is_positive_integer_rejects_empty_and_text(self) -> None:
		"""El texto vacío y el que no es un número no son válidos."""
		self.assertFalse(ApplicationParameterUtils.is_positive_integer(""));
		self.assertFalse(ApplicationParameterUtils.is_positive_integer("abc"));
		self.assertFalse(ApplicationParameterUtils.is_positive_integer("12a"));

	def test_is_positive_integer_rejects_non_ascii_digits(self) -> None:
		"""Los dígitos que no son ASCII (por ejemplo, los árabes) se rechazan."""
		self.assertFalse(ApplicationParameterUtils.is_positive_integer("٣"));

	def test_is_positive_integer_rejects_too_long_text_without_converting_it(self) -> None:
		"""Un texto de más de 18 dígitos se rechaza sin lanzar ValueError (Python no convierte más de 4300 dígitos)."""
		self.assertTrue(ApplicationParameterUtils.is_positive_integer("9" * 18));
		self.assertFalse(ApplicationParameterUtils.is_positive_integer("9" * 19));
		self.assertFalse(ApplicationParameterUtils.is_positive_integer("9" * 5000));

	# endregion is_positive_integer

	# region is_language_code

	def test_is_language_code_accepts_valid_codes(self) -> None:
		"""Dos minúsculas, guion y dos mayúsculas son un código válido."""
		self.assertTrue(ApplicationParameterUtils.is_language_code("es-ES"));
		self.assertTrue(ApplicationParameterUtils.is_language_code("en-GB"));

	def test_is_language_code_rejects_wrong_case(self) -> None:
		"""Cambiar las mayúsculas y minúsculas invalida el código."""
		self.assertFalse(ApplicationParameterUtils.is_language_code("ES-es"));
		self.assertFalse(ApplicationParameterUtils.is_language_code("es-es"));
		self.assertFalse(ApplicationParameterUtils.is_language_code("ES-ES"));

	def test_is_language_code_rejects_wrong_shape(self) -> None:
		"""Códigos sin guion, con otro separador o de longitud distinta no son válidos."""
		self.assertFalse(ApplicationParameterUtils.is_language_code("esES"));
		self.assertFalse(ApplicationParameterUtils.is_language_code("es_ES"));
		self.assertFalse(ApplicationParameterUtils.is_language_code("es"));
		self.assertFalse(ApplicationParameterUtils.is_language_code("eng-US"));
		self.assertFalse(ApplicationParameterUtils.is_language_code(""));

	def test_is_language_code_rejects_extra_text_around(self) -> None:
		"""Todo el texto debe ser el código: nada antes ni después (ni siquiera un salto de línea)."""
		self.assertFalse(ApplicationParameterUtils.is_language_code(" es-ES"));
		self.assertFalse(ApplicationParameterUtils.is_language_code("es-ES "));
		self.assertFalse(ApplicationParameterUtils.is_language_code("es-ES\n"));
		self.assertFalse(ApplicationParameterUtils.is_language_code("es-ES-x"));

	# endregion is_language_code

	# region has_surrounding_spaces

	def test_has_surrounding_spaces_detects_leading_and_trailing(self) -> None:
		"""Detecta espacios (y otros blancos) al principio o al final."""
		self.assertTrue(ApplicationParameterUtils.has_surrounding_spaces(" hola"));
		self.assertTrue(ApplicationParameterUtils.has_surrounding_spaces("hola "));
		self.assertTrue(ApplicationParameterUtils.has_surrounding_spaces("hola\n"));
		self.assertTrue(ApplicationParameterUtils.has_surrounding_spaces("\thola"));

	def test_has_surrounding_spaces_ignores_inner_spaces(self) -> None:
		"""Los espacios interiores no cuentan; el texto vacío tampoco tiene espacios sobrantes."""
		self.assertFalse(ApplicationParameterUtils.has_surrounding_spaces("hola mundo"));
		self.assertFalse(ApplicationParameterUtils.has_surrounding_spaces(""));

	# endregion has_surrounding_spaces

	# region is_blank

	def test_is_blank_true_for_empty_and_whitespace(self) -> None:
		"""El texto vacío o solo de blancos está en blanco."""
		self.assertTrue(ApplicationParameterUtils.is_blank(""));
		self.assertTrue(ApplicationParameterUtils.is_blank("   "));
		self.assertTrue(ApplicationParameterUtils.is_blank(" \t\n"));

	def test_is_blank_false_when_there_is_a_visible_character(self) -> None:
		"""Con algún carácter visible no está en blanco, aunque tenga espacios alrededor."""
		self.assertFalse(ApplicationParameterUtils.is_blank("a"));
		self.assertFalse(ApplicationParameterUtils.is_blank("  a  "));

	# endregion is_blank

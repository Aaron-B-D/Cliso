import unittest;

from app.config import StartupParametersError, StartupParametersFileError, StartupParametersValueError;


class TestStartupParametersError(unittest.TestCase):
	"""Pruebas de la jerarquía de excepciones de los parámetros de arranque."""

	def test_file_error_is_a_startup_parameters_error(self) -> None:
		"""StartupParametersFileError se captura con la excepción base de configuración."""
		with self.assertRaises(StartupParametersError):
			raise StartupParametersFileError("fallo de fichero");

	def test_value_error_is_a_startup_parameters_error(self) -> None:
		"""StartupParametersValueError se captura con la excepción base de configuración."""
		with self.assertRaises(StartupParametersError):
			raise StartupParametersValueError("fallo de valor");

	def test_base_error_is_an_exception(self) -> None:
		"""La excepción base se puede lanzar y capturar como una Exception normal."""
		with self.assertRaises(Exception):
			raise StartupParametersError("fallo");

	def test_file_and_value_errors_are_distinct(self) -> None:
		"""Las dos excepciones concretas no se confunden entre sí."""
		self.assertFalse(issubclass(StartupParametersFileError, StartupParametersValueError));
		self.assertFalse(issubclass(StartupParametersValueError, StartupParametersFileError));

	def test_message_is_kept(self) -> None:
		"""El mensaje de la excepción se conserva."""
		error = StartupParametersValueError("mensaje de prueba");

		self.assertEqual(str(error), "mensaje de prueba");


if __name__ == "__main__":
	unittest.main();

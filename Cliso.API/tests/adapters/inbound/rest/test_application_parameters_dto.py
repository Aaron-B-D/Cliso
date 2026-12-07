import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import ApplicationParametersDto;


class TestApplicationParametersDto(unittest.TestCase):
	"""Pruebas de las validaciones del DTO con la lista de parámetros de la aplicación."""

	# region PUBLIC METHODS

	def test_valid_data(self) -> None:
		"""Una lista de parámetros válidos se convierte en DTOs de parámetro."""
		dto = ApplicationParametersDto.model_validate(
			{"parameters": [{"type": "LANGUAGE", "default_value": "es-ES", "value": "es-ES"}]}
		);

		self.assertEqual(1, len(dto.parameters));
		self.assertEqual("es-ES", dto.parameters[0].value);

	def test_empty_list_is_valid(self) -> None:
		"""Una lista vacía es válida."""
		dto = ApplicationParametersDto.model_validate({"parameters": []});

		self.assertEqual([], dto.parameters);

	def test_parameters_is_required(self) -> None:
		"""Sin la lista, la validación falla."""
		with self.assertRaises(ValidationError):
			ApplicationParametersDto.model_validate({});

	def test_invalid_parameter_is_rejected(self) -> None:
		"""Un parámetro de la lista al que le falta un campo hace fallar la validación."""
		with self.assertRaises(ValidationError):
			ApplicationParametersDto.model_validate({"parameters": [{"type": "LANGUAGE"}]});

	# endregion PUBLIC METHODS

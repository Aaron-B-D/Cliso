import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import ApplicationParameterModificationDto;


class TestApplicationParameterModificationDto(unittest.TestCase):
	"""Pruebas de las validaciones del DTO de modificación de un parámetro de la aplicación."""

	# region PUBLIC METHODS

	def test_valid_data(self) -> None:
		"""Con un valor en texto es válido."""
		dto = ApplicationParameterModificationDto.model_validate({"value": "en-US"});

		self.assertEqual("en-US", dto.value);

	def test_value_is_required(self) -> None:
		"""Sin valor, la validación falla."""
		with self.assertRaises(ValidationError):
			ApplicationParameterModificationDto.model_validate({});

	def test_value_must_be_text(self) -> None:
		"""Un valor numérico (no texto) se rechaza: los valores viajan siempre como texto."""
		with self.assertRaises(ValidationError):
			ApplicationParameterModificationDto.model_validate({"value": 30000});

	def test_extra_fields_are_ignored(self) -> None:
		"""Los campos desconocidos (por ejemplo, el tipo, que va en la ruta) se ignoran."""
		dto = ApplicationParameterModificationDto.model_validate({"value": "x", "type": "LANGUAGE"});

		self.assertNotIn("type", dto.model_dump());

	# endregion PUBLIC METHODS

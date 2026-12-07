import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import ApplicationParameterDto;
from app.domain.models import ApplicationParameterType;


class TestApplicationParameterDto(unittest.TestCase):
	"""Pruebas de las validaciones del DTO de un parámetro de la aplicación."""

	# region PUBLIC METHODS

	def test_valid_data(self) -> None:
		"""Con tipo y valores es válido, y el tipo se convierte en el enumerado."""
		dto = ApplicationParameterDto.model_validate({"type": "LANGUAGE", "default_value": "es-ES", "value": "en-US"});

		self.assertEqual(ApplicationParameterType.LANGUAGE, dto.type);
		self.assertEqual("es-ES", dto.default_value);
		self.assertEqual("en-US", dto.value);

	def test_unknown_type_is_rejected(self) -> None:
		"""Un tipo de parámetro que no existe se rechaza."""
		with self.assertRaises(ValidationError):
			ApplicationParameterDto.model_validate({"type": "COLOR", "default_value": "a", "value": "b"});

	def test_each_field_is_required(self) -> None:
		"""Si falta el tipo, el valor por defecto o el valor, la validación falla."""
		for field_name in ["type", "default_value", "value"]:
			data: dict[str, object] = {"type": "LANGUAGE", "default_value": "a", "value": "b"};
			del data[field_name];

			with self.assertRaises(ValidationError):
				ApplicationParameterDto.model_validate(data);

	# endregion PUBLIC METHODS

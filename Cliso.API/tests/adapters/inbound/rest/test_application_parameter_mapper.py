import unittest;

from app.adapters.inbound.rest import ApplicationParameterMapper;
from app.domain.models import ApplicationParameterType;
from tests.builders import ApplicationParameterBuilder;


class TestApplicationParameterMapper(unittest.TestCase):
	"""Pruebas de la conversión de los parámetros de la aplicación de dominio en sus DTOs."""

	# region PUBLIC METHODS

	def test_to_parameter_dto_copies_every_field(self) -> None:
		"""Un parámetro se convierte copiando su tipo, su valor por defecto y su valor actual."""
		parameter = ApplicationParameterBuilder.build(
			ApplicationParameterType.LANGUAGE, default_value="es-ES", value="en-US"
		);

		dto = ApplicationParameterMapper.to_parameter_dto(parameter);

		self.assertEqual(ApplicationParameterType.LANGUAGE, dto.type);
		self.assertEqual("es-ES", dto.default_value);
		self.assertEqual("en-US", dto.value);

	def test_to_dto_converts_every_parameter_in_order(self) -> None:
		"""La lista completa se convierte parámetro a parámetro, respetando el orden."""
		parameters = ApplicationParameterBuilder.build_all();

		dto = ApplicationParameterMapper.to_dto(parameters);

		self.assertEqual(5, len(dto.parameters));
		self.assertEqual(
			[parameter.type for parameter in parameters], [parameter.type for parameter in dto.parameters]
		);
		self.assertEqual(
			[parameter.value for parameter in parameters], [parameter.value for parameter in dto.parameters]
		);

	def test_to_dto_with_empty_list(self) -> None:
		"""Una lista vacía da un DTO con una lista vacía."""
		dto = ApplicationParameterMapper.to_dto([]);

		self.assertEqual([], dto.parameters);

	# endregion PUBLIC METHODS

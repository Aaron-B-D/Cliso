import unittest;

from app.adapters.inbound.rest import BIMModelNamedPointDto, BIMModelNamedPointMapper, BIMModelPointDto, BIMModelPointMapper;
from app.domain.models import BIMModelNamedPoint, BIMModelPoint;


class TestBIMModelPointMapper(unittest.TestCase):
	"""Pruebas de la conversión entre los puntos del modelo BIM de dominio (con y sin nombre) y sus DTOs."""

	# region PUBLIC METHODS

	def test_point_to_dto_and_back_keeps_the_coordinates(self) -> None:
		"""Un punto sin nombre conserva sus tres coordenadas en la ida y la vuelta."""
		point = BIMModelPoint(x=1.5, y=-2.0, z=3.25);

		dto = BIMModelPointMapper.to_dto(point);

		self.assertEqual(BIMModelPointDto(x=1.5, y=-2.0, z=3.25), dto);
		self.assertEqual(point, BIMModelPointMapper.to_domain(dto));

	def test_named_point_to_dto_and_back_keeps_the_name_and_description(self) -> None:
		"""Un punto con nombre conserva coordenadas, nombre y descripción en la ida y la vuelta."""
		point = BIMModelNamedPoint(x=1.0, y=2.0, z=3.0, name="Puerta", description="Entrada principal");

		dto = BIMModelNamedPointMapper.to_dto(point);

		self.assertEqual(BIMModelNamedPointDto(x=1.0, y=2.0, z=3.0, name="Puerta", description="Entrada principal"), dto);
		self.assertEqual(point, BIMModelNamedPointMapper.to_domain(dto));

	# endregion PUBLIC METHODS

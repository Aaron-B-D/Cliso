import unittest;

from app.adapters.inbound.rest import ServerHealthMapper;
from app.domain.models import ServerHealthCode;


class TestServerHealthMapper(unittest.TestCase):
	"""Pruebas de la conversión del código de salud en su DTO."""

	# region PUBLIC METHODS

	def test_to_dto_copies_every_code(self) -> None:
		"""El DTO lleva el código tal cual, para cualquiera de los códigos."""
		for code in ServerHealthCode:
			with self.subTest(code=code):
				self.assertEqual(code, ServerHealthMapper.to_dto(code).code);

	def test_to_dto_json_carries_only_the_code(self) -> None:
		"""La respuesta solo lleva el código, sin cifras ni detalles internos."""
		dto = ServerHealthMapper.to_dto(ServerHealthCode.DATABASE_SLOW);

		self.assertEqual('{"code":"DATABASE_SLOW"}', dto.model_dump_json());

	# endregion PUBLIC METHODS

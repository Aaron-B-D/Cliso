import unittest;

from app.adapters.inbound.rest import SessionMapper;
from app.domain.models import Permission, UserRole;
from tests.builders import SessionBuilder;


class TestSessionMapper(unittest.TestCase):
	"""Pruebas de la conversión de la sesión de dominio en su DTO."""

	# region PUBLIC METHODS

	def test_to_dto_copies_user_data_and_permissions(self) -> None:
		"""El DTO lleva el id, el nick y el rol del usuario, y los permisos que se le pasan."""
		session = SessionBuilder.build(user_id=4, nick="ana", role=UserRole.ADMIN);
		permissions = [Permission.USERS_MANAGE, Permission.BIM_MODELS_READ];

		dto = SessionMapper.to_dto(session, permissions);

		self.assertEqual(4, dto.user_id);
		self.assertEqual("ana", dto.nick);
		self.assertEqual(UserRole.ADMIN, dto.role);
		self.assertEqual(permissions, dto.permissions);

	def test_to_dto_never_carries_the_token_or_the_ip(self) -> None:
		"""El token viaja solo en la cookie: ni el DTO ni su JSON lo contienen (tampoco la IP)."""
		session = SessionBuilder.build(token="token-muy-secreto", ip_address="10.0.0.9");

		dto = SessionMapper.to_dto(session, []);

		self.assertNotIn("token", dto.model_dump());
		self.assertNotIn("token-muy-secreto", dto.model_dump_json());
		self.assertNotIn("10.0.0.9", dto.model_dump_json());

	def test_to_dto_with_no_permissions(self) -> None:
		"""Una lista de permisos vacía se respeta."""
		session = SessionBuilder.build();

		dto = SessionMapper.to_dto(session, []);

		self.assertEqual([], dto.permissions);

	# endregion PUBLIC METHODS

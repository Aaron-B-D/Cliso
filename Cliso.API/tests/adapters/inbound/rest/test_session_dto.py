import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import SessionDto;
from app.domain.models import Permission, UserRole;


class TestSessionDto(unittest.TestCase):
	"""Pruebas del DTO de salida de una sesión."""

	# region PUBLIC METHODS

	def test_fields_do_not_include_token(self) -> None:
		"""El DTO no tiene campo de token: viaja solo en la cookie."""
		self.assertEqual({"user_id", "nick", "role", "permissions"}, set(SessionDto.model_fields.keys()));

	def test_valid_data(self) -> None:
		"""Con todos los campos se crea el DTO y los textos se convierten en enumerados."""
		dto = SessionDto.model_validate(
			{"user_id": 1, "nick": "ana", "role": "ADMIN", "permissions": ["USERS_MANAGE"]}
		);

		self.assertEqual(UserRole.ADMIN, dto.role);
		self.assertEqual([Permission.USERS_MANAGE], dto.permissions);

	def test_unknown_permission_is_rejected(self) -> None:
		"""Un permiso que no existe se rechaza."""
		with self.assertRaises(ValidationError):
			SessionDto.model_validate({"user_id": 1, "nick": "a", "role": "ADMIN", "permissions": ["VOLAR"]});

	def test_each_field_is_required(self) -> None:
		"""Si falta cualquier campo, la validación falla."""
		for field_name in ["user_id", "nick", "role", "permissions"]:
			data: dict[str, object] = {"user_id": 1, "nick": "a", "role": "ADMIN", "permissions": []};
			del data[field_name];

			with self.assertRaises(ValidationError):
				SessionDto.model_validate(data);

	# endregion PUBLIC METHODS

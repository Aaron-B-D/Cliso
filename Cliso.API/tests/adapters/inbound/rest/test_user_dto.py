import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import UserDto;
from app.domain.models import UserRole;


class TestUserDto(unittest.TestCase):
	"""Pruebas del DTO de salida de un usuario."""

	# region PUBLIC METHODS

	def test_fields_do_not_include_password(self) -> None:
		"""El DTO solo tiene los campos públicos: ninguno es una contraseña."""
		self.assertEqual(
			{"id", "nick", "name", "surname", "role", "active"}, set(UserDto.model_fields.keys())
		);

	def test_password_sent_in_the_input_is_dropped(self) -> None:
		"""Aunque llegue un campo `password`, no se queda en el DTO."""
		dto = UserDto.model_validate(
			{
				"id": 1,
				"nick": "ana",
				"name": "Ana",
				"surname": "López",
				"role": "ADMIN",
				"active": True,
				"password": "hash",
			}
		);

		self.assertNotIn("password", dto.model_dump());
		self.assertEqual(UserRole.ADMIN, dto.role);

	def test_each_field_is_required(self) -> None:
		"""Si falta cualquier campo, la validación falla."""
		for field_name in ["id", "nick", "name", "surname", "role", "active"]:
			data: dict[str, object] = {
				"id": 1,
				"nick": "ana",
				"name": "Ana",
				"surname": "López",
				"role": "ADMIN",
				"active": True,
			};
			del data[field_name];

			with self.assertRaises(ValidationError):
				UserDto.model_validate(data);

	# endregion PUBLIC METHODS

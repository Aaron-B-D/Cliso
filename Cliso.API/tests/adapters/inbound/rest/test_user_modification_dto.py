import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import UserModificationDto;
from app.domain.models import UserRole;


class TestUserModificationDto(unittest.TestCase):
	"""Pruebas de las validaciones del DTO de modificación de usuarios."""

	# region PUBLIC METHODS

	def test_password_is_optional(self) -> None:
		"""Sin contraseña, el DTO es válido y la contraseña queda en None."""
		dto = UserModificationDto.model_validate(
			{"nick": "ana", "name": "Ana", "surname": "López", "role": "ADMIN"}
		);

		self.assertIsNone(dto.password);
		self.assertEqual(UserRole.ADMIN, dto.role);

	def test_password_is_kept_when_given(self) -> None:
		"""Si se indica contraseña nueva, se conserva."""
		dto = UserModificationDto.model_validate(
			{"nick": "ana", "name": "Ana", "surname": "López", "role": "VIEWER", "password": "Nueva1234!"}
		);

		self.assertEqual("Nueva1234!", dto.password);

	def test_each_required_field_is_required(self) -> None:
		"""Si falta nick, nombre, apellidos o rol, la validación falla."""
		for field_name in ["nick", "name", "surname", "role"]:
			data: dict[str, object] = {"nick": "ana", "name": "Ana", "surname": "López", "role": "ADMIN"};
			del data[field_name];

			with self.assertRaises(ValidationError):
				UserModificationDto.model_validate(data);

	def test_unknown_role_is_rejected(self) -> None:
		"""Un rol que no existe se rechaza."""
		with self.assertRaises(ValidationError):
			UserModificationDto.model_validate({"nick": "a", "name": "A", "surname": "B", "role": "JEFE"});

	def test_password_of_wrong_type_is_rejected(self) -> None:
		"""Una contraseña que no es texto ni None se rechaza."""
		with self.assertRaises(ValidationError):
			UserModificationDto.model_validate(
				{"nick": "a", "name": "A", "surname": "B", "role": "ADMIN", "password": 1234}
			);

	def test_extra_fields_are_ignored(self) -> None:
		"""Los campos desconocidos se ignoran."""
		dto = UserModificationDto.model_validate(
			{"nick": "a", "name": "A", "surname": "B", "role": "ADMIN", "active": False}
		);

		self.assertNotIn("active", dto.model_dump());

	# endregion PUBLIC METHODS

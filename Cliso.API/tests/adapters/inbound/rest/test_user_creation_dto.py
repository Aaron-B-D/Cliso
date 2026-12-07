import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import UserCreationDto;
from app.domain.models import UserRole;


class TestUserCreationDto(unittest.TestCase):
	"""Pruebas de las validaciones del DTO de creación de usuarios."""

	# region PRIVATE METHODS

	def _valid_data(self) -> dict[str, object]:
		"""Devuelve los datos mínimos válidos para crear un usuario.

		Returns:
			Diccionario con todos los campos obligatorios.
		"""
		return {"nick": "ana", "name": "Ana", "surname": "López", "role": "OPERATOR", "password": "Clave1234!"};

	# endregion PRIVATE METHODS

	# region PUBLIC METHODS

	def test_valid_data(self) -> None:
		"""Con todos los campos se crea el DTO y el rol se convierte en el enumerado."""
		dto = UserCreationDto.model_validate(self._valid_data());

		self.assertEqual("ana", dto.nick);
		self.assertEqual(UserRole.OPERATOR, dto.role);
		self.assertEqual("Clave1234!", dto.password);

	def test_each_required_field_is_required(self) -> None:
		"""Si falta cualquiera de los cinco campos, la validación falla."""
		for field_name in ["nick", "name", "surname", "role", "password"]:
			data = self._valid_data();
			del data[field_name];

			with self.assertRaises(ValidationError):
				UserCreationDto.model_validate(data);

	def test_unknown_role_is_rejected(self) -> None:
		"""Un rol que no existe se rechaza."""
		data = self._valid_data();
		data["role"] = "SUPERADMIN";

		with self.assertRaises(ValidationError):
			UserCreationDto.model_validate(data);

	def test_wrong_type_is_rejected(self) -> None:
		"""Un nombre que no es texto se rechaza."""
		data = self._valid_data();
		data["name"] = 42;

		with self.assertRaises(ValidationError):
			UserCreationDto.model_validate(data);

	def test_extra_fields_are_ignored(self) -> None:
		"""Los campos desconocidos (por ejemplo, un id o `active`) se ignoran."""
		data = self._valid_data();
		data["id"] = 1;
		data["active"] = False;

		dto = UserCreationDto.model_validate(data);

		self.assertNotIn("id", dto.model_dump());
		self.assertNotIn("active", dto.model_dump());

	# endregion PUBLIC METHODS

import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import LoginDto;


class TestLoginDto(unittest.TestCase):
	"""Pruebas de las validaciones del DTO de inicio de sesión."""

	# region PUBLIC METHODS

	def test_valid_data(self) -> None:
		"""Con nick y contraseña correctos se crea el DTO."""
		dto = LoginDto.model_validate({"nick": "ana", "password": "Clave1234!"});

		self.assertEqual("ana", dto.nick);
		self.assertEqual("Clave1234!", dto.password);

	def test_nick_is_required(self) -> None:
		"""Sin nick, la validación falla."""
		with self.assertRaises(ValidationError):
			LoginDto.model_validate({"password": "Clave1234!"});

	def test_password_is_required(self) -> None:
		"""Sin contraseña, la validación falla."""
		with self.assertRaises(ValidationError):
			LoginDto.model_validate({"nick": "ana"});

	def test_nick_at_max_length_is_valid(self) -> None:
		"""Un nick de exactamente 50 caracteres es válido."""
		dto = LoginDto.model_validate({"nick": "a" * 50, "password": "x"});

		self.assertEqual(50, len(dto.nick));

	def test_nick_too_long_is_rejected(self) -> None:
		"""Un nick de más de 50 caracteres se rechaza."""
		with self.assertRaises(ValidationError):
			LoginDto.model_validate({"nick": "a" * 51, "password": "x"});

	def test_password_at_max_length_is_valid(self) -> None:
		"""Una contraseña de exactamente 1000 caracteres es válida."""
		dto = LoginDto.model_validate({"nick": "ana", "password": "p" * 1000});

		self.assertEqual(1000, len(dto.password));

	def test_password_too_long_is_rejected(self) -> None:
		"""Una contraseña de más de 1000 caracteres se rechaza (evita hashes en balde)."""
		with self.assertRaises(ValidationError):
			LoginDto.model_validate({"nick": "ana", "password": "p" * 1001});

	def test_wrong_type_is_rejected(self) -> None:
		"""Un nick que no es texto se rechaza."""
		with self.assertRaises(ValidationError):
			LoginDto.model_validate({"nick": 123, "password": "x"});

	def test_extra_fields_are_ignored(self) -> None:
		"""Los campos desconocidos se ignoran y no pasan al DTO."""
		dto = LoginDto.model_validate({"nick": "ana", "password": "x", "role": "ADMIN"});

		self.assertNotIn("role", dto.model_dump());

	# endregion PUBLIC METHODS

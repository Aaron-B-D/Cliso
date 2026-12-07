import unittest;

from app.adapters.inbound.rest import UserCreationDto, UserMapper, UserModificationDto;
from app.domain.models import UserRole;
from tests.builders import UserBuilder;


class TestUserMapper(unittest.TestCase):
	"""Pruebas de la conversión entre el usuario de dominio y sus DTOs."""

	# region PUBLIC METHODS

	def test_to_dto_copies_every_field(self) -> None:
		"""Al convertir a DTO se copian, campo a campo, los datos del usuario."""
		user = UserBuilder.build(id=5, nick="ana", name="Ana", surname="López", role=UserRole.ADMIN, active=False);

		dto = UserMapper.to_dto(user);

		self.assertEqual(5, dto.id);
		self.assertEqual("ana", dto.nick);
		self.assertEqual("Ana", dto.name);
		self.assertEqual("López", dto.surname);
		self.assertEqual(UserRole.ADMIN, dto.role);
		self.assertFalse(dto.active);

	def test_to_dto_never_carries_the_password(self) -> None:
		"""El DTO de salida no tiene campo de contraseña y su contenido no incluye el hash."""
		user = UserBuilder.build(id=5, password="hash-secreto");

		dto = UserMapper.to_dto(user);

		self.assertNotIn("password", dto.model_dump());
		self.assertNotIn("password", type(dto).model_fields);
		self.assertNotIn("hash-secreto", dto.model_dump_json());

	def test_to_dto_without_id_raises_value_error(self) -> None:
		"""Un usuario que aún no se ha guardado (sin id) no se puede convertir en DTO."""
		user = UserBuilder.build(id=None);

		with self.assertRaises(ValueError):
			UserMapper.to_dto(user);

	def test_to_domain_for_creation_copies_fields_and_blanks_password(self) -> None:
		"""Al crear, se copian los datos del DTO pero la contraseña del usuario de dominio sale vacía."""
		dto = UserCreationDto(
			nick="Luis", name="Luis", surname="Pérez", role=UserRole.OPERATOR, password="Clave1234!"
		);

		user = UserMapper.to_domain_for_creation(dto);

		self.assertEqual("Luis", user.nick);
		self.assertEqual("Luis", user.name);
		self.assertEqual("Pérez", user.surname);
		self.assertEqual(UserRole.OPERATOR, user.role);
		self.assertEqual("", user.password);

	def test_to_domain_for_creation_is_active_and_has_no_id(self) -> None:
		"""El usuario nuevo nace activo y sin id."""
		dto = UserCreationDto(nick="luis", name="L", surname="P", role=UserRole.VIEWER, password="Clave1234!");

		user = UserMapper.to_domain_for_creation(dto);

		self.assertIsNone(user.id);
		self.assertTrue(user.active);
		self.assertIsNone(user.update_date);

	def test_to_domain_for_modification_copies_fields_and_blanks_password(self) -> None:
		"""Al modificar, la contraseña del DTO (si la hay) no pasa al dominio: va aparte, en texto plano."""
		dto = UserModificationDto(
			nick="ana", name="Ana M.", surname="Gil", role=UserRole.VIEWER, password="NuevaClave1!"
		);

		user = UserMapper.to_domain_for_modification(dto);

		self.assertEqual("ana", user.nick);
		self.assertEqual("Ana M.", user.name);
		self.assertEqual("Gil", user.surname);
		self.assertEqual(UserRole.VIEWER, user.role);
		self.assertEqual("", user.password);
		self.assertIsNone(user.id);

	def test_to_domain_for_modification_without_password(self) -> None:
		"""Si el DTO no trae contraseña, la conversión funciona igual y el dominio sale con contraseña vacía."""
		dto = UserModificationDto(nick="ana", name="Ana", surname="Gil", role=UserRole.ADMIN);

		user = UserMapper.to_domain_for_modification(dto);

		self.assertEqual("", user.password);

	# endregion PUBLIC METHODS

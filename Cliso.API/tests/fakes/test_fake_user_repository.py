import unittest;

from app.application.exceptions import PersistenceError, UserAlreadyExistsError, UserNotFoundError;
from app.domain.models import UserRole;
from tests.builders import UserBuilder;
from tests.fakes import FakeUserRepository;


class TestFakeUserRepository(unittest.TestCase):
	"""Pruebas de humo: el doble de usuarios cumple el contrato del repositorio."""

	def setUp(self) -> None:
		"""Crea un repositorio vacío."""
		self.repository = FakeUserRepository();

	def test_add_assigns_id_and_get_by_id_returns_copy(self) -> None:
		"""Añadir asigna el id y get_by_id devuelve una copia independiente."""
		added = self.repository.add(UserBuilder.build(nick="ana"));
		self.assertEqual(1, added.id);
		found = self.repository.get_by_id(1);
		found.name = "Cambiado";
		self.assertEqual("Nombre", self.repository.get_by_id(1).name);

	def test_add_duplicated_nick_raises(self) -> None:
		"""Añadir un nick repetido lanza UserAlreadyExistsError."""
		self.repository.add(UserBuilder.build(nick="ana"));
		with self.assertRaises(UserAlreadyExistsError):
			self.repository.add(UserBuilder.build(nick="ana"));

	def test_get_all_returns_active_sorted_by_nick(self) -> None:
		"""get_all devuelve solo los activos, ordenados por nick."""
		self.repository.add(UserBuilder.build(nick="carlos"));
		self.repository.add(UserBuilder.build(nick="ana"));
		removed = self.repository.add(UserBuilder.build(nick="berta"));
		self.repository.deactivate(removed.id or 0);
		nicks = [user.nick for user in self.repository.get_all()];
		self.assertEqual(["ana", "carlos"], nicks);

	def test_get_by_id_inactive_needs_include_inactive(self) -> None:
		"""Un usuario inactivo solo se encuentra con include_inactive."""
		added = self.repository.add(UserBuilder.build(nick="ana"));
		self.repository.deactivate(added.id or 0);
		with self.assertRaises(UserNotFoundError):
			self.repository.get_by_id(added.id or 0);
		self.assertFalse(self.repository.get_by_id(added.id or 0, include_inactive=True).active);

	def test_get_by_nick_not_found_raises(self) -> None:
		"""Buscar un nick inexistente lanza UserNotFoundError."""
		with self.assertRaises(UserNotFoundError):
			self.repository.get_by_nick("nadie");

	def test_update_changes_fields_but_not_nick(self) -> None:
		"""update cambia nombre, apellidos, contraseña y rol, no el nick, y anota la fecha."""
		added = self.repository.add(UserBuilder.build(nick="ana"));
		changes = UserBuilder.build(id=added.id, nick="otro", name="Nuevo", role=UserRole.VIEWER);
		self.repository.update(changes);
		stored = self.repository.get_by_id(added.id or 0);
		self.assertEqual("ana", stored.nick);
		self.assertEqual("Nuevo", stored.name);
		self.assertEqual(UserRole.VIEWER, stored.role);
		self.assertIsNotNone(stored.update_date);

	def test_update_deactivate_delete_missing_raise(self) -> None:
		"""update, deactivate y delete de un id inexistente lanzan UserNotFoundError."""
		with self.assertRaises(UserNotFoundError):
			self.repository.update(UserBuilder.build(id=99));
		with self.assertRaises(UserNotFoundError):
			self.repository.deactivate(99);
		with self.assertRaises(UserNotFoundError):
			self.repository.delete(99);

	def test_delete_removes_even_inactive(self) -> None:
		"""delete borra de verdad, aunque el usuario esté inactivo."""
		added = self.repository.add(UserBuilder.build(nick="ana"));
		self.repository.deactivate(added.id or 0);
		self.repository.delete(added.id or 0);
		with self.assertRaises(UserNotFoundError):
			self.repository.get_by_id(added.id or 0, include_inactive=True);

	def test_error_to_raise_is_raised(self) -> None:
		"""Con error_to_raise configurado, las operaciones lanzan esa excepción."""
		self.repository.error_to_raise = PersistenceError("fallo simulado");
		with self.assertRaises(PersistenceError):
			self.repository.get_all();

	def test_initial_users_keep_their_id(self) -> None:
		"""Los usuarios iniciales con id lo conservan y el siguiente add sigue la numeración."""
		repository = FakeUserRepository([UserBuilder.build(id=5, nick="ana")]);
		added = repository.add(UserBuilder.build(nick="berta"));
		self.assertEqual("ana", repository.get_by_id(5).nick);
		self.assertEqual(6, added.id);

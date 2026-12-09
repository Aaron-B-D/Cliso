import io;
import shutil;
import sys;
import tempfile;
import unittest;
from pathlib import Path;
from unittest.mock import Mock;

from app.application.exceptions import (
	PermissionDeniedError,
	PersistenceError,
	UserAlreadyExistsError,
	UserNotFoundError,
	UserPasswordValidationError,
	UserProtectedError,
	UserSelfDeletionError,
	UserValidationError,
);
from app.application.ports.inbound import AuthServiceBase;
from app.application.use_cases import PermissionService, UserService;
from app.domain.models import PasswordRequirement, Session, UserRole;
from app.logger import Logger, LogLevel;
from app.utils import PasswordUtils;
from tests.builders import SessionBuilder, UserBuilder;
from tests.fakes import FakeUserRepository;


class TestUserService(unittest.TestCase):
	"""Pruebas de las reglas de negocio de `UserService`, con repositorio en memoria y permisos reales."""

	# region PRIVATE CONSTANTS

	_VALID_PASSWORD = "Abcdef1!x";
	"""Contraseña que cumple todos los requisitos (se usa en las pruebas que no hablan de contraseñas)."""

	# endregion PRIVATE CONSTANTS

	# region PUBLIC METHODS

	def setUp(self) -> None:
		"""Prepara el logger en una carpeta temporal, el repositorio con cuatro usuarios y el servicio."""
		self._temp_directory = tempfile.mkdtemp();
		self._original_stderr = sys.stderr;
		sys.stderr = io.StringIO();
		Logger.setup(Path(self._temp_directory) / "test.log", LogLevel.DEBUG);
		self.addCleanup(Logger.close);

		self._repository = FakeUserRepository(
			[
				UserBuilder.admin(id=1, nick="admin"),
				UserBuilder.operator(id=2, nick="operador"),
				UserBuilder.viewer(id=3, nick="visor"),
				UserBuilder.build(id=4, nick="ana", name="Ana", surname="Pérez", role=UserRole.OPERATOR),
			]
		);
		# Doble del servicio de autenticación: solo nos interesa si se le pide cerrar sesiones.
		self._auth_service = Mock(spec=AuthServiceBase);
		self._service = UserService(self._repository, self._auth_service, PermissionService());

		# Sesión de un administrador distinto del usuario protegido, para poder borrar a "admin" en las pruebas.
		self._admin_session = SessionBuilder.build(user_id=10, nick="jefe", role=UserRole.ADMIN);

	def tearDown(self) -> None:
		"""Cierra el logger, restaura la consola y borra la carpeta temporal."""
		Logger.close();
		sys.stderr = self._original_stderr;
		shutil.rmtree(self._temp_directory, ignore_errors=True);

	# Consulta: get_users y get_user.

	def test_get_users_returns_active_users(self) -> None:
		"""Un administrador recibe los usuarios activos, sin los borrados lógicamente."""
		self._repository.deactivate(3);

		users = self._service.get_users(self._admin_session);

		self.assertEqual(["admin", "ana", "operador"], [user.nick for user in users]);

	def test_get_user_returns_user_by_id(self) -> None:
		"""Se recupera un usuario por su identificador."""
		user = self._service.get_user(self._admin_session, 4);

		self.assertEqual("ana", user.nick);

	def test_get_user_raises_when_not_found(self) -> None:
		"""Un identificador inexistente lanza UserNotFoundError."""
		with self.assertRaises(UserNotFoundError):
			self._service.get_user(self._admin_session, 999);

	def test_get_user_raises_when_inactive(self) -> None:
		"""Un usuario borrado lógicamente no se encuentra."""
		self._repository.deactivate(4);

		with self.assertRaises(UserNotFoundError):
			self._service.get_user(self._admin_session, 4);

	# Permisos por rol.

	def test_operations_denied_for_non_admin_roles(self) -> None:
		"""Operador y visor no pueden gestionar usuarios: ninguna operación se ejecuta."""
		new_user = UserBuilder.build(nick="nuevo");
		for role in [UserRole.OPERATOR, UserRole.VIEWER]:
			session = SessionBuilder.for_role(role, user_id=20);

			with self.assertRaises(PermissionDeniedError):
				self._service.get_users(session);
			with self.assertRaises(PermissionDeniedError):
				self._service.get_user(session, 4);
			with self.assertRaises(PermissionDeniedError):
				self._service.add_user(session, new_user, self._VALID_PASSWORD);
			with self.assertRaises(PermissionDeniedError):
				self._service.update_user(session, 4, UserBuilder.build(nick="ana"), None);
			with self.assertRaises(PermissionDeniedError):
				self._service.delete_user(session, 4, False);

		# Nada ha cambiado en el almacén.
		self.assertEqual(4, len(self._repository.get_all()));

	# Alta: add_user.

	def test_add_user_saves_with_id_and_hashed_password(self) -> None:
		"""Al añadir, el usuario recibe id y su contraseña se guarda hasheada (verificable), no en claro."""
		new_user = UserBuilder.build(nick="nuevo", name="Nuevo", surname="Usuario");

		saved = self._service.add_user(self._admin_session, new_user, self._VALID_PASSWORD);

		self.assertIsNotNone(saved.id);
		self.assertNotEqual(self._VALID_PASSWORD, saved.password);
		self.assertTrue(PasswordUtils.verify(self._VALID_PASSWORD, saved.password));
		self.assertEqual("nuevo", self._repository.get_by_nick("nuevo").nick);

	def test_add_user_ignores_password_field_of_user(self) -> None:
		"""El campo `password` del usuario recibido se sustituye por el hash de la contraseña indicada."""
		new_user = UserBuilder.build(nick="nuevo", password="texto-que-debe-ignorarse");

		saved = self._service.add_user(self._admin_session, new_user, self._VALID_PASSWORD);

		self.assertNotEqual("texto-que-debe-ignorarse", saved.password);
		self.assertTrue(PasswordUtils.verify(self._VALID_PASSWORD, saved.password));

	def test_add_user_normalizes_nick_and_trims_texts(self) -> None:
		"""El nick se guarda en minúsculas y sin espacios; nombre y apellidos, sin espacios."""
		new_user = UserBuilder.build(nick="  NuEvO  ", name="  Nuevo ", surname=" Usuario  ");

		saved = self._service.add_user(self._admin_session, new_user, self._VALID_PASSWORD);

		self.assertEqual("nuevo", saved.nick);
		self.assertEqual("Nuevo", saved.name);
		self.assertEqual("Usuario", saved.surname);

	def test_add_user_accepts_texts_at_max_length(self) -> None:
		"""Nick de 50, nombre de 100 y apellidos de 150 caracteres (el límite) son válidos."""
		new_user = UserBuilder.build(nick="n" * 50, name="a" * 100, surname="b" * 150);

		saved = self._service.add_user(self._admin_session, new_user, self._VALID_PASSWORD);

		self.assertEqual(50, len(saved.nick));

	def test_add_user_raises_when_nick_empty_or_blank(self) -> None:
		"""Un nick vacío o solo de espacios no es válido."""
		for nick in ["", "   "]:
			with self.assertRaises(UserValidationError):
				self._service.add_user(self._admin_session, UserBuilder.build(nick=nick), self._VALID_PASSWORD);

	def test_add_user_raises_when_nick_too_long(self) -> None:
		"""Un nick de 51 caracteres supera el límite."""
		with self.assertRaises(UserValidationError):
			self._service.add_user(self._admin_session, UserBuilder.build(nick="n" * 51), self._VALID_PASSWORD);

	def test_add_user_raises_when_name_empty_or_too_long(self) -> None:
		"""El nombre no puede estar vacío ni pasar de 100 caracteres."""
		for name in ["", "  ", "a" * 101]:
			with self.assertRaises(UserValidationError):
				self._service.add_user(
					self._admin_session, UserBuilder.build(nick="nuevo", name=name), self._VALID_PASSWORD
				);

	def test_add_user_raises_when_surname_empty_or_too_long(self) -> None:
		"""Los apellidos no pueden estar vacíos ni pasar de 150 caracteres."""
		for surname in ["", "  ", "b" * 151]:
			with self.assertRaises(UserValidationError):
				self._service.add_user(
					self._admin_session, UserBuilder.build(nick="nuevo", surname=surname), self._VALID_PASSWORD
				);

	def test_add_user_raises_when_password_too_weak(self) -> None:
		"""Una contraseña que no cumple los requisitos lanza UserPasswordValidationError con los incumplidos."""
		with self.assertRaises(UserPasswordValidationError) as context:
			self._service.add_user(self._admin_session, UserBuilder.build(nick="nuevo"), "abc");

		self.assertIn(PasswordRequirement.MIN_LENGTH, context.exception.requirements);
		self.assertIn(PasswordRequirement.UPPERCASE, context.exception.requirements);
		self.assertNotIn(PasswordRequirement.LOWERCASE, context.exception.requirements);

	def test_add_user_does_not_save_when_validation_fails(self) -> None:
		"""Si la validación falla no se guarda nada."""
		with self.assertRaises(UserPasswordValidationError):
			self._service.add_user(self._admin_session, UserBuilder.build(nick="nuevo"), "abc");

		with self.assertRaises(UserNotFoundError):
			self._repository.get_by_nick("nuevo");

	def test_add_user_raises_when_nick_already_exists(self) -> None:
		"""Un nick ya usado lanza UserAlreadyExistsError, aunque cambien las mayúsculas."""
		with self.assertRaises(UserAlreadyExistsError):
			self._service.add_user(self._admin_session, UserBuilder.build(nick="ANA"), self._VALID_PASSWORD);

	def test_add_user_propagates_persistence_error(self) -> None:
		"""Un fallo del almacenamiento se propaga como PersistenceError."""
		self._repository.error_to_raise = PersistenceError("fallo simulado");

		with self.assertRaises(PersistenceError):
			self._service.add_user(self._admin_session, UserBuilder.build(nick="nuevo"), self._VALID_PASSWORD);

	# Modificación: update_user.

	def test_update_user_changes_name_surname_and_role(self) -> None:
		"""Se modifican nombre, apellidos y rol, y se conserva la contraseña si no se indica otra."""
		changes = UserBuilder.build(nick="ana", name="  Ana María ", surname="García", role=UserRole.VIEWER);

		updated = self._service.update_user(self._admin_session, 4, changes, None);

		stored = self._repository.get_by_id(4);
		self.assertEqual("Ana María", updated.name);
		self.assertEqual("García", stored.surname);
		self.assertEqual(UserRole.VIEWER, stored.role);
		self.assertEqual(UserBuilder.DEFAULT_PASSWORD_HASH, stored.password);

	def test_update_user_changes_password_when_given(self) -> None:
		"""Con contraseña nueva, se guarda su hash."""
		changes = UserBuilder.build(nick="ana", name="Ana", surname="Pérez");

		self._service.update_user(self._admin_session, 4, changes, self._VALID_PASSWORD);

		stored = self._repository.get_by_id(4);
		self.assertTrue(PasswordUtils.verify(self._VALID_PASSWORD, stored.password));

	def test_update_user_raises_when_new_password_weak(self) -> None:
		"""Una contraseña nueva débil se rechaza y no se modifica nada."""
		changes = UserBuilder.build(nick="ana", name="Otro nombre", surname="Pérez");

		with self.assertRaises(UserPasswordValidationError):
			self._service.update_user(self._admin_session, 4, changes, "corta");

		self.assertEqual("Ana", self._repository.get_by_id(4).name);

	def test_update_user_raises_when_nick_changes(self) -> None:
		"""El nick no se puede cambiar."""
		changes = UserBuilder.build(nick="otro-nick", name="Ana", surname="Pérez");

		with self.assertRaises(UserValidationError):
			self._service.update_user(self._admin_session, 4, changes, None);

	def test_update_user_accepts_same_nick_with_different_case(self) -> None:
		"""El nick se normaliza a minúsculas antes de compararlo, así que 'ANA' equivale a 'ana'."""
		changes = UserBuilder.build(nick="ANA", name="Ana", surname="Pérez");

		updated = self._service.update_user(self._admin_session, 4, changes, None);

		self.assertEqual("ana", updated.nick);

	def test_update_user_raises_when_name_or_surname_invalid(self) -> None:
		"""Nombre o apellidos vacíos lanzan UserValidationError."""
		with self.assertRaises(UserValidationError):
			self._service.update_user(
				self._admin_session, 4, UserBuilder.build(nick="ana", name="", surname="Pérez"), None
			);
		with self.assertRaises(UserValidationError):
			self._service.update_user(
				self._admin_session, 4, UserBuilder.build(nick="ana", name="Ana", surname=""), None
			);

	def test_update_user_raises_when_not_found(self) -> None:
		"""Modificar un usuario inexistente lanza UserNotFoundError."""
		with self.assertRaises(UserNotFoundError):
			self._service.update_user(self._admin_session, 999, UserBuilder.build(nick="ana"), None);

	def test_update_user_raises_when_changing_role_of_protected_user(self) -> None:
		"""El usuario protegido no puede cambiar de rol."""
		changes = UserBuilder.build(nick="admin", role=UserRole.VIEWER);

		with self.assertRaises(UserProtectedError):
			self._service.update_user(self._admin_session, 1, changes, None);

		self.assertEqual(UserRole.ADMIN, self._repository.get_by_id(1).role);

	def test_update_user_allows_protected_user_to_change_data_keeping_role(self) -> None:
		"""El usuario protegido sí puede cambiar sus datos si mantiene el rol."""
		changes = UserBuilder.build(nick="admin", name="Administrador", role=UserRole.ADMIN);

		updated = self._service.update_user(self._admin_session, 1, changes, None);

		self.assertEqual("Administrador", updated.name);

	def test_update_user_closes_sessions_only_when_role_changes(self) -> None:
		"""Al cambiar de rol se cierran las sesiones del usuario; si el rol no cambia, no."""
		same_role = UserBuilder.build(nick="ana", name="Ana", role=UserRole.OPERATOR);
		self._service.update_user(self._admin_session, 4, same_role, None);
		self._auth_service.close_user_sessions.assert_not_called();

		new_role = UserBuilder.build(nick="ana", name="Ana", role=UserRole.VIEWER);
		self._service.update_user(self._admin_session, 4, new_role, None);
		self._auth_service.close_user_sessions.assert_called_once_with(4);

	def test_update_user_closes_sessions_when_password_changes(self) -> None:
		"""Al cambiar la contraseña se cierran las sesiones del usuario, aunque el rol no cambie."""
		same_role = UserBuilder.build(nick="ana", name="Ana", role=UserRole.OPERATOR);

		self._service.update_user(self._admin_session, 4, same_role, "NuevaClave1!");

		self._auth_service.close_user_sessions.assert_called_once_with(4);

	def test_update_user_propagates_persistence_error(self) -> None:
		"""Un fallo del almacenamiento se propaga como PersistenceError."""
		self._repository.error_to_raise = PersistenceError("fallo simulado");

		with self.assertRaises(PersistenceError):
			self._service.update_user(self._admin_session, 4, UserBuilder.build(nick="ana"), None);

	# Baja: delete_user.

	def test_delete_user_soft_deletes_and_closes_sessions(self) -> None:
		"""Sin `force`, el usuario queda inactivo (se conserva) y se cierran sus sesiones."""
		self._service.delete_user(self._admin_session, 4, False);

		self.assertFalse(self._repository.get_by_id(4, include_inactive=True).active);
		with self.assertRaises(UserNotFoundError):
			self._repository.get_by_id(4);
		self._auth_service.close_user_sessions.assert_called_once_with(4);

	def test_delete_user_with_force_removes_it_for_good(self) -> None:
		"""Con `force`, el usuario desaparece del todo y se cierran sus sesiones."""
		self._service.delete_user(self._admin_session, 4, True);

		with self.assertRaises(UserNotFoundError):
			self._repository.get_by_id(4, include_inactive=True);
		self._auth_service.close_user_sessions.assert_called_once_with(4);

	def test_delete_user_with_force_can_remove_inactive_user(self) -> None:
		"""Un usuario ya desactivado se puede borrar definitivamente."""
		self._repository.deactivate(4);

		self._service.delete_user(self._admin_session, 4, True);

		with self.assertRaises(UserNotFoundError):
			self._repository.get_by_id(4, include_inactive=True);

	def test_delete_user_raises_when_deleting_oneself(self) -> None:
		"""Un usuario no puede borrarse a sí mismo, ni lógica ni definitivamente."""
		own_session: Session = SessionBuilder.for_user(self._repository.get_by_id(4), token="t");
		own_session.role = UserRole.ADMIN;

		with self.assertRaises(UserSelfDeletionError):
			self._service.delete_user(own_session, 4, False);
		with self.assertRaises(UserSelfDeletionError):
			self._service.delete_user(own_session, 4, True);

		self.assertTrue(self._repository.get_by_id(4).active);
		self._auth_service.close_user_sessions.assert_not_called();

	def test_delete_user_raises_when_protected(self) -> None:
		"""El usuario protegido no se puede borrar, ni lógica ni definitivamente."""
		with self.assertRaises(UserProtectedError):
			self._service.delete_user(self._admin_session, 1, False);
		with self.assertRaises(UserProtectedError):
			self._service.delete_user(self._admin_session, 1, True);

		self.assertTrue(self._repository.get_by_id(1).active);
		self._auth_service.close_user_sessions.assert_not_called();

	def test_delete_user_raises_when_not_found(self) -> None:
		"""Borrar un usuario inexistente lanza UserNotFoundError."""
		with self.assertRaises(UserNotFoundError):
			self._service.delete_user(self._admin_session, 999, False);

	def test_delete_user_propagates_persistence_error(self) -> None:
		"""Un fallo del almacenamiento se propaga como PersistenceError."""
		self._repository.error_to_raise = PersistenceError("fallo simulado");

		with self.assertRaises(PersistenceError):
			self._service.delete_user(self._admin_session, 4, False);

	# endregion PUBLIC METHODS

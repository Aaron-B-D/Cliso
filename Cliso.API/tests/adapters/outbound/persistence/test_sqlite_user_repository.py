import unittest;
from datetime import datetime;
from pathlib import Path;

from app.adapters.outbound.persistence import SQLiteAdapter, SQLiteUserRepository;
from app.application.exceptions import PersistenceError, UserAlreadyExistsError, UserNotFoundError;
from app.domain.models import UserRole;
from tests.builders import UserBuilder;
from tests.helpers import TemporarySqliteDatabase;


class TestSQLiteUserRepository(unittest.TestCase):
	"""Pruebas de `SQLiteUserRepository` con una base de datos SQLite real en una carpeta temporal."""

	# region SETUP

	def setUp(self) -> None:
		"""Crea la base de datos temporal y el repositorio."""
		self._database = TemporarySqliteDatabase();
		self._database.create();
		self._repository = SQLiteUserRepository(self._database.connect_provider());

	def tearDown(self) -> None:
		"""Borra la base de datos temporal."""
		self._database.dispose();

	# endregion SETUP

	# region TESTS: GET ALL

	def test_get_all_is_empty_on_a_new_database(self) -> None:
		"""Sin usuarios guardados, `get_all` devuelve una lista vacía."""
		self.assertEqual([], self._repository.get_all());

	def test_get_all_orders_by_nick(self) -> None:
		"""`get_all` devuelve los usuarios ordenados por nick, no por orden de inserción."""
		self._repository.add(UserBuilder.build(nick="carlos"));
		self._repository.add(UserBuilder.build(nick="ana"));
		self._repository.add(UserBuilder.build(nick="berta"));

		nicks = [user.nick for user in self._repository.get_all()];

		self.assertEqual(["ana", "berta", "carlos"], nicks);

	def test_get_all_returns_only_active_users(self) -> None:
		"""`get_all` no devuelve los usuarios borrados lógicamente."""
		self._repository.add(UserBuilder.build(nick="ana"));
		removed = self._repository.add(UserBuilder.build(nick="berta"));
		self._repository.deactivate(self._get_id(removed.id));

		nicks = [user.nick for user in self._repository.get_all()];

		self.assertEqual(["ana"], nicks);

	# endregion TESTS: GET ALL

	# region TESTS: GET BY ID

	def test_get_by_id_returns_all_the_fields(self) -> None:
		"""`get_by_id` devuelve el usuario con todos sus campos tal como se guardaron."""
		creation_date = datetime(2024, 5, 6, 7, 8, 9);
		saved = self._repository.add(
			UserBuilder.build(
				nick="ana",
				name="Ana",
				surname="García López",
				password="hash-ana",
				role=UserRole.ADMIN,
				creation_date=creation_date,
			)
		);

		found = self._repository.get_by_id(self._get_id(saved.id));

		self.assertEqual(saved.id, found.id);
		self.assertEqual("ana", found.nick);
		self.assertEqual("Ana", found.name);
		self.assertEqual("García López", found.surname);
		self.assertEqual("hash-ana", found.password);
		self.assertEqual(UserRole.ADMIN, found.role);
		self.assertTrue(found.active);
		self.assertEqual(creation_date, found.creation_date);
		self.assertIsNone(found.update_date);

	def test_get_by_id_raises_if_the_user_does_not_exist(self) -> None:
		"""`get_by_id` lanza `UserNotFoundError` si no hay ningún usuario con ese id."""
		with self.assertRaises(UserNotFoundError):
			self._repository.get_by_id(999);

	def test_get_by_id_raises_for_an_inactive_user_by_default(self) -> None:
		"""Un usuario borrado lógicamente no se encuentra si no se pide `include_inactive`."""
		saved = self._repository.add(UserBuilder.build(nick="ana"));
		self._repository.deactivate(self._get_id(saved.id));

		with self.assertRaises(UserNotFoundError):
			self._repository.get_by_id(self._get_id(saved.id));

	def test_get_by_id_finds_an_inactive_user_with_include_inactive(self) -> None:
		"""Con `include_inactive=True`, `get_by_id` encuentra al usuario borrado lógicamente."""
		saved = self._repository.add(UserBuilder.build(nick="ana"));
		self._repository.deactivate(self._get_id(saved.id));

		found = self._repository.get_by_id(self._get_id(saved.id), include_inactive=True);

		self.assertEqual("ana", found.nick);
		self.assertFalse(found.active);

	# endregion TESTS: GET BY ID

	# region TESTS: GET BY NICK

	def test_get_by_nick_returns_the_user(self) -> None:
		"""`get_by_nick` devuelve el usuario activo con ese nick."""
		saved = self._repository.add(UserBuilder.build(nick="ana"));

		found = self._repository.get_by_nick("ana");

		self.assertEqual(saved.id, found.id);

	def test_get_by_nick_raises_if_the_user_does_not_exist(self) -> None:
		"""`get_by_nick` lanza `UserNotFoundError` si no hay ningún usuario con ese nick."""
		with self.assertRaises(UserNotFoundError):
			self._repository.get_by_nick("nadie");

	def test_get_by_nick_raises_for_an_inactive_user(self) -> None:
		"""`get_by_nick` no encuentra a un usuario borrado lógicamente."""
		saved = self._repository.add(UserBuilder.build(nick="ana"));
		self._repository.deactivate(self._get_id(saved.id));

		with self.assertRaises(UserNotFoundError):
			self._repository.get_by_nick("ana");

	# endregion TESTS: GET BY NICK

	# region TESTS: ADD

	def test_add_assigns_an_id_and_returns_the_same_user(self) -> None:
		"""`add` asigna el id de la base de datos al usuario recibido y lo devuelve."""
		user = UserBuilder.build(nick="ana");

		saved = self._repository.add(user);

		self.assertIs(user, saved);
		self.assertIsNotNone(saved.id);

	def test_add_assigns_different_ids(self) -> None:
		"""Cada usuario nuevo recibe un id distinto."""
		first = self._repository.add(UserBuilder.build(nick="ana"));
		second = self._repository.add(UserBuilder.build(nick="berta"));

		self.assertNotEqual(first.id, second.id);

	def test_add_raises_if_the_nick_already_exists(self) -> None:
		"""`add` lanza `UserAlreadyExistsError` si ya hay un usuario activo con ese nick, y no guarda nada más."""
		self._repository.add(UserBuilder.build(nick="ana"));

		with self.assertRaises(UserAlreadyExistsError):
			self._repository.add(UserBuilder.build(nick="ana"));

		self.assertEqual(1, len(self._repository.get_all()));

	def test_add_raises_if_the_nick_belongs_to_an_inactive_user(self) -> None:
		"""El nick es único también entre los usuarios inactivos: no se puede reutilizar."""
		saved = self._repository.add(UserBuilder.build(nick="ana"));
		self._repository.deactivate(self._get_id(saved.id));

		with self.assertRaises(UserAlreadyExistsError):
			self._repository.add(UserBuilder.build(nick="ana"));

	def test_add_saves_the_active_flag(self) -> None:
		"""`add` respeta el campo `active` del usuario recibido."""
		saved = self._repository.add(UserBuilder.build(nick="ana", active=False));

		found = self._repository.get_by_id(self._get_id(saved.id), include_inactive=True);

		self.assertFalse(found.active);

	# endregion TESTS: ADD

	# region TESTS: UPDATE

	def test_update_changes_name_surname_password_and_role(self) -> None:
		"""`update` guarda los cambios de nombre, apellidos, contraseña y rol."""
		saved = self._repository.add(UserBuilder.build(nick="ana", role=UserRole.VIEWER));
		saved.name = "Nuevo";
		saved.surname = "Apellido nuevo";
		saved.password = "hash-nuevo";
		saved.role = UserRole.ADMIN;

		self._repository.update(saved);

		found = self._repository.get_by_id(self._get_id(saved.id));
		self.assertEqual("Nuevo", found.name);
		self.assertEqual("Apellido nuevo", found.surname);
		self.assertEqual("hash-nuevo", found.password);
		self.assertEqual(UserRole.ADMIN, found.role);

	def test_update_does_not_change_the_nick(self) -> None:
		"""`update` nunca cambia el nick."""
		saved = self._repository.add(UserBuilder.build(nick="ana"));
		saved.nick = "otro";

		self._repository.update(saved);

		found = self._repository.get_by_id(self._get_id(saved.id));
		self.assertEqual("ana", found.nick);

	def test_update_sets_the_update_date(self) -> None:
		"""`update` anota la fecha de modificación, en el usuario y en la base de datos."""
		saved = self._repository.add(UserBuilder.build(nick="ana"));
		before = datetime.now();

		self._repository.update(saved);

		found = self._repository.get_by_id(self._get_id(saved.id));
		self.assertIsNotNone(found.update_date);
		self.assertEqual(saved.update_date, found.update_date);
		self.assertGreaterEqual(found.update_date or datetime.min, before);

	def test_update_raises_if_the_user_does_not_exist(self) -> None:
		"""`update` lanza `UserNotFoundError` si no hay ningún usuario con ese id."""
		with self.assertRaises(UserNotFoundError):
			self._repository.update(UserBuilder.build(id=999, nick="nadie"));

	def test_update_raises_for_an_inactive_user(self) -> None:
		"""`update` no modifica a un usuario borrado lógicamente."""
		saved = self._repository.add(UserBuilder.build(nick="ana"));
		self._repository.deactivate(self._get_id(saved.id));

		with self.assertRaises(UserNotFoundError):
			self._repository.update(saved);

	# endregion TESTS: UPDATE

	# region TESTS: DEACTIVATE

	def test_deactivate_keeps_the_data_and_sets_the_update_date(self) -> None:
		"""`deactivate` deja el usuario inactivo, conserva sus datos y anota la fecha de modificación."""
		saved = self._repository.add(UserBuilder.build(nick="ana", name="Ana"));

		self._repository.deactivate(self._get_id(saved.id));

		found = self._repository.get_by_id(self._get_id(saved.id), include_inactive=True);
		self.assertFalse(found.active);
		self.assertEqual("Ana", found.name);
		self.assertIsNotNone(found.update_date);

	def test_deactivate_raises_if_the_user_does_not_exist(self) -> None:
		"""`deactivate` lanza `UserNotFoundError` si no hay ningún usuario con ese id."""
		with self.assertRaises(UserNotFoundError):
			self._repository.deactivate(999);

	def test_deactivate_twice_raises(self) -> None:
		"""Desactivar un usuario ya inactivo lanza `UserNotFoundError`."""
		saved = self._repository.add(UserBuilder.build(nick="ana"));
		self._repository.deactivate(self._get_id(saved.id));

		with self.assertRaises(UserNotFoundError):
			self._repository.deactivate(self._get_id(saved.id));

	# endregion TESTS: DEACTIVATE

	# region TESTS: DELETE

	def test_delete_removes_an_active_user(self) -> None:
		"""`delete` borra de verdad al usuario: ni con `include_inactive` se encuentra."""
		saved = self._repository.add(UserBuilder.build(nick="ana"));

		self._repository.delete(self._get_id(saved.id));

		with self.assertRaises(UserNotFoundError):
			self._repository.get_by_id(self._get_id(saved.id), include_inactive=True);

	def test_delete_removes_an_inactive_user_and_frees_the_nick(self) -> None:
		"""`delete` borra también a un usuario inactivo, y su nick vuelve a estar libre."""
		saved = self._repository.add(UserBuilder.build(nick="ana"));
		self._repository.deactivate(self._get_id(saved.id));

		self._repository.delete(self._get_id(saved.id));

		again = self._repository.add(UserBuilder.build(nick="ana"));
		self.assertIsNotNone(again.id);

	def test_delete_removes_the_visualizations_of_the_user(self) -> None:
		"""`delete` borra también las visualizaciones del usuario y no toca las de otros."""
		ana = self._repository.add(UserBuilder.build(nick="ana"));
		berta = self._repository.add(UserBuilder.build(nick="berta"));
		self._insert_visualization(self._get_id(ana.id));
		self._insert_visualization(self._get_id(berta.id));

		self._repository.delete(self._get_id(ana.id));

		self.assertEqual(1, self._count_visualizations());

	def test_delete_raises_if_the_user_does_not_exist(self) -> None:
		"""`delete` lanza `UserNotFoundError` si no hay ningún usuario con ese id."""
		with self.assertRaises(UserNotFoundError):
			self._repository.delete(999);

	def test_delete_keeps_the_other_users(self) -> None:
		"""`delete` solo borra al usuario indicado."""
		ana = self._repository.add(UserBuilder.build(nick="ana"));
		self._repository.add(UserBuilder.build(nick="berta"));

		self._repository.delete(self._get_id(ana.id));

		self.assertEqual(["berta"], [user.nick for user in self._repository.get_all()]);

	# endregion TESTS: DELETE

	# region TESTS: PERSISTENCE ERRORS

	def test_all_operations_raise_persistence_error_if_the_database_cannot_be_opened(self) -> None:
		"""Si no se puede abrir la base de datos, cada operación lanza `PersistenceError`."""
		missing_adapter = SQLiteAdapter(Path(self._database.directory) / "no_existe.db");
		repository = SQLiteUserRepository(missing_adapter);
		user = UserBuilder.build(id=1, nick="ana");

		with self.assertRaises(PersistenceError):
			repository.get_all();
		with self.assertRaises(PersistenceError):
			repository.get_by_id(1);
		with self.assertRaises(PersistenceError):
			repository.get_by_nick("ana");
		with self.assertRaises(PersistenceError):
			repository.add(user);
		with self.assertRaises(PersistenceError):
			repository.update(user);
		with self.assertRaises(PersistenceError):
			repository.deactivate(1);
		with self.assertRaises(PersistenceError):
			repository.delete(1);

	def test_all_operations_raise_persistence_error_if_the_query_fails(self) -> None:
		"""Si falla la consulta (tabla inexistente), cada operación lanza `PersistenceError`."""
		self._drop_user_table();
		user = UserBuilder.build(id=1, nick="ana");

		with self.assertRaises(PersistenceError):
			self._repository.get_all();
		with self.assertRaises(PersistenceError):
			self._repository.get_by_id(1);
		with self.assertRaises(PersistenceError):
			self._repository.get_by_nick("ana");
		with self.assertRaises(PersistenceError):
			self._repository.add(user);
		with self.assertRaises(PersistenceError):
			self._repository.update(user);
		with self.assertRaises(PersistenceError):
			self._repository.deactivate(1);
		with self.assertRaises(PersistenceError):
			self._repository.delete(1);

	def test_get_all_raises_persistence_error_if_a_row_has_an_invalid_role(self) -> None:
		"""Una fila con un rol desconocido hace que `get_all` lance `PersistenceError`."""
		self._insert_raw_user_with_role("ana", "ROL_INVENTADO");

		with self.assertRaises(PersistenceError):
			self._repository.get_all();

	def test_get_by_nick_raises_persistence_error_if_the_row_is_invalid(self) -> None:
		"""Una fila con un rol desconocido hace que `get_by_nick` lance `PersistenceError`."""
		self._insert_raw_user_with_role("ana", "ROL_INVENTADO");

		with self.assertRaises(PersistenceError):
			self._repository.get_by_nick("ana");

	# endregion TESTS: PERSISTENCE ERRORS

	# region PRIVATE METHODS

	def _get_id(self, user_id: int | None) -> int:
		"""Devuelve el id de un usuario guardado, fallando la prueba si no lo tiene."""
		self.assertIsNotNone(user_id);
		return user_id if user_id is not None else 0;

	def _insert_visualization(self, user_id: int) -> None:
		"""Inserta con SQL directo un modelo BIM y una visualización de ese usuario."""
		connection = self._database.adapter.connect();
		try:
			connection.execute(
				"INSERT INTO bim_model (name, file_name, stored_file_name, creation_date) "
				"VALUES ('modelo', 'm.ifc', ?, '2026-01-01T00:00:00')",
				(f"almacenado-{user_id}.ifc",),
			);
			bim_model_id = connection.execute("SELECT MAX(id) FROM bim_model").fetchone()[0];
			connection.execute(
				"INSERT INTO visualization (user_id, bim_model_id, name, creation_date) "
				"VALUES (?, ?, 'vista', '2026-01-01T00:00:00')",
				(user_id, bim_model_id),
			);
			connection.commit();
		finally:
			connection.close();

	def _count_visualizations(self) -> int:
		"""Cuenta las visualizaciones guardadas."""
		connection = self._database.adapter.connect();
		try:
			count = connection.execute("SELECT COUNT(*) FROM visualization").fetchone()[0];
		finally:
			connection.close();
		return count;

	def _drop_user_table(self) -> None:
		"""Borra la tabla `user` (y las que dependen de ella) para provocar errores de consulta."""
		connection = self._database.adapter.connect();
		try:
			connection.execute("DROP TABLE visualization_piece");
			connection.execute("DROP TABLE visualization");
			connection.execute("DROP TABLE user");
			connection.commit();
		finally:
			connection.close();

	def _insert_raw_user_with_role(self, nick: str, role: str) -> None:
		"""Inserta con SQL directo un usuario con un rol que no existe."""
		connection = self._database.adapter.connect();
		try:
			connection.execute(
				"INSERT INTO user (nick, name, surname, password, role, creation_date) "
				"VALUES (?, 'n', 's', 'p', ?, '2026-01-01T00:00:00')",
				(nick, role),
			);
			connection.commit();
		finally:
			connection.close();

	# endregion PRIVATE METHODS

from copy import deepcopy;
from datetime import datetime;

from app.application.exceptions import UserAlreadyExistsError, UserNotFoundError;
from app.application.ports.outbound import UserRepositoryBase;
from app.domain.models import User;


class FakeUserRepository(UserRepositoryBase):
	"""Repositorio de usuarios en memoria que cumple el contrato del real, sin base de datos.

	Devuelve siempre copias de lo guardado, igual que una base de datos devuelve filas nuevas. El borrado real no
	arrastra visualizaciones: este doble no conoce otros repositorios.
	"""

	# region CONSTRUCTOR

	def __init__(self, users: list[User] | None = None) -> None:
		"""Crea el repositorio, vacío o con unos usuarios ya guardados.

		Args:
			users: Usuarios iniciales. Los que no llevan `id` reciben el siguiente libre; los que lo llevan lo conservan.
		"""
		self.error_to_raise: Exception | None = None;
		"""Si no es None, todas las operaciones lanzan esta excepción (para probar fallos de persistencia)."""

		self._users: dict[int, User] = {};
		"""Usuarios guardados, por identificador."""

		self._next_id: int = 1;
		"""Siguiente identificador que se asigna."""

		if users is not None:
			for user in users:
				self._store(user);
		else:
			# Sin usuarios iniciales: el repositorio empieza vacío.
			pass;

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def get_all(self) -> list[User]:
		"""Recupera todos los usuarios activos, ordenados por nick.

		Raises:
			Exception: La de `error_to_raise`, si está configurada.
		"""
		self._raise_if_configured();
		active_users = [deepcopy(user) for user in self._users.values() if user.active];
		active_users.sort(key=lambda user: user.nick);
		return active_users;

	def get_by_id(self, user_id: int, include_inactive: bool = False) -> User:
		"""Recupera el usuario con ese identificador.

		Raises:
			UserNotFoundError: Si no existe el usuario (activo, salvo que `include_inactive` sea True).
		"""
		self._raise_if_configured();
		user = self._users.get(user_id);
		if user is None or (not user.active and not include_inactive):
			raise UserNotFoundError(f"No existe ningún usuario con el identificador {user_id}");
		return deepcopy(user);

	def get_by_nick(self, nick: str) -> User:
		"""Recupera el usuario activo con ese nick.

		Raises:
			UserNotFoundError: Si no hay ningún usuario activo con ese nick.
		"""
		self._raise_if_configured();
		found_user: User | None = None;
		for user in self._users.values():
			if user.active and user.nick == nick:
				found_user = user;
		if found_user is None:
			raise UserNotFoundError(f"No existe ningún usuario activo con el nick '{nick}'");
		return deepcopy(found_user);

	def add(self, user: User) -> User:
		"""Guarda un usuario nuevo y le asigna el `id`, igual que la base de datos.

		Raises:
			UserAlreadyExistsError: Si ya hay otro usuario (activo o no) con ese nick.
		"""
		self._raise_if_configured();
		for stored_user in self._users.values():
			if stored_user.nick == user.nick:
				raise UserAlreadyExistsError(f"Ya existe un usuario con el nick '{user.nick}'");
		user.id = None;
		self._store(user);
		return user;

	def update(self, user: User) -> None:
		"""Guarda los cambios de nombre, apellidos, contraseña y rol de un usuario activo, y anota la fecha de modificación.

		Raises:
			UserNotFoundError: Si no hay ningún usuario activo con ese `id`.
		"""
		self._raise_if_configured();
		stored_user = self._get_active(user.id);
		if stored_user is None:
			raise UserNotFoundError(f"No existe ningún usuario activo con el identificador {user.id}");
		update_date = datetime.now();
		stored_user.name = user.name;
		stored_user.surname = user.surname;
		stored_user.password = user.password;
		stored_user.role = user.role;
		stored_user.update_date = update_date;
		user.update_date = update_date;

	def deactivate(self, user_id: int) -> None:
		"""Borra lógicamente un usuario.

		Raises:
			UserNotFoundError: Si no hay ningún usuario activo con ese identificador.
		"""
		self._raise_if_configured();
		stored_user = self._get_active(user_id);
		if stored_user is None:
			raise UserNotFoundError(f"No existe ningún usuario activo con el identificador {user_id}");
		stored_user.active = False;

	def delete(self, user_id: int) -> None:
		"""Borra de verdad un usuario, activo o no.

		Raises:
			UserNotFoundError: Si no existe el usuario.
		"""
		self._raise_if_configured();
		if user_id not in self._users:
			raise UserNotFoundError(f"No existe ningún usuario con el identificador {user_id}");
		del self._users[user_id];

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _raise_if_configured(self) -> None:
		"""Lanza `error_to_raise` si está configurada.

		Raises:
			Exception: La configurada en `error_to_raise`.
		"""
		if self.error_to_raise is not None:
			raise self.error_to_raise;

	def _store(self, user: User) -> None:
		"""Guarda una copia del usuario, asignándole el siguiente `id` si no lo tiene.

		Args:
			user: Usuario a guardar. Si no tenía `id`, se le anota el asignado.
		"""
		if user.id is None:
			user.id = self._next_id;
		else:
			# El usuario ya trae su identificador: se respeta.
			pass;
		if user.id >= self._next_id:
			self._next_id = user.id + 1;
		else:
			# El identificador es menor que el siguiente libre: no hay que moverlo.
			pass;
		self._users[user.id] = deepcopy(user);

	def _get_active(self, user_id: int | None) -> User | None:
		"""Busca un usuario activo en lo guardado (no una copia).

		Args:
			user_id: Identificador del usuario.

		Returns:
			El usuario guardado, o None si no existe o está inactivo.
		"""
		found_user: User | None = None;
		if user_id is not None:
			candidate = self._users.get(user_id);
			if candidate is not None and candidate.active:
				found_user = candidate;
			else:
				# No existe o está borrado lógicamente: no se encuentra.
				pass;
		else:
			# Sin identificador no se puede buscar.
			pass;
		return found_user;

	# endregion PRIVATE METHODS

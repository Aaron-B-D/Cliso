from typing import ClassVar;

from app.application.exceptions import (
	UserPasswordValidationError,
	UserProtectedError,
	UserSelfDeletionError,
	UserValidationError,
);
from app.application.ports.inbound import AuthServiceBase, PermissionServiceBase, UserServiceBase;
from app.application.ports.outbound import UserRepositoryBase;
from app.domain.models import Permission, Session, User;
from app.logger import Logger;
from app.utils import PasswordUtils;


class UserService(UserServiceBase):
	"""Caso de uso de los usuarios: gestionarlos (alta, consulta, modificación y baja) y guardar su contraseña hasheada.

	Todas las operaciones se hacen en nombre del usuario de una sesión, y exigen el permiso `USERS_MANAGE`.
	"""

	# region PUBLIC CONSTANTS

	PROTECTED_NICK: ClassVar[str] = "admin";
	"""Nick del único usuario protegido (en minúsculas, como se guardan todos): no se puede borrar ni cambiar su rol, para no perder el único punto de entrada válido."""

	# endregion PUBLIC CONSTANTS

	# region PRIVATE CONSTANTS

	_NICK_MAX_LENGTH: ClassVar[int] = 50;
	"""Longitud máxima del nick de un usuario (la de la columna `nick`)."""

	_NAME_MAX_LENGTH: ClassVar[int] = 100;
	"""Longitud máxima del nombre de un usuario (la de la columna `name`)."""

	_SURNAME_MAX_LENGTH: ClassVar[int] = 150;
	"""Longitud máxima de los apellidos de un usuario (la de la columna `surname`)."""

	# endregion PRIVATE CONSTANTS

	# region CONSTRUCTOR

	def __init__(
		self, repository: UserRepositoryBase, auth_service: AuthServiceBase, permission_service: PermissionServiceBase
	) -> None:
		"""Crea el servicio.

		Args:
			repository: Acceso a los usuarios guardados.
			auth_service: Servicio de autenticación, para cerrar las sesiones de un usuario cuando se borra o cambia de rol.
			permission_service: Servicio de permisos, para comprobar que el usuario de la sesión puede gestionar usuarios.
		"""
		self._repository = repository;
		"""Acceso a los usuarios guardados."""

		self._auth_service = auth_service;
		"""Servicio de autenticación, para cerrar las sesiones de un usuario cuando se borra o cambia de rol."""

		self._permission_service = permission_service;
		"""Servicio de permisos, para comprobar que el usuario de la sesión puede gestionar usuarios."""

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def get_users(self, session: Session) -> list[User]:
		"""Recupera todos los usuarios activos.

		Args:
			session: Sesión del usuario que los pide.

		Returns:
			Los usuarios activos (la lista queda vacía si no hay ninguno).

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite gestionar usuarios.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		self._permission_service.check(session, Permission.USERS_MANAGE);
		return self._repository.get_all();

	def get_user(self, session: Session, user_id: int) -> User:
		"""Recupera el usuario activo con ese identificador.

		Args:
			session: Sesión del usuario que lo pide.
			user_id: Identificador del usuario.

		Returns:
			El usuario encontrado.

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite gestionar usuarios.
			UserNotFoundError: Si no hay ningún usuario activo con ese identificador.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		self._permission_service.check(session, Permission.USERS_MANAGE);
		return self._repository.get_by_id(user_id);

	def add_user(self, session: Session, user: User, password: str) -> User:
		"""Añade un usuario. Su contraseña se guarda hasheada.

		Args:
			session: Sesión del usuario que lo crea.
			user: Usuario a añadir (sin `id`). Su campo `password` se ignora: se sustituye por el hash de `password`.
			password: Contraseña en texto plano.

		Returns:
			El usuario guardado, con el `id` que le ha asignado el sistema.

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite gestionar usuarios.
			UserValidationError: Si el nick, el nombre o los apellidos están vacíos o son demasiado largos.
			UserPasswordValidationError: Si la contraseña no cumple los requisitos mínimos.
			UserAlreadyExistsError: Si ya hay otro usuario con ese nick.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		self._permission_service.check(session, Permission.USERS_MANAGE);
		user.nick = self._validate_nick(user.nick);
		user.name = self._validate_text("nombre", user.name, self._NAME_MAX_LENGTH);
		user.surname = self._validate_text("apellidos", user.surname, self._SURNAME_MAX_LENGTH);
		self._validate_password(password);
		user.password = PasswordUtils.hash(password);
		saved = self._repository.add(user);
		Logger.info(f"Usuario '{saved.nick}' (id {saved.id}, rol {saved.role}) creado por '{session.nick}'.");
		return saved;

	def update_user(self, session: Session, user_id: int, user: User, password: str | None) -> User:
		"""Modifica el nombre, los apellidos y el rol de un usuario, y opcionalmente su contraseña. El nick no se puede cambiar.

		Args:
			session: Sesión del usuario que lo modifica.
			user_id: Identificador del usuario a modificar.
			user: Usuario con los datos nuevos. Se usan su nombre, apellidos y rol; su nick debe ser el que ya tiene.
			password: Contraseña nueva en texto plano, o None para dejar la que tiene.

		Returns:
			El usuario ya modificado.

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite gestionar usuarios.
			UserValidationError: Si el nick, el nombre o los apellidos están vacíos o son demasiado largos, o si el
				nick es distinto del que ya tiene el usuario.
			UserPasswordValidationError: Si se indica una contraseña y no cumple los requisitos mínimos.
			UserNotFoundError: Si no hay ningún usuario activo con ese identificador.
			UserProtectedError: Si se intenta cambiar el rol del usuario protegido.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		self._permission_service.check(session, Permission.USERS_MANAGE);

		# 1. Comprobamos todos los datos recibidos antes de tocar nada.
		nick = self._validate_nick(user.nick);
		name = self._validate_text("nombre", user.name, self._NAME_MAX_LENGTH);
		surname = self._validate_text("apellidos", user.surname, self._SURNAME_MAX_LENGTH);
		if password is not None:
			self._validate_password(password);
		else:
			# Sin contraseña nueva se conserva la que ya tiene.
			pass;

		# 2. Aplicamos los cambios sobre el usuario guardado.
		stored = self._repository.get_by_id(user_id);
		# El nick nunca se cambia: una vez guardado, es intocable para cualquier usuario.
		if nick != stored.nick:
			raise UserValidationError("El nick de un usuario no se puede cambiar una vez guardado");
		# El usuario protegido puede cambiar su contraseña y sus datos, pero no su rol: dejaría de ser el único punto
		# de entrada válido.
		if stored.nick == self.PROTECTED_NICK and user.role != stored.role:
			raise UserProtectedError(f"El usuario '{stored.nick}' está protegido: no se puede cambiar su rol");
		is_role_changed = user.role != stored.role;
		stored.name = name;
		stored.surname = surname;
		stored.role = user.role;
		if password is not None:
			stored.password = PasswordUtils.hash(password);
		else:
			# Sin contraseña nueva se conserva la que ya tiene.
			pass;
		self._repository.update(stored);
		role_text = "";
		if is_role_changed:
			role_text = f" (rol cambiado a {stored.role})";
		else:
			pass;  # El rol no cambia: no hay nada que añadir al mensaje.
		password_text = "";
		if password is not None:
			password_text = " (contraseña cambiada)";
		else:
			pass;  # La contraseña no cambia: no hay nada que añadir al mensaje.
		Logger.info(f"Usuario '{stored.nick}' (id {stored.id}) modificado por '{session.nick}'{role_text}{password_text}.");

		# 3. Si ha cambiado de rol, sus sesiones abiertas llevan el rol antiguo; si ha cambiado de contraseña, alguien con la
		# anterior podría seguir dentro. En ambos casos se cierran para que vuelva a entrar.
		if (is_role_changed or password is not None) and stored.id is not None:
			self._auth_service.close_user_sessions(stored.id);
		else:
			# Ni el rol ni la contraseña cambian: sus sesiones siguen valiendo.
			pass;
		return stored;

	def delete_user(self, session: Session, user_id: int, force: bool) -> None:
		"""Elimina un usuario.

		Args:
			session: Sesión del usuario que lo elimina.
			user_id: Identificador del usuario.
			force: Si es False, el borrado es lógico (el usuario queda inactivo y se conservan sus datos y sus
				visualizaciones). Si es True, se borran de verdad el usuario y sus visualizaciones.

		Raises:
			PermissionDeniedError: Si el rol del usuario no permite gestionar usuarios.
			UserSelfDeletionError: Si el usuario intenta borrarse a sí mismo.
			UserNotFoundError: Si no existe el usuario (con `force` False, tiene que estar activo).
			UserProtectedError: Si es el usuario protegido.
			PersistenceError: Si falla el acceso al almacenamiento.
		"""
		self._permission_service.check(session, Permission.USERS_MANAGE);
		if user_id == session.user_id:
			raise UserSelfDeletionError("Un usuario no puede borrarse a sí mismo");
		stored = self._repository.get_by_id(user_id, include_inactive=True);
		self._check_not_protected(stored);
		if force:
			self._repository.delete(user_id);
			Logger.info(f"Usuario '{stored.nick}' (id {user_id}) borrado definitivamente por '{session.nick}'.");
		else:
			self._repository.deactivate(user_id);
			Logger.info(f"Usuario '{stored.nick}' (id {user_id}) desactivado por '{session.nick}'.");
		# Un usuario borrado no puede seguir con sesiones abiertas.
		self._auth_service.close_user_sessions(user_id);

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _check_not_protected(self, user: User) -> None:
		"""Comprueba que el usuario que se quiere borrar no es el protegido.

		Args:
			user: Usuario guardado que se quiere borrar.

		Raises:
			UserProtectedError: Si es el usuario protegido.
		"""
		if user.nick == self.PROTECTED_NICK:
			raise UserProtectedError(f"El usuario '{user.nick}' está protegido: no se puede borrar");

	def _validate_nick(self, nick: str) -> str:
		"""Comprueba el nick de un usuario y lo normaliza: el nick siempre se guarda en minúsculas.

		Args:
			nick: Nick recibido.

		Returns:
			El nick sin espacios al principio ni al final y en minúsculas.

		Raises:
			UserValidationError: Si el nick está vacío o supera la longitud máxima.
		"""
		return self._validate_text("nick", nick, self._NICK_MAX_LENGTH).lower();

	def _validate_text(self, field_name: str, value: str, max_length: int) -> str:
		"""Comprueba un dato de texto de un usuario (nick, nombre o apellidos).

		Args:
			field_name: Nombre del dato, para el mensaje de error.
			value: Valor recibido.
			max_length: Longitud máxima permitida.

		Returns:
			El valor sin espacios al principio ni al final.

		Raises:
			UserValidationError: Si el valor está vacío o supera la longitud máxima.
		"""
		clean_value = value.strip();
		if clean_value == "":
			raise UserValidationError(f"El campo '{field_name}' del usuario no puede estar vacío");
		if len(clean_value) > max_length:
			raise UserValidationError(f"El campo '{field_name}' del usuario no puede superar los {max_length} caracteres");
		return clean_value;

	def _validate_password(self, password: str) -> None:
		"""Comprueba que una contraseña cumple los requisitos mínimos.

		Args:
			password: Contraseña en texto plano.

		Raises:
			UserPasswordValidationError: Si no cumple algún requisito.
		"""
		requirements = PasswordUtils.check_requirements(password);
		if len(requirements) > 0:
			raise UserPasswordValidationError(requirements);

	# endregion PRIVATE METHODS

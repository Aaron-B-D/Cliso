from datetime import datetime;
from typing import ClassVar;

from app.domain.models import User, UserRole;
from app.utils import PasswordUtils;


class UserBuilder:
	"""Fábrica de usuarios de ejemplo para las pruebas, con valores por defecto válidos.

	Clase estática: no se instancia. El usuario nace sin `id` (como antes de guardarlo) salvo que se indique.
	"""

	# region PUBLIC CONSTANTS

	DEFAULT_PASSWORD_HASH: ClassVar[str] = "hash-de-prueba";
	"""Contraseña ya hasheada que llevan por defecto (no es un hash válido: se pone sin calcular, que es lento)."""

	DEFAULT_CREATION_DATE: ClassVar[datetime] = datetime(2025, 1, 1, 10, 0, 0);
	"""Fecha de creación por defecto, fija para que las pruebas sean deterministas."""

	# endregion PUBLIC CONSTANTS

	# region PUBLIC STATIC METHODS

	@staticmethod
	def build(
		id: int | None = None,
		nick: str = "usuario",
		name: str = "Nombre",
		surname: str = "Apellidos",
		password: str = DEFAULT_PASSWORD_HASH,
		plain_password: str | None = None,
		role: UserRole = UserRole.OPERATOR,
		active: bool = True,
		creation_date: datetime = DEFAULT_CREATION_DATE,
		update_date: datetime | None = None,
	) -> User:
		"""Crea un usuario de ejemplo.

		Args:
			id: Identificador (None si no se ha guardado).
			nick: Alias, en minúsculas.
			name: Nombre.
			surname: Apellidos.
			password: Contraseña ya hasheada.
			plain_password: Si no es None, se hashea con `PasswordUtils` y sustituye a `password` (más lento).
			role: Rol.
			active: Si está activo.
			creation_date: Fecha de creación.
			update_date: Fecha de modificación (None si nunca se ha modificado).

		Returns:
			El usuario.
		"""
		final_password = password;
		if plain_password is not None:
			final_password = PasswordUtils.hash(plain_password);
		else:
			# Sin contraseña en claro: se usa la ya hasheada.
			pass;
		return User(
			id=id,
			nick=nick,
			name=name,
			surname=surname,
			password=final_password,
			role=role,
			active=active,
			creation_date=creation_date,
			update_date=update_date,
		);

	@staticmethod
	def admin(id: int | None = None, nick: str = "admin", plain_password: str | None = None) -> User:
		"""Crea un administrador de ejemplo.

		Args:
			id: Identificador (None si no se ha guardado).
			nick: Alias.
			plain_password: Contraseña en claro, si se quiere un hash real.

		Returns:
			El usuario con rol `ADMIN`.
		"""
		return UserBuilder.build(id=id, nick=nick, role=UserRole.ADMIN, plain_password=plain_password);

	@staticmethod
	def operator(id: int | None = None, nick: str = "operador", plain_password: str | None = None) -> User:
		"""Crea un operador de ejemplo.

		Args:
			id: Identificador (None si no se ha guardado).
			nick: Alias.
			plain_password: Contraseña en claro, si se quiere un hash real.

		Returns:
			El usuario con rol `OPERATOR`.
		"""
		return UserBuilder.build(id=id, nick=nick, role=UserRole.OPERATOR, plain_password=plain_password);

	@staticmethod
	def viewer(id: int | None = None, nick: str = "visor", plain_password: str | None = None) -> User:
		"""Crea un visor de ejemplo.

		Args:
			id: Identificador (None si no se ha guardado).
			nick: Alias.
			plain_password: Contraseña en claro, si se quiere un hash real.

		Returns:
			El usuario con rol `VIEWER`.
		"""
		return UserBuilder.build(id=id, nick=nick, role=UserRole.VIEWER, plain_password=plain_password);

	# endregion PUBLIC STATIC METHODS

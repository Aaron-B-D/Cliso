from datetime import datetime;
from typing import ClassVar;

from app.domain.models import Session, User, UserRole;


class SessionBuilder:
	"""Fábrica de sesiones de ejemplo para las pruebas, con valores por defecto válidos.

	Clase estática: no se instancia.
	"""

	# region PUBLIC CONSTANTS

	DEFAULT_DATE: ClassVar[datetime] = datetime(2025, 1, 1, 10, 0, 0);
	"""Fecha por defecto de creación y último acceso, fija para que las pruebas sean deterministas."""

	# endregion PUBLIC CONSTANTS

	# region PUBLIC STATIC METHODS

	@staticmethod
	def build(
		token: str = "token-de-prueba",
		user_id: int = 1,
		nick: str = "usuario",
		role: UserRole = UserRole.OPERATOR,
		ip_address: str = "127.0.0.1",
		creation_date: datetime = DEFAULT_DATE,
		last_access_date: datetime = DEFAULT_DATE,
	) -> Session:
		"""Crea una sesión de ejemplo.

		Args:
			token: Token de la sesión.
			user_id: Identificador del usuario.
			nick: Alias del usuario.
			role: Rol del usuario.
			ip_address: Dirección IP desde la que se inició.
			creation_date: Fecha de inicio.
			last_access_date: Fecha del último acceso.

		Returns:
			La sesión.
		"""
		return Session(
			token=token,
			user_id=user_id,
			nick=nick,
			role=role,
			ip_address=ip_address,
			creation_date=creation_date,
			last_access_date=last_access_date,
		);

	@staticmethod
	def for_role(role: UserRole, user_id: int = 1) -> Session:
		"""Crea una sesión de ejemplo para un rol.

		Args:
			role: Rol del usuario de la sesión.
			user_id: Identificador del usuario.

		Returns:
			La sesión, con el nick y el token derivados del rol.
		"""
		return SessionBuilder.build(
			token=f"token-{role.value.lower()}", user_id=user_id, nick=role.value.lower(), role=role
		);

	@staticmethod
	def for_user(user: User, token: str = "token-de-prueba", ip_address: str = "127.0.0.1") -> Session:
		"""Crea la sesión de un usuario, que debe tener `id`.

		Args:
			user: Usuario dueño de la sesión.
			token: Token de la sesión.
			ip_address: Dirección IP desde la que se inició.

		Returns:
			La sesión, con el id, nick y rol del usuario.

		Raises:
			ValueError: Si el usuario no tiene `id`.
		"""
		if user.id is None:
			raise ValueError("El usuario debe tener identificador para crear su sesión");
		return SessionBuilder.build(
			token=token, user_id=user.id, nick=user.nick, role=user.role, ip_address=ip_address
		);

	# endregion PUBLIC STATIC METHODS

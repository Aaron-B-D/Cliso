import io;
import shutil;
import sys;
import tempfile;
import unittest;
from datetime import datetime, timedelta;
from pathlib import Path;
from typing import cast;
from unittest.mock import patch;

from app.application.exceptions import (
	AuthInvalidCredentialsError,
	AuthSessionNotValidError,
	AuthTooManyAttemptsError,
	PersistenceError,
);
from app.application.use_cases import AuthService;
from app.domain.models import UserRole;
from app.logger import Logger, LogLevel;
from app.utils import PasswordUtils;
from tests.builders import UserBuilder;
from tests.fakes import FakeUserRepository;


class TestAuthService(unittest.TestCase):
	"""Pruebas de la autenticación: login, bloqueo por intentos, caducidad, IP, varias sesiones y logout.

	El reloj se controla parcheando el `datetime` del módulo del servicio, sin esperas reales.
	"""

	# region PRIVATE CONSTANTS

	_DATETIME_PATH = "app.application.use_cases.auth_service.datetime";
	"""Ruta del `datetime` que usa el servicio, para parchearlo."""

	_PASSWORD = "contraseña-correcta";
	"""Contraseña en claro de los usuarios de prueba."""

	_WRONG_PASSWORD = "contraseña-incorrecta";
	"""Contraseña que no es la de ningún usuario de prueba."""

	_IP = "10.0.0.1";
	"""Dirección IP habitual de las pruebas."""

	_OTHER_IP = "10.0.0.2";
	"""Otra dirección IP distinta."""

	_TIMEOUT_MILLISECONDS = 60000;
	"""Tiempo de inactividad tras el que caduca una sesión en las pruebas."""

	_WINDOW_MILLISECONDS = 15 * 60 * 1000;
	"""Plazo durante el que cuenta un intento fallido (el mismo que usa el servicio)."""

	_MAX_FAILED_ATTEMPTS = 5;
	"""Intentos fallidos a partir de los cuales se bloquea (el mismo que usa el servicio)."""

	# endregion PRIVATE CONSTANTS

	# region PRIVATE STATIC PROPERTIES

	_password_hash: str = "";
	"""Hash de `_PASSWORD`, calculado una sola vez porque hashear es lento."""

	# endregion PRIVATE STATIC PROPERTIES

	# region PUBLIC STATIC METHODS

	@classmethod
	def setUpClass(cls) -> None:
		"""Calcula una sola vez el hash de la contraseña de los usuarios de prueba."""
		cls._password_hash = PasswordUtils.hash(cls._PASSWORD);

	# endregion PUBLIC STATIC METHODS

	# region PUBLIC METHODS

	def setUp(self) -> None:
		"""Configura el logger en una carpeta temporal (con la consola silenciada) y crea el servicio con un administrador y un visor."""
		self._log_directory = tempfile.mkdtemp();
		self._original_stderr = sys.stderr;
		sys.stderr = io.StringIO();
		Logger.setup(Path(self._log_directory) / "test.log", LogLevel.DEBUG);
		self.addCleanup(Logger.close);

		self._repository = FakeUserRepository(
			[
				UserBuilder.build(id=1, nick="admin", role=UserRole.ADMIN, password=self._password_hash),
				UserBuilder.build(id=2, nick="visor", role=UserRole.VIEWER, password=self._password_hash),
			]
		);
		self._service = AuthService(self._repository, self._TIMEOUT_MILLISECONDS);

	def tearDown(self) -> None:
		"""Cierra el logger, restaura la consola y borra la carpeta temporal."""
		Logger.close();
		sys.stderr = self._original_stderr;
		shutil.rmtree(self._log_directory, ignore_errors=True);

	# region Login

	def test_login_with_valid_credentials_returns_session(self) -> None:
		"""Con nick y contraseña correctos se abre una sesión con los datos del usuario y la IP."""
		session = self._service.login("admin", self._PASSWORD, self._IP);

		self.assertEqual(1, session.user_id);
		self.assertEqual("admin", session.nick);
		self.assertEqual(UserRole.ADMIN, session.role);
		self.assertEqual(self._IP, session.ip_address);
		self.assertGreater(len(session.token), 0);

	def test_login_session_can_be_retrieved_with_its_token(self) -> None:
		"""La sesión devuelta por el login es la que se recupera con su token desde la misma IP."""
		session = self._service.login("admin", self._PASSWORD, self._IP);

		retrieved = self._service.get_session(session.token, self._IP);

		self.assertEqual(session.token, retrieved.token);
		self.assertEqual(1, retrieved.user_id);

	def test_login_nick_is_case_insensitive_and_trimmed(self) -> None:
		"""El nick no distingue mayúsculas y se ignoran los espacios de los extremos."""
		session = self._service.login("  ADMIN ", self._PASSWORD, self._IP);

		self.assertEqual("admin", session.nick);

	def test_login_with_wrong_password_raises_invalid_credentials(self) -> None:
		"""Una contraseña incorrecta lanza `AuthInvalidCredentialsError`."""
		with self.assertRaises(AuthInvalidCredentialsError):
			self._service.login("admin", self._WRONG_PASSWORD, self._IP);

	def test_login_with_unknown_nick_raises_invalid_credentials(self) -> None:
		"""Un nick inexistente lanza el mismo error que una contraseña incorrecta."""
		with self.assertRaises(AuthInvalidCredentialsError):
			self._service.login("fantasma", self._PASSWORD, self._IP);

	def test_login_unknown_nick_and_wrong_password_give_the_same_message(self) -> None:
		"""El mensaje no revela si el nick existe."""
		with self.assertRaises(AuthInvalidCredentialsError) as wrong_password:
			self._service.login("admin", self._WRONG_PASSWORD, self._IP);
		with self.assertRaises(AuthInvalidCredentialsError) as unknown_nick:
			self._service.login("fantasma", self._WRONG_PASSWORD, self._IP);

		self.assertEqual(str(wrong_password.exception), str(unknown_nick.exception));

	def test_login_with_deactivated_user_raises_invalid_credentials(self) -> None:
		"""Un usuario borrado lógicamente no puede iniciar sesión."""
		self._repository.deactivate(1);

		with self.assertRaises(AuthInvalidCredentialsError):
			self._service.login("admin", self._PASSWORD, self._IP);

	def test_login_with_deleted_user_raises_invalid_credentials(self) -> None:
		"""Un usuario borrado de verdad no puede iniciar sesión."""
		self._repository.delete(1);

		with self.assertRaises(AuthInvalidCredentialsError):
			self._service.login("admin", self._PASSWORD, self._IP);

	def test_login_propagates_persistence_error(self) -> None:
		"""Un fallo del almacenamiento no se confunde con unas credenciales malas: se propaga."""
		self._repository.error_to_raise = PersistenceError("fallo de prueba");

		with self.assertRaises(PersistenceError):
			self._service.login("admin", self._PASSWORD, self._IP);

	# endregion Login

	# region Several sessions

	def test_login_twice_opens_two_independent_sessions(self) -> None:
		"""Un mismo usuario puede tener varias sesiones a la vez, con tokens distintos."""
		first = self._service.login("admin", self._PASSWORD, self._IP);
		second = self._service.login("admin", self._PASSWORD, self._OTHER_IP);

		self.assertNotEqual(first.token, second.token);
		self.assertEqual(first.token, self._service.get_session(first.token, self._IP).token);
		self.assertEqual(second.token, self._service.get_session(second.token, self._OTHER_IP).token);

	def test_logout_of_one_session_keeps_the_other_of_same_user(self) -> None:
		"""Cerrar una sesión no cierra las otras del mismo usuario."""
		first = self._service.login("admin", self._PASSWORD, self._IP);
		second = self._service.login("admin", self._PASSWORD, self._IP);

		self._service.logout(first.token);

		with self.assertRaises(AuthSessionNotValidError):
			self._service.get_session(first.token, self._IP);
		self.assertEqual(second.token, self._service.get_session(second.token, self._IP).token);

	# endregion Several sessions

	# region Get session

	def test_get_session_with_unknown_token_raises_not_valid(self) -> None:
		"""Un token que no corresponde a ninguna sesión lanza `AuthSessionNotValidError`."""
		with self.assertRaises(AuthSessionNotValidError):
			self._service.get_session("token-inventado", self._IP);

	def test_get_session_from_other_ip_raises_not_valid(self) -> None:
		"""La sesión solo vale desde la IP que la inició."""
		session = self._service.login("admin", self._PASSWORD, self._IP);

		with self.assertRaises(AuthSessionNotValidError):
			self._service.get_session(session.token, self._OTHER_IP);

	def test_get_session_from_other_ip_does_not_close_the_session(self) -> None:
		"""Un uso desde otra IP se rechaza, pero la sesión sigue válida para su dueño."""
		session = self._service.login("admin", self._PASSWORD, self._IP);

		with self.assertRaises(AuthSessionNotValidError):
			self._service.get_session(session.token, self._OTHER_IP);

		self.assertEqual(session.token, self._service.get_session(session.token, self._IP).token);

	def test_get_session_just_before_timeout_is_still_valid(self) -> None:
		"""Con exactamente el tiempo de inactividad permitido, la sesión aún no ha caducado."""
		session = self._service.login("admin", self._PASSWORD, self._IP);
		moment = session.last_access_date + timedelta(milliseconds=self._TIMEOUT_MILLISECONDS);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = moment;
			retrieved = self._service.get_session(session.token, self._IP);

		self.assertEqual(session.token, retrieved.token);

	def test_get_session_after_timeout_raises_not_valid(self) -> None:
		"""Pasado el tiempo de inactividad la sesión caduca."""
		session = self._service.login("admin", self._PASSWORD, self._IP);
		moment = session.last_access_date + timedelta(milliseconds=self._TIMEOUT_MILLISECONDS + 1);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = moment;
			with self.assertRaises(AuthSessionNotValidError):
				self._service.get_session(session.token, self._IP);

	def test_expired_session_is_removed_for_good(self) -> None:
		"""Una sesión caducada se elimina: no vuelve a valer aunque se consulte con una hora anterior."""
		session = self._service.login("admin", self._PASSWORD, self._IP);
		expired_moment = session.last_access_date + timedelta(milliseconds=self._TIMEOUT_MILLISECONDS + 1);
		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = expired_moment;
			with self.assertRaises(AuthSessionNotValidError):
				self._service.get_session(session.token, self._IP);

		with self.assertRaises(AuthSessionNotValidError):
			self._service.get_session(session.token, self._IP);

	def test_get_session_renews_the_inactivity_period(self) -> None:
		"""Cada uso reinicia el plazo: la sesión sigue válida más allá del tiempo desde el login si hubo actividad."""
		session = self._service.login("admin", self._PASSWORD, self._IP);
		start = session.last_access_date;
		first_use = start + timedelta(milliseconds=40000);
		second_use = first_use + timedelta(milliseconds=40000);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = first_use;
			self._service.get_session(session.token, self._IP);
			mock_datetime.now.return_value = second_use;
			retrieved = self._service.get_session(session.token, self._IP);

		self.assertEqual(session.token, retrieved.token);
		self.assertEqual(second_use, retrieved.last_access_date);

	def test_get_session_without_renew_does_not_extend_the_period(self) -> None:
		"""Con `renew=False` la consulta no cuenta como actividad y el plazo sigue corriendo."""
		session = self._service.login("admin", self._PASSWORD, self._IP);
		start = session.last_access_date;
		first_check = start + timedelta(milliseconds=40000);
		second_check = first_check + timedelta(milliseconds=40000);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = first_check;
			self._service.get_session(session.token, self._IP, renew=False);
			mock_datetime.now.return_value = second_check;
			with self.assertRaises(AuthSessionNotValidError):
				self._service.get_session(session.token, self._IP, renew=False);

	def test_expired_sessions_do_not_affect_other_active_sessions(self) -> None:
		"""Al caducar una sesión, otra que sí se ha usado sigue válida."""
		idle_session = self._service.login("admin", self._PASSWORD, self._IP);
		active_session = self._service.login("visor", self._PASSWORD, self._IP);
		start = idle_session.last_access_date;
		use_moment = start + timedelta(milliseconds=40000);
		late_moment = start + timedelta(milliseconds=self._TIMEOUT_MILLISECONDS + 1000);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = use_moment;
			self._service.get_session(active_session.token, self._IP);
			mock_datetime.now.return_value = late_moment;
			with self.assertRaises(AuthSessionNotValidError):
				self._service.get_session(idle_session.token, self._IP);
			retrieved = self._service.get_session(active_session.token, self._IP);

		self.assertEqual(active_session.token, retrieved.token);

	# endregion Get session

	# region Logout and close sessions

	def test_logout_closes_the_session(self) -> None:
		"""Tras el logout el token deja de valer."""
		session = self._service.login("admin", self._PASSWORD, self._IP);

		self._service.logout(session.token);

		with self.assertRaises(AuthSessionNotValidError):
			self._service.get_session(session.token, self._IP);

	def test_logout_with_unknown_token_does_nothing(self) -> None:
		"""Cerrar una sesión que no existe no lanza error."""
		self._service.logout("token-inventado");

	def test_logout_twice_does_nothing_the_second_time(self) -> None:
		"""Cerrar dos veces la misma sesión no lanza error."""
		session = self._service.login("admin", self._PASSWORD, self._IP);

		self._service.logout(session.token);
		self._service.logout(session.token);

	def test_close_user_sessions_closes_all_sessions_of_that_user_only(self) -> None:
		"""Se cierran todas las sesiones del usuario indicado y se conservan las de los demás."""
		admin_first = self._service.login("admin", self._PASSWORD, self._IP);
		admin_second = self._service.login("admin", self._PASSWORD, self._OTHER_IP);
		viewer = self._service.login("visor", self._PASSWORD, self._IP);

		self._service.close_user_sessions(1);

		with self.assertRaises(AuthSessionNotValidError):
			self._service.get_session(admin_first.token, self._IP);
		with self.assertRaises(AuthSessionNotValidError):
			self._service.get_session(admin_second.token, self._OTHER_IP);
		self.assertEqual(viewer.token, self._service.get_session(viewer.token, self._IP).token);

	def test_close_user_sessions_of_user_without_sessions_does_nothing(self) -> None:
		"""Cerrar las sesiones de quien no tiene ninguna no lanza error."""
		self._service.close_user_sessions(99);

	def test_open_session_survives_user_deactivation_until_sessions_are_closed(self) -> None:
		"""El servicio no mira el repositorio al validar: una sesión abierta de un usuario desactivado sigue valiendo
		hasta que se cierran sus sesiones (lo que hace quien lo desactiva), y entonces ya no hay forma de volver a entrar."""
		session = self._service.login("admin", self._PASSWORD, self._IP);
		self._repository.deactivate(1);

		self.assertEqual(session.token, self._service.get_session(session.token, self._IP).token);

		self._service.close_user_sessions(1);

		with self.assertRaises(AuthSessionNotValidError):
			self._service.get_session(session.token, self._IP);
		with self.assertRaises(AuthInvalidCredentialsError):
			self._service.login("admin", self._PASSWORD, self._IP);

	def test_open_session_survives_user_deletion_until_sessions_are_closed(self) -> None:
		"""Igual que con la desactivación, pero con el usuario borrado de verdad."""
		session = self._service.login("admin", self._PASSWORD, self._IP);
		self._repository.delete(1);

		self.assertEqual(session.token, self._service.get_session(session.token, self._IP).token);

		self._service.close_user_sessions(1);

		with self.assertRaises(AuthSessionNotValidError):
			self._service.get_session(session.token, self._IP);

	# endregion Logout and close sessions

	# region Blocking

	def test_login_is_blocked_after_max_failed_attempts(self) -> None:
		"""Tras 5 fallos seguidos, ni la contraseña correcta permite entrar: el login queda bloqueado."""
		now = datetime(2025, 6, 1, 12, 0, 0);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = now;
			self._fail_login_times("admin", self._IP, self._MAX_FAILED_ATTEMPTS);
			with self.assertRaises(AuthTooManyAttemptsError):
				self._service.login("admin", self._PASSWORD, self._IP);

	def test_login_is_not_blocked_before_max_failed_attempts(self) -> None:
		"""Con un fallo menos que el máximo todavía se puede entrar con la contraseña correcta."""
		now = datetime(2025, 6, 1, 12, 0, 0);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = now;
			self._fail_login_times("admin", self._IP, self._MAX_FAILED_ATTEMPTS - 1);
			session = self._service.login("admin", self._PASSWORD, self._IP);

		self.assertEqual("admin", session.nick);

	def test_blocking_also_applies_to_unknown_nick(self) -> None:
		"""Los intentos con un nick inexistente también se cuentan y bloquean, para no revelar qué nicks existen."""
		now = datetime(2025, 6, 1, 12, 0, 0);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = now;
			self._fail_login_times("fantasma", self._IP, self._MAX_FAILED_ATTEMPTS);
			with self.assertRaises(AuthTooManyAttemptsError):
				self._service.login("fantasma", self._PASSWORD, self._IP);

	def test_blocking_is_per_ip_and_nick(self) -> None:
		"""El bloqueo de un nick desde una IP no afecta al mismo nick desde otra IP ni a otro nick desde la misma IP."""
		now = datetime(2025, 6, 1, 12, 0, 0);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = now;
			self._fail_login_times("admin", self._IP, self._MAX_FAILED_ATTEMPTS);

			other_ip_session = self._service.login("admin", self._PASSWORD, self._OTHER_IP);
			other_nick_session = self._service.login("visor", self._PASSWORD, self._IP);

		self.assertEqual("admin", other_ip_session.nick);
		self.assertEqual("visor", other_nick_session.nick);

	def test_blocking_ignores_nick_case(self) -> None:
		"""Escribir el nick con otras mayúsculas no evita el bloqueo."""
		now = datetime(2025, 6, 1, 12, 0, 0);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = now;
			self._fail_login_times("admin", self._IP, self._MAX_FAILED_ATTEMPTS);
			with self.assertRaises(AuthTooManyAttemptsError):
				self._service.login("ADMIN", self._PASSWORD, self._IP);

	def test_block_lasts_until_the_window_ends_inclusive(self) -> None:
		"""Con exactamente el plazo transcurrido los fallos aún cuentan y sigue el bloqueo."""
		start = datetime(2025, 6, 1, 12, 0, 0);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = start;
			self._fail_login_times("admin", self._IP, self._MAX_FAILED_ATTEMPTS);

			mock_datetime.now.return_value = start + timedelta(milliseconds=self._WINDOW_MILLISECONDS);
			with self.assertRaises(AuthTooManyAttemptsError):
				self._service.login("admin", self._PASSWORD, self._IP);

	def test_block_ends_when_failures_leave_the_window(self) -> None:
		"""Pasado el plazo, los fallos dejan de contar y se puede entrar de nuevo."""
		start = datetime(2025, 6, 1, 12, 0, 0);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = start;
			self._fail_login_times("admin", self._IP, self._MAX_FAILED_ATTEMPTS);

			mock_datetime.now.return_value = start + timedelta(milliseconds=self._WINDOW_MILLISECONDS + 1);
			session = self._service.login("admin", self._PASSWORD, self._IP);

		self.assertEqual("admin", session.nick);

	def test_successful_login_clears_previous_failures(self) -> None:
		"""Un login correcto olvida los fallos anteriores: hacen falta otros 5 para bloquear."""
		now = datetime(2025, 6, 1, 12, 0, 0);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = now;
			self._fail_login_times("admin", self._IP, self._MAX_FAILED_ATTEMPTS - 1);
			self._service.login("admin", self._PASSWORD, self._IP);
			self._fail_login_times("admin", self._IP, self._MAX_FAILED_ATTEMPTS - 1);

			session = self._service.login("admin", self._PASSWORD, self._IP);

		self.assertEqual("admin", session.nick);

	def test_failed_login_purges_expired_failures_of_other_keys(self) -> None:
		"""Un fallo nuevo olvida los fallos caducados de otras claves, no solo los de la suya."""
		start = datetime(2025, 6, 1, 12, 0, 0);

		with patch(self._DATETIME_PATH) as mock_datetime:
			mock_datetime.now.return_value = start;
			self._fail_login_times("admin", self._IP, 2);
			self._fail_login_times("visor", self._OTHER_IP, 1);
			self.assertEqual(2, self._count_failure_keys());

			mock_datetime.now.return_value = start + timedelta(milliseconds=self._WINDOW_MILLISECONDS + 1);
			self._fail_login_times("visor", self._IP, 1);

		self.assertEqual(1, self._count_failure_keys());

	# endregion Blocking

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _count_failure_keys(self) -> int:
		"""Cuenta las claves «IP|nick» con intentos fallidos guardados en memoria (se lee el estado interno del servicio).

		Returns:
			El número de claves con algún intento fallido guardado.
		"""
		failed_attempts = cast(dict[str, list[datetime]], getattr(self._service, "_failed_attempts"));
		return len(failed_attempts);

	def _fail_login_times(self, nick: str, ip_address: str, times: int) -> None:
		"""Intenta entrar con una contraseña incorrecta varias veces seguidas.

		Args:
			nick: Nick con el que se intenta entrar.
			ip_address: Dirección IP desde la que se intenta.
			times: Número de intentos fallidos.
		"""
		for _ in range(times):
			with self.assertRaises(AuthInvalidCredentialsError):
				self._service.login(nick, self._WRONG_PASSWORD, ip_address);

	# endregion PRIVATE METHODS

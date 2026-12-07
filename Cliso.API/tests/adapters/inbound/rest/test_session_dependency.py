import io;
import sys;
import tempfile;
import unittest;
from datetime import datetime, timedelta;
from pathlib import Path;
from typing import Any;

from fastapi import Request;
from fastapi.dependencies.utils import get_dependant;

from app.adapters.inbound.rest import SessionDependency;
from app.application.exceptions import AuthSessionNotValidError;
from app.application.use_cases import AuthService;
from app.domain.models import Session, User;
from app.logger import LogLevel, Logger;
from tests.builders import UserBuilder;
from tests.fakes import FakeUserRepository;


class TestSessionDependency(unittest.TestCase):
	"""Pruebas de la dependencia que exige una sesión válida: token de la cookie e IP del cliente."""

	# region CONSTRUCTOR

	def setUp(self) -> None:
		"""Prepara el log (la autenticación escribe en él), un servicio de autenticación real sobre usuarios en memoria y un usuario con una sesión abierta."""
		self._temp_directory = tempfile.TemporaryDirectory();
		self._original_stderr = sys.stderr;
		sys.stderr = io.StringIO();
		Logger.setup(Path(self._temp_directory.name) / "logs" / "test.log", LogLevel.ERROR);
		self._user: User = UserBuilder.operator(id=1, nick="ana", plain_password="Clave1234!");
		self._auth_service = AuthService(FakeUserRepository([self._user]), 60000);
		self._session: Session = self._auth_service.login("ana", "Clave1234!", "10.0.0.1");

	def tearDown(self) -> None:
		"""Cierra el log, restaura la consola y borra la carpeta temporal."""
		Logger.close();
		sys.stderr = self._original_stderr;
		self._temp_directory.cleanup();

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def test_cookie_name_is_cliso_session(self) -> None:
		"""La cookie de la sesión se llama `cliso_session`."""
		self.assertEqual("cliso_session", SessionDependency.COOKIE_NAME);

	def test_token_is_read_from_the_cookie_with_that_name(self) -> None:
		"""FastAPI lee el parámetro `token` de una cookie llamada `cliso_session` (no de la consulta ni de la cabecera)."""
		dependency = SessionDependency(self._auth_service);

		dependant = get_dependant(path="/", call=dependency.require_session);

		self.assertEqual(1, len(dependant.cookie_params));
		self.assertEqual("cliso_session", dependant.cookie_params[0].alias);
		self.assertEqual(0, len(dependant.query_params));

	def test_valid_token_and_same_ip_returns_the_session(self) -> None:
		"""Con el token de una sesión abierta y la misma IP, entrega esa sesión."""
		dependency = SessionDependency(self._auth_service);

		session = dependency.require_session(self._request("10.0.0.1"), self._session.token);

		self.assertEqual(self._session.token, session.token);
		self.assertEqual(1, session.user_id);
		self.assertEqual("ana", session.nick);

	def test_missing_token_raises_not_valid(self) -> None:
		"""Sin cookie (token None) lanza `AuthSessionNotValidError`."""
		dependency = SessionDependency(self._auth_service);

		with self.assertRaises(AuthSessionNotValidError) as context:
			dependency.require_session(self._request("10.0.0.1"), None);

		self.assertEqual("No hay una sesión iniciada", str(context.exception));

	def test_unknown_token_raises_not_valid(self) -> None:
		"""Con un token que no corresponde a ninguna sesión lanza `AuthSessionNotValidError`."""
		dependency = SessionDependency(self._auth_service);

		with self.assertRaises(AuthSessionNotValidError):
			dependency.require_session(self._request("10.0.0.1"), "token-inventado");

	def test_empty_token_raises_not_valid(self) -> None:
		"""Un token vacío no es el de ninguna sesión: lanza `AuthSessionNotValidError`."""
		dependency = SessionDependency(self._auth_service);

		with self.assertRaises(AuthSessionNotValidError):
			dependency.require_session(self._request("10.0.0.1"), "");

	def test_valid_token_from_another_ip_raises_not_valid(self) -> None:
		"""Un token válido usado desde otra IP se rechaza."""
		dependency = SessionDependency(self._auth_service);

		with self.assertRaises(AuthSessionNotValidError):
			dependency.require_session(self._request("10.0.0.99"), self._session.token);

	def test_token_of_a_closed_session_raises_not_valid(self) -> None:
		"""Tras cerrar la sesión, su token deja de valer."""
		dependency = SessionDependency(self._auth_service);
		self._auth_service.logout(self._session.token);

		with self.assertRaises(AuthSessionNotValidError):
			dependency.require_session(self._request("10.0.0.1"), self._session.token);

	def test_request_without_client_uses_unknown_address(self) -> None:
		"""Sin cliente en la petición, la IP es «unknown»: no coincide con la de la sesión y se rechaza."""
		dependency = SessionDependency(self._auth_service);

		with self.assertRaises(AuthSessionNotValidError):
			dependency.require_session(self._request(None), self._session.token);

	def test_session_started_from_unknown_address_works_without_client(self) -> None:
		"""Una sesión iniciada desde «unknown» sigue valiendo en peticiones sin cliente."""
		unknown_session = self._auth_service.login("ana", "Clave1234!", "unknown");
		dependency = SessionDependency(self._auth_service);

		session = dependency.require_session(self._request(None), unknown_session.token);

		self.assertEqual(unknown_session.token, session.token);

	def test_renew_true_updates_last_access_date(self) -> None:
		"""Por defecto, cada petición válida cuenta como actividad y actualiza el último acceso."""
		old_date = datetime.now() - timedelta(seconds=30);
		self._session.last_access_date = old_date;
		dependency = SessionDependency(self._auth_service);

		session = dependency.require_session(self._request("10.0.0.1"), self._session.token);

		self.assertGreater(session.last_access_date, old_date);

	def test_renew_false_keeps_last_access_date(self) -> None:
		"""Con `renew=False` la petición no cuenta como actividad: el último acceso no cambia."""
		old_date = datetime.now() - timedelta(seconds=30);
		self._session.last_access_date = old_date;
		dependency = SessionDependency(self._auth_service, renew=False);

		session = dependency.require_session(self._request("10.0.0.1"), self._session.token);

		self.assertEqual(old_date, session.last_access_date);

	def test_get_client_ip_returns_the_client_host(self) -> None:
		"""`get_client_ip` devuelve el host del cliente de la petición."""
		self.assertEqual("192.168.1.5", SessionDependency.get_client_ip(self._request("192.168.1.5")));

	def test_get_client_ip_without_client_returns_unknown(self) -> None:
		"""Si la conexión no informa del cliente, devuelve «unknown»."""
		self.assertEqual("unknown", SessionDependency.get_client_ip(self._request(None)));

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _request(self, client_host: str | None) -> Request:
		"""Construye a mano una petición de Starlette con un `scope` mínimo.

		Args:
			client_host: IP del cliente, o None si la conexión no la indica.

		Returns:
			Una petición `GET /api/prueba`.
		"""
		client: tuple[str, int] | None = None;
		if client_host is not None:
			client = (client_host, 50000);
		else:
			# Sin cliente: el scope lleva None, como cuando la conexión no informa de él.
			pass;
		scope: dict[str, Any] = {
			"type": "http",
			"method": "GET",
			"path": "/api/prueba",
			"root_path": "",
			"scheme": "http",
			"query_string": b"",
			"headers": [],
			"server": ("testserver", 80),
			"client": client,
		};
		return Request(scope);

	# endregion PRIVATE METHODS

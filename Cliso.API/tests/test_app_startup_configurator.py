import unittest;
from unittest.mock import patch;

from fastapi import FastAPI;
from fastapi.middleware.cors import CORSMiddleware;
from starlette.middleware.base import BaseHTTPMiddleware;

from app.adapters.inbound.rest import RequestLogger;
from app.app_startup_configurator import AppStartupConfigurator;
from app.config import StartupParameters;


class TestAppStartupConfigurator(unittest.TestCase):
	"""Pruebas de AppStartupConfigurator, sin HTTP: se comprueba lo que queda registrado en la aplicación.

	Los handlers de excepciones se comprueban en `TestExceptionHandlers`, junto a las respuestas que dan.
	"""

	# region PUBLIC METHODS

	def test_register_cors_in_demo_mode_allows_every_origin(self) -> None:
		"""En modo demo se acepta cualquier origen, con credenciales."""
		app = FastAPI();
		startup = StartupParameters(is_demo=True, allowed_origins=["http://web.example"]);

		with patch("app.app_startup_configurator.StartupParametersManager.load", return_value=startup):
			AppStartupConfigurator.register_cors(app);

		self.assertEqual(1, len(app.user_middleware));
		middleware = app.user_middleware[0];
		self.assertIs(CORSMiddleware, middleware.cls);
		self.assertEqual(["*"], middleware.kwargs["allow_origins"]);
		self.assertTrue(middleware.kwargs["allow_credentials"]);

	def test_register_cors_in_real_mode_allows_only_the_configured_origins(self) -> None:
		"""Fuera del modo demo solo se aceptan los orígenes de `allowed_origins`."""
		app = FastAPI();
		startup = StartupParameters(is_demo=False, allowed_origins=["http://web.example"]);

		with patch("app.app_startup_configurator.StartupParametersManager.load", return_value=startup):
			AppStartupConfigurator.register_cors(app);

		self.assertEqual(["http://web.example"], app.user_middleware[0].kwargs["allow_origins"]);

	def test_register_cors_in_real_mode_without_origins_allows_none(self) -> None:
		"""Con la lista vacía fuera del modo demo no se autoriza ningún origen."""
		app = FastAPI();
		startup = StartupParameters(is_demo=False, allowed_origins=[]);

		with patch("app.app_startup_configurator.StartupParametersManager.load", return_value=startup):
			AppStartupConfigurator.register_cors(app);

		self.assertEqual([], app.user_middleware[0].kwargs["allow_origins"]);

	def test_register_request_logging_adds_the_logging_middleware(self) -> None:
		"""El log de las peticiones queda registrado como middleware con `RequestLogger.log_request`."""
		app = FastAPI();

		AppStartupConfigurator.register_request_logging(app);

		self.assertEqual(1, len(app.user_middleware));
		self.assertIs(BaseHTTPMiddleware, app.user_middleware[0].cls);
		self.assertIs(RequestLogger.log_request, app.user_middleware[0].kwargs["dispatch"]);

	def test_request_logging_registered_last_is_the_outermost_middleware(self) -> None:
		"""El middleware de log, registrado el último, va el primero de la lista (el más externo)."""
		app = FastAPI();
		startup = StartupParameters(is_demo=True);

		with patch("app.app_startup_configurator.StartupParametersManager.load", return_value=startup):
			AppStartupConfigurator.register_cors(app);
		AppStartupConfigurator.register_request_logging(app);

		self.assertIs(BaseHTTPMiddleware, app.user_middleware[0].cls);
		self.assertIs(CORSMiddleware, app.user_middleware[1].cls);

	# endregion PUBLIC METHODS

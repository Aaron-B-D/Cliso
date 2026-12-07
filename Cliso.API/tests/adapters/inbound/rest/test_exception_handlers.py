import asyncio;
import io;
import json;
import sys;
import tempfile;
import unittest;
from collections.abc import Coroutine;
from pathlib import Path;
from typing import Any;

from fastapi import FastAPI, Request;
from fastapi.exceptions import RequestValidationError;
from fastapi.responses import JSONResponse;

from app.adapters.inbound.rest import ExceptionHandlers;
from app.app_startup_configurator import AppStartupConfigurator;
from app.application.exceptions import (
	ApplicationParameterNotFoundError,
	ApplicationParameterValidationError,
	AuthInvalidCredentialsError,
	AuthSessionNotValidError,
	AuthTooManyAttemptsError,
	BIMModelContentNotFoundError,
	BIMModelContentTooLargeError,
	BIMModelNotFoundError,
	BIMModelValidationError,
	FileStorageError,
	PermissionDeniedError,
	PersistenceError,
	UserAlreadyExistsError,
	UserNotFoundError,
	UserPasswordValidationError,
	UserProtectedError,
	UserSelfDeletionError,
	UserValidationError,
	VisualizationNotFoundError,
	VisualizationValidationError,
);
from app.domain.models import PasswordRequirement;
from app.logger import LogLevel, Logger;


class TestExceptionHandlers(unittest.TestCase):
	"""Pruebas de las respuestas HTTP (código y cuerpo) que da la API a cada excepción de aplicación."""

	# region CONSTRUCTOR

	def setUp(self) -> None:
		"""Prepara un log en una carpeta temporal (los handlers escriben en él) y silencia la consola."""
		self._temp_directory = tempfile.TemporaryDirectory();
		self._log_path = Path(self._temp_directory.name) / "logs" / "test.log";
		self._original_stderr = sys.stderr;
		sys.stderr = io.StringIO();
		Logger.setup(self._log_path, LogLevel.DEBUG);

	def tearDown(self) -> None:
		"""Cierra el log, restaura la consola y borra la carpeta temporal."""
		Logger.close();
		sys.stderr = self._original_stderr;
		self._temp_directory.cleanup();

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def test_not_found_responds_404_with_the_message(self) -> None:
		"""`not_found` responde 404 con el motivo en `detail`."""
		response = self._run(ExceptionHandlers.not_found(self._request(), UserNotFoundError("No existe el usuario")));

		self.assertEqual(404, response.status_code);
		self.assertEqual({"detail": "No existe el usuario"}, self._body(response));

	def test_bad_request_responds_400_with_the_message(self) -> None:
		"""`bad_request` responde 400 con el motivo en `detail`."""
		response = self._run(ExceptionHandlers.bad_request(self._request(), UserValidationError("Nick vacío")));

		self.assertEqual(400, response.status_code);
		self.assertEqual({"detail": "Nick vacío"}, self._body(response));

	def test_validation_error_responds_400_in_spanish_naming_the_fields(self) -> None:
		"""`validation_error` responde 400 con `detail` en español que nombra los campos, sin el valor recibido."""
		error = RequestValidationError([
			{"type": "string_too_long", "loc": ("body", "title"), "msg": "String should have at most 100 characters", "input": "VALOR-SECRETO", "ctx": {"max_length": 100}},
			{"type": "less_than_equal", "loc": ("body", "pieces", 0, "opacity"), "msg": "Input should be less than or equal to 1", "input": 5, "ctx": {"le": 1}},
			{"type": "missing", "loc": ("query", "file_name"), "msg": "Field required", "input": None},
		]);

		response = self._run(ExceptionHandlers.validation_error(self._request(), error));
		body = self._body(response);

		self.assertEqual(400, response.status_code);
		self.assertEqual(["detail"], list(body.keys()));
		self.assertIn("title: no puede superar los 100 caracteres", body["detail"]);
		self.assertIn("pieces.0.opacity: debe ser menor o igual que 1", body["detail"]);
		self.assertIn("file_name: falta este campo", body["detail"]);
		self.assertNotIn("body", body["detail"]);
		self.assertNotIn("VALOR-SECRETO", body["detail"]);
		self.assertNotIn("String should", body["detail"]);

	def test_validation_error_with_unknown_type_gives_generic_reason(self) -> None:
		"""Un tipo de error que no se conoce da el motivo genérico, sin filtrar el mensaje original en inglés."""
		error = RequestValidationError([
			{"type": "tipo_raro", "loc": ("body", "campo"), "msg": "Some internal message", "input": 1},
		]);

		response = self._run(ExceptionHandlers.validation_error(self._request(), error));

		self.assertEqual({"detail": "Los datos enviados no son válidos (campo: valor no válido)"}, self._body(response));

	def test_validation_error_without_details_gives_the_base_message(self) -> None:
		"""Con otra excepción distinta, responde 400 con el mensaje base."""
		response = self._run(ExceptionHandlers.validation_error(self._request(), ValueError("otra")));

		self.assertEqual(400, response.status_code);
		self.assertEqual({"detail": "Los datos enviados no son válidos"}, self._body(response));

	def test_payload_too_large_responds_413_with_the_message(self) -> None:
		"""`payload_too_large` responde 413 con el motivo."""
		response = self._run(
			ExceptionHandlers.payload_too_large(self._request(), BIMModelContentTooLargeError("Demasiado grande"))
		);

		self.assertEqual(413, response.status_code);
		self.assertEqual({"detail": "Demasiado grande"}, self._body(response));

	def test_password_requirements_responds_400_with_the_failed_codes(self) -> None:
		"""`password_requirements` responde 400 con el motivo y los códigos de los requisitos incumplidos."""
		error = UserPasswordValidationError([PasswordRequirement.MIN_LENGTH, PasswordRequirement.DIGIT]);

		response = self._run(ExceptionHandlers.password_requirements(self._request(), error));
		body = self._body(response);

		self.assertEqual(400, response.status_code);
		self.assertEqual(["MIN_LENGTH", "DIGIT"], body["requirements"]);
		self.assertEqual(str(error), body["detail"]);

	def test_password_requirements_with_another_exception_gives_empty_codes(self) -> None:
		"""Si llega una excepción que no es de contraseña, responde 400 con la lista de requisitos vacía."""
		response = self._run(ExceptionHandlers.password_requirements(self._request(), ValueError("otra")));
		body = self._body(response);

		self.assertEqual(400, response.status_code);
		self.assertEqual([], body["requirements"]);
		self.assertEqual("otra", body["detail"]);

	def test_unauthorized_responds_401_and_logs_debug(self) -> None:
		"""`unauthorized` responde 401 con el motivo y lo anota como depuración con el método y la ruta."""
		response = self._run(
			ExceptionHandlers.unauthorized(self._request(), AuthSessionNotValidError("No hay una sesión iniciada"))
		);

		self.assertEqual(401, response.status_code);
		self.assertEqual({"detail": "No hay una sesión iniciada"}, self._body(response));
		log_text = self._read_log();
		self.assertIn("[DEBUG]", log_text);
		self.assertIn("GET /api/prueba", log_text);

	def test_forbidden_responds_403_and_logs_warning_with_client_address(self) -> None:
		"""`forbidden` responde 403 con el motivo y lo anota como aviso con la IP del cliente."""
		response = self._run(
			ExceptionHandlers.forbidden(self._request(client_host="10.1.2.3"), PermissionDeniedError("Sin permiso"))
		);

		self.assertEqual(403, response.status_code);
		self.assertEqual({"detail": "Sin permiso"}, self._body(response));
		log_text = self._read_log();
		self.assertIn("[WARNING]", log_text);
		self.assertIn("10.1.2.3", log_text);

	def test_forbidden_without_client_logs_unknown_address(self) -> None:
		"""Si la conexión no informa del cliente, el aviso dice «desconocida»."""
		self._run(ExceptionHandlers.forbidden(self._request(client_host=None), PermissionDeniedError("Sin permiso")));

		self.assertIn("desconocida", self._read_log());

	def test_conflict_responds_409_with_the_message(self) -> None:
		"""`conflict` responde 409 con el motivo."""
		response = self._run(ExceptionHandlers.conflict(self._request(), UserAlreadyExistsError("Ya existe")));

		self.assertEqual(409, response.status_code);
		self.assertEqual({"detail": "Ya existe"}, self._body(response));

	def test_too_many_requests_responds_429_with_the_message(self) -> None:
		"""`too_many_requests` responde 429 con el motivo."""
		response = self._run(
			ExceptionHandlers.too_many_requests(self._request(), AuthTooManyAttemptsError("Demasiados intentos"))
		);

		self.assertEqual(429, response.status_code);
		self.assertEqual({"detail": "Demasiados intentos"}, self._body(response));

	def test_file_storage_error_responds_500_hiding_the_detail(self) -> None:
		"""`file_storage_error` responde 500 genérico, sin el detalle, y deja el motivo en el log como error."""
		response = self._run(
			ExceptionHandlers.file_storage_error(self._request(), FileStorageError("C:/ruta/secreta.ifc"))
		);

		self.assertEqual(500, response.status_code);
		self.assertEqual({"detail": "Error al acceder al almacenamiento de ficheros"}, self._body(response));
		self.assertNotIn(b"secreta", response.body);
		log_text = self._read_log();
		self.assertIn("[ERROR]", log_text);
		self.assertIn("C:/ruta/secreta.ifc", log_text);

	def test_persistence_error_responds_500_hiding_the_detail(self) -> None:
		"""`persistence_error` responde 500 genérico, sin el detalle, y deja el motivo en el log como error."""
		response = self._run(ExceptionHandlers.persistence_error(self._request(), PersistenceError("SELECT roto")));

		self.assertEqual(500, response.status_code);
		self.assertEqual({"detail": "Error al acceder al almacenamiento"}, self._body(response));
		self.assertNotIn(b"SELECT", response.body);
		self.assertIn("[ERROR]", self._read_log());

	def test_unexpected_error_responds_500_hiding_the_detail(self) -> None:
		"""`unexpected_error` responde 500 genérico, sin el detalle, y deja el motivo en el log como error."""
		response = self._run(ExceptionHandlers.unexpected_error(self._request(), RuntimeError("fallo interno")));

		self.assertEqual(500, response.status_code);
		self.assertEqual({"detail": "Error interno del servidor"}, self._body(response));
		self.assertNotIn(b"fallo interno", response.body);
		log_text = self._read_log();
		self.assertIn("[ERROR]", log_text);
		self.assertIn("fallo interno", log_text);

	def test_every_application_exception_is_registered_with_its_handler(self) -> None:
		"""`AppStartupConfigurator` asocia cada excepción de aplicación con el handler del código HTTP que le toca."""
		app = FastAPI();
		AppStartupConfigurator.register_exception_handlers(app);
		expected: list[tuple[type[Exception], Any]] = [
			(ApplicationParameterNotFoundError, ExceptionHandlers.not_found),
			(BIMModelContentNotFoundError, ExceptionHandlers.not_found),
			(BIMModelNotFoundError, ExceptionHandlers.not_found),
			(UserNotFoundError, ExceptionHandlers.not_found),
			(VisualizationNotFoundError, ExceptionHandlers.not_found),
			(ApplicationParameterValidationError, ExceptionHandlers.bad_request),
			(BIMModelValidationError, ExceptionHandlers.bad_request),
			(UserValidationError, ExceptionHandlers.bad_request),
			(UserPasswordValidationError, ExceptionHandlers.password_requirements),
			(VisualizationValidationError, ExceptionHandlers.bad_request),
			(RequestValidationError, ExceptionHandlers.validation_error),
			(BIMModelContentTooLargeError, ExceptionHandlers.payload_too_large),
			(AuthInvalidCredentialsError, ExceptionHandlers.unauthorized),
			(AuthSessionNotValidError, ExceptionHandlers.unauthorized),
			(PermissionDeniedError, ExceptionHandlers.forbidden),
			(UserProtectedError, ExceptionHandlers.forbidden),
			(UserSelfDeletionError, ExceptionHandlers.forbidden),
			(UserAlreadyExistsError, ExceptionHandlers.conflict),
			(AuthTooManyAttemptsError, ExceptionHandlers.too_many_requests),
			(FileStorageError, ExceptionHandlers.file_storage_error),
			(PersistenceError, ExceptionHandlers.persistence_error),
			(Exception, ExceptionHandlers.unexpected_error),
		];

		for exception_type, handler in expected:
			self.assertIn(exception_type, app.exception_handlers, exception_type.__name__);
			self.assertIs(handler, app.exception_handlers[exception_type], exception_type.__name__);

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _request(self, client_host: str | None = "127.0.0.1") -> Request:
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

	def _run(self, handler_call: Coroutine[Any, Any, JSONResponse]) -> JSONResponse:
		"""Ejecuta un handler asíncrono hasta que termina.

		Args:
			handler_call: La llamada al handler (corrutina).

		Returns:
			La respuesta del handler.
		"""
		return asyncio.run(handler_call);

	def _body(self, response: JSONResponse) -> dict[str, Any]:
		"""Lee el cuerpo JSON de una respuesta.

		Args:
			response: Respuesta del handler.

		Returns:
			El cuerpo, como diccionario.
		"""
		body: dict[str, Any] = json.loads(bytes(response.body));
		return body;

	def _read_log(self) -> str:
		"""Cierra el log (para que se escriban los mensajes pendientes) y lo lee.

		Returns:
			El texto del fichero de log.
		"""
		Logger.close();
		return self._log_path.read_text(encoding="utf-8");

	# endregion PRIVATE METHODS

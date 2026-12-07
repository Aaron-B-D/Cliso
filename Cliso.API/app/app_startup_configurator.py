from fastapi import FastAPI;
from fastapi.exceptions import RequestValidationError;
from fastapi.middleware.cors import CORSMiddleware;
from starlette.middleware.base import BaseHTTPMiddleware;

from app.adapters.inbound.rest import ExceptionHandlers, RequestLogger;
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
from app.config import StartupParametersManager;


class AppStartupConfigurator:
	"""Configuración de la aplicación web que solo se puede hacer al crearla, antes de que arranque: CORS, respuestas a los errores y log de las peticiones.

	Clase estática: no se instancia. Se usa justo después de crear la aplicación y antes de su arranque (`lifespan`),
	porque FastAPI no deja registrar middlewares ni manejadores de errores cuando ya está en marcha. No tiene relación
	con los parámetros de la aplicación editables en caliente.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def register_cors(app: FastAPI) -> None:
		"""Registra qué webs pueden llamar a la API desde el navegador (CORS).

		En modo demo se aceptan todos los orígenes. Si no, solo los de `allowed_origins`; con la lista vacía no se autoriza
		ninguno (la web servida por el mismo origen, como detrás de un proxy, no lo necesita). Hay que hacerlo antes de que
		la aplicación arranque, por eso se leen aquí los parámetros de arranque y no en el `lifespan`.

		Se permiten las credenciales: sin ellas, el navegador no envía ni guarda la cookie de la sesión en las llamadas
		de otro origen. Con `*`, Starlette responde con el origen concreto de quien llama, que es lo que el navegador exige.

		RIESGO (modo demo): `*` con credenciales equivale a aceptar peticiones con la cookie de la sesión desde cualquier
		web. Si además la cookie va con `SameSite=None` (necesario para que la web y la API estén en sitios distintos),
		cualquier página que visite un usuario con sesión iniciada puede llamar a la API en su nombre (CSRF y lectura de
		respuestas). Es aceptable solo porque el modo demo usa datos de prueba y se borra en cada arranque; en un entorno
		real hay que usar `allowed_origins` con los orígenes concretos y la política `SameSite` más estricta posible.

		Args:
			app: Aplicación FastAPI en la que se registra.
		"""
		startup = StartupParametersManager.load();
		origins = ["*"] if startup.is_demo else startup.allowed_origins;
		app.add_middleware(
			CORSMiddleware, allow_origins=origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"]
		);

	@staticmethod
	def register_exception_handlers(app: FastAPI) -> None:
		"""Registra qué respuesta HTTP da la API a cada excepción que se escapa de un endpoint.

		Los handlers se agrupan en bloques por código de respuesta. Si una excepción no está registrada, la recoge el
		handler de `Exception` (500 genérico, con el motivo en el log). Una excepción registrada también cubre a sus subclases.

		Args:
			app: Aplicación FastAPI en la que se registran.
		"""
		# 404: no existe lo que se ha pedido.
		app.add_exception_handler(ApplicationParameterNotFoundError, ExceptionHandlers.not_found);
		app.add_exception_handler(BIMModelContentNotFoundError, ExceptionHandlers.not_found);
		app.add_exception_handler(BIMModelNotFoundError, ExceptionHandlers.not_found);
		app.add_exception_handler(UserNotFoundError, ExceptionHandlers.not_found);
		app.add_exception_handler(VisualizationNotFoundError, ExceptionHandlers.not_found);

		# 400: los datos recibidos no son válidos.
		app.add_exception_handler(ApplicationParameterValidationError, ExceptionHandlers.bad_request);
		app.add_exception_handler(BIMModelValidationError, ExceptionHandlers.bad_request);
		app.add_exception_handler(UserValidationError, ExceptionHandlers.bad_request);
		app.add_exception_handler(UserPasswordValidationError, ExceptionHandlers.password_requirements);
		app.add_exception_handler(VisualizationValidationError, ExceptionHandlers.bad_request);
		# Campos o parámetros de la petición que no cumplen el formato (en lugar del 422 por defecto de FastAPI).
		app.add_exception_handler(RequestValidationError, ExceptionHandlers.validation_error);

		# 401: no hay una sesión válida o las credenciales no son correctas.
		app.add_exception_handler(AuthInvalidCredentialsError, ExceptionHandlers.unauthorized);
		app.add_exception_handler(AuthSessionNotValidError, ExceptionHandlers.unauthorized);

		# 403: la operación no está permitida sobre lo indicado.
		app.add_exception_handler(PermissionDeniedError, ExceptionHandlers.forbidden);
		app.add_exception_handler(UserProtectedError, ExceptionHandlers.forbidden);
		app.add_exception_handler(UserSelfDeletionError, ExceptionHandlers.forbidden);

		# 409: choca con algo que ya existe.
		app.add_exception_handler(UserAlreadyExistsError, ExceptionHandlers.conflict);

		# 413: el contenido enviado supera el tamaño máximo.
		app.add_exception_handler(BIMModelContentTooLargeError, ExceptionHandlers.payload_too_large);

		# 429: demasiados intentos seguidos.
		app.add_exception_handler(AuthTooManyAttemptsError, ExceptionHandlers.too_many_requests);

		# 500: falla el almacenamiento (se registra en el log y al cliente no se le da el detalle).
		app.add_exception_handler(FileStorageError, ExceptionHandlers.file_storage_error);
		app.add_exception_handler(PersistenceError, ExceptionHandlers.persistence_error);

		# 500: cualquier otra excepción no prevista (se registra en el log y al cliente no se le da el detalle).
		app.add_exception_handler(Exception, ExceptionHandlers.unexpected_error);

	@staticmethod
	def register_request_logging(app: FastAPI) -> None:
		"""Registra el middleware que anota cada petición en el log (como depuración).

		Los middlewares envuelven a los registrados antes: este se registra el último para que sea el más externo y
		anote todas las peticiones, también las que responde el CORS por su cuenta (las de comprobación previa del
		navegador, `OPTIONS`).

		Args:
			app: Aplicación FastAPI en la que se registra.
		"""
		app.add_middleware(BaseHTTPMiddleware, dispatch=RequestLogger.log_request);

	# endregion PUBLIC STATIC METHODS

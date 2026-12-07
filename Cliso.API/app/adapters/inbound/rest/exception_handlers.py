from typing import Any;

from fastapi import Request;
from fastapi.exceptions import RequestValidationError;
from fastapi.responses import JSONResponse;

from app.application.exceptions import UserPasswordValidationError;
from app.logger import Logger;


class ExceptionHandlers:
	"""Traduce a respuestas HTTP las excepciones que se escapan de los endpoints.

	Clase estática: no se instancia. Cada método es el handler de un tipo de excepción; quien monta la aplicación los
	registra con `app.add_exception_handler`.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	async def not_found(request: Request, error: Exception) -> JSONResponse:
		"""Responde 404 cuando no existe lo que se ha pedido.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción de «no encontrado».

		Returns:
			Respuesta 404 con el motivo.
		"""
		return JSONResponse(status_code=404, content={"detail": str(error)});

	@staticmethod
	async def bad_request(request: Request, error: Exception) -> JSONResponse:
		"""Responde 400 cuando los datos recibidos no son válidos.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción de «datos no válidos».

		Returns:
			Respuesta 400 con el motivo.
		"""
		return JSONResponse(status_code=400, content={"detail": str(error)});

	@staticmethod
	async def validation_error(request: Request, error: Exception) -> JSONResponse:
		"""Responde 400 cuando la petición no cumple el formato esperado (campos o parámetros no válidos).

		Sustituye a la respuesta 422 que da FastAPI por defecto, para que todos los errores de datos tengan el mismo
		código y el mismo cuerpo. El mensaje, en español, nombra los campos y lo que falla, pero no incluye los valores
		recibidos ni detalles internos.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción de validación de la petición.

		Returns:
			Respuesta 400 con el motivo.
		"""
		problems: list[str] = [];
		if isinstance(error, RequestValidationError):
			for detail in error.errors():
				field_names: list[str] = [];
				for part in detail["loc"]:
					# El primer elemento (body, query, path) dice dónde está el campo, no cuál es.
					if part not in ("body", "query", "path", "header", "cookie"):
						field_names.append(str(part));
					else:
						pass;
				field = ".".join(field_names);
				reason = ExceptionHandlers._describe_validation_problem(detail["type"], detail.get("ctx"));
				if field != "":
					problems.append(f"{field}: {reason}");
				else:
					problems.append(reason);
		else:
			# Este handler solo se registra para RequestValidationError: no hay campos que describir.
			pass;
		message = "Los datos enviados no son válidos";
		if len(problems) > 0:
			message = f"{message} ({'; '.join(problems)})";
		else:
			pass;
		return JSONResponse(status_code=400, content={"detail": message});

	@staticmethod
	async def payload_too_large(request: Request, error: Exception) -> JSONResponse:
		"""Responde 413 cuando lo que se envía es más grande de lo permitido.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción de «contenido demasiado grande».

		Returns:
			Respuesta 413 con el motivo.
		"""
		return JSONResponse(status_code=413, content={"detail": str(error)});

	@staticmethod
	async def password_requirements(request: Request, error: Exception) -> JSONResponse:
		"""Responde 400 cuando una contraseña no cumple los requisitos mínimos, con los códigos de los que falla.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción de contraseña no válida.

		Returns:
			Respuesta 400 con el motivo y, en `requirements`, los códigos de los requisitos incumplidos.
		"""
		requirements: list[str] = [];
		if isinstance(error, UserPasswordValidationError):
			for requirement in error.requirements:
				requirements.append(requirement.value);
		else:
			# Este handler solo se registra para UserPasswordValidationError: no hay códigos que añadir.
			pass;
		return JSONResponse(status_code=400, content={"detail": str(error), "requirements": requirements});

	@staticmethod
	async def unauthorized(request: Request, error: Exception) -> JSONResponse:
		"""Responde 401 cuando no hay una sesión válida o las credenciales no son correctas.

		Se anota en el log solo como depuración: pedir algo sin sesión es lo normal al abrir la web, y los login
		fallidos ya los anota la autenticación, con el nick y la IP.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción de «no autenticado».

		Returns:
			Respuesta 401 con el motivo.
		"""
		Logger.debug(f"Petición no autenticada en {request.method} {request.url.path}: {error}");
		return JSONResponse(status_code=401, content={"detail": str(error)});

	@staticmethod
	async def forbidden(request: Request, error: Exception) -> JSONResponse:
		"""Responde 403 cuando la operación pedida no está permitida sobre lo indicado, y lo anota como aviso en el log.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción de «operación no permitida».

		Returns:
			Respuesta 403 con el motivo.
		"""
		client_address = request.client.host if request.client is not None else "desconocida";
		Logger.warning(f"Operación no permitida en {request.method} {request.url.path} desde {client_address}: {error}");
		return JSONResponse(status_code=403, content={"detail": str(error)});

	@staticmethod
	async def conflict(request: Request, error: Exception) -> JSONResponse:
		"""Responde 409 cuando lo que se quiere crear o cambiar choca con algo que ya existe.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción de «ya existe».

		Returns:
			Respuesta 409 con el motivo.
		"""
		return JSONResponse(status_code=409, content={"detail": str(error)});

	@staticmethod
	async def too_many_requests(request: Request, error: Exception) -> JSONResponse:
		"""Responde 429 cuando se han hecho demasiados intentos y el acceso queda bloqueado un tiempo.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción de «demasiados intentos».

		Returns:
			Respuesta 429 con el motivo.
		"""
		return JSONResponse(status_code=429, content={"detail": str(error)});

	@staticmethod
	async def file_storage_error(request: Request, error: Exception) -> JSONResponse:
		"""Responde 500 cuando falla el acceso al almacenamiento de ficheros, y deja el motivo en el log.

		Al cliente no se le da el detalle del fallo.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción de almacenamiento de ficheros.

		Returns:
			Respuesta 500 genérica.
		"""
		Logger.error(f"Error de almacenamiento de ficheros en {request.method} {request.url.path}.", error);
		return JSONResponse(status_code=500, content={"detail": "Error al acceder al almacenamiento de ficheros"});

	@staticmethod
	async def persistence_error(request: Request, error: Exception) -> JSONResponse:
		"""Responde 500 cuando falla el acceso al almacenamiento, y deja el motivo en el log.

		Al cliente no se le da el detalle del fallo.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción de almacenamiento.

		Returns:
			Respuesta 500 genérica.
		"""
		Logger.error(f"Error de persistencia en {request.method} {request.url.path}.", error);
		return JSONResponse(status_code=500, content={"detail": "Error al acceder al almacenamiento"});

	@staticmethod
	async def unexpected_error(request: Request, error: Exception) -> JSONResponse:
		"""Responde 500 ante cualquier excepción no prevista, y deja el motivo en el log.

		Al cliente no se le da el detalle del fallo.

		Args:
			request: Petición que provocó la excepción.
			error: Excepción no prevista.

		Returns:
			Respuesta 500 genérica.
		"""
		Logger.error(f"Error no previsto en {request.method} {request.url.path}.", error);
		return JSONResponse(status_code=500, content={"detail": "Error interno del servidor"});

	# endregion PUBLIC STATIC METHODS

	# region PRIVATE STATIC METHODS

	@staticmethod
	def _describe_validation_problem(error_type: str, context: dict[str, Any] | None) -> str:
		"""Traduce al español el tipo de un error de validación de Pydantic, sin incluir el valor recibido.

		Args:
			error_type: Tipo del error (`missing`, `string_too_long`...).
			context: Datos del límite que se ha incumplido (`max_length`, `ge`...), si los hay.

		Returns:
			La descripción del problema.
		"""
		limits: dict[str, Any] = context if context is not None else {};
		reason = "valor no válido";
		if error_type == "missing":
			reason = "falta este campo";
		elif error_type == "string_too_long":
			reason = f"no puede superar los {limits.get('max_length')} caracteres";
		elif error_type == "string_too_short":
			reason = f"debe tener al menos {limits.get('min_length')} caracteres";
		elif error_type == "string_pattern_mismatch":
			reason = "no tiene el formato esperado";
		elif error_type == "greater_than":
			reason = f"debe ser mayor que {limits.get('gt')}";
		elif error_type == "greater_than_equal":
			reason = f"debe ser mayor o igual que {limits.get('ge')}";
		elif error_type == "less_than":
			reason = f"debe ser menor que {limits.get('lt')}";
		elif error_type == "less_than_equal":
			reason = f"debe ser menor o igual que {limits.get('le')}";
		elif error_type in ("int_parsing", "int_type", "int_from_float"):
			reason = "debe ser un número entero";
		elif error_type in ("float_parsing", "float_type"):
			reason = "debe ser un número";
		elif error_type in ("bool_parsing", "bool_type"):
			reason = "debe ser verdadero o falso";
		elif error_type == "string_type":
			reason = "debe ser un texto";
		elif error_type == "literal_error":
			reason = f"debe ser uno de estos valores: {limits.get('expected')}";
		elif error_type in ("json_invalid", "model_attributes_type", "dict_type"):
			reason = "el cuerpo de la petición no tiene un formato válido";
		else:
			# Cualquier otro tipo de error se queda con el mensaje genérico.
			pass;
		return reason;

	# endregion PRIVATE STATIC METHODS

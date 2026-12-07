from pydantic import BaseModel;

from app.domain.models import ServerHealthCode;


class ServerHealthDto(BaseModel):
	"""DTO con el resultado de la comprobación de salud del servidor que se devuelve por la API."""

	# region PUBLIC PROPERTIES

	code: ServerHealthCode;
	"""Código del resultado: `OK` si todo va bien o el de lo que falla. Solo el código: sin cifras ni detalles internos."""

	# endregion PUBLIC PROPERTIES

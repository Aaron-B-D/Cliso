from app.adapters.inbound.rest import ServerHealthDto;
from app.domain.models import ServerHealthCode;


class ServerHealthMapper:
	"""Convierte el código de salud del servidor en su DTO.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_dto(code: ServerHealthCode) -> ServerHealthDto:
		"""Convierte un código de salud en su DTO, para responder por la API.

		Args:
			code: Código de salud.

		Returns:
			El DTO con el código.
		"""
		return ServerHealthDto(code=code);

	# endregion PUBLIC STATIC METHODS

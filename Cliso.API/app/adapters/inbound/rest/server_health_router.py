from fastapi import APIRouter;

from app.adapters.inbound.rest import ServerHealthDto;
from app.adapters.inbound.rest.mappers import ServerHealthMapper;
from app.application.ports.inbound import ServerHealthServiceBase;


class ServerHealthRouter:
	"""Endpoint de la salud del servidor.

	Clase estática: no se instancia. Es público (sin sesión) a propósito: lo consulta la web para saber si la API responde,
	también antes de iniciar sesión. Por eso solo devuelve un código, sin datos internos.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def create(service: ServerHealthServiceBase) -> APIRouter:
		"""Crea el router de la salud del servidor.

		Args:
			service: Servicio de salud que usa su endpoint.

		Returns:
			El router, listo para incluirlo en la aplicación.
		"""
		router = APIRouter(prefix="/health", tags=["Salud del servidor"]);

		@router.get("")
		def get_health() -> ServerHealthDto:
			"""Devuelve el resultado de la comprobación de salud del servidor.

			Responde siempre 200 si la API contesta: el estado va en el código. Un 5xx no viene de aquí, sino de quien hace de
			intermediario (proxy), y quiere decir que no se ha podido llegar a la API.

			Returns:
				El código de salud: `OK` o lo que falla.
			"""
			return ServerHealthMapper.to_dto(service.get_code());

		return router;

	# endregion PUBLIC STATIC METHODS

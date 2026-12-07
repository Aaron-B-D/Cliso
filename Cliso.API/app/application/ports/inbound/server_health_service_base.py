from abc import ABC, abstractmethod;

from app.domain.models import ServerHealthCode;


class ServerHealthServiceBase(ABC):
	"""Contrato del servicio de salud del servidor: lo que se puede pedir a la aplicación sobre su estado."""

	# region PUBLIC METHODS

	@abstractmethod
	def get_code(self) -> ServerHealthCode:
		"""Devuelve el resultado de la comprobación de salud del servidor.

		Nunca lanza una excepción: si una comprobación no puede hacerse, lo dice con el código que corresponda.

		Returns:
			`OK` si todo va bien o el código de lo primero que falla.
		"""

	# endregion PUBLIC METHODS

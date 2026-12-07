from copy import deepcopy;

from app.application.exceptions import ApplicationParameterNotFoundError;
from app.application.ports.outbound import ApplicationParameterRepositoryBase;
from app.domain.models import ApplicationParameter, ApplicationParameterType;


class FakeApplicationParameterRepository(ApplicationParameterRepositoryBase):
	"""Repositorio de parámetros de la aplicación en memoria que cumple el contrato del real, sin base de datos.

	Por defecto empieza con los cinco parámetros de los datos básicos de la base de datos.
	"""

	# region CONSTRUCTOR

	def __init__(self, parameters: list[ApplicationParameter] | None = None) -> None:
		"""Crea el repositorio con unos parámetros.

		Args:
			parameters: Parámetros iniciales. Si es None, los cinco de los datos básicos con sus valores por defecto.
		"""
		self.error_to_raise: Exception | None = None;
		"""Si no es None, todas las operaciones lanzan esta excepción (para probar fallos de persistencia)."""

		self._parameters: dict[ApplicationParameterType, ApplicationParameter] = {};
		"""Parámetros guardados, por tipo."""

		initial_parameters: list[ApplicationParameter] = [];
		if parameters is not None:
			initial_parameters = parameters;
		else:
			initial_parameters = [
				ApplicationParameter(type=ApplicationParameterType.LANGUAGE, default_value="es-ES", value="es-ES"),
				ApplicationParameter(
					type=ApplicationParameterType.BIM_MODELS_DIRECTORY, default_value="data/models", value="data/models"
				),
				ApplicationParameter(
					type=ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS, default_value="1800000", value="1800000"
				),
				ApplicationParameter(
					type=ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, default_value="30000", value="30000"
				),
				ApplicationParameter(
					type=ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, default_value="10240", value="10240"
				),
			];
		for parameter in initial_parameters:
			self._parameters[parameter.type] = deepcopy(parameter);

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def get_all(self) -> list[ApplicationParameter]:
		"""Recupera todos los parámetros, ordenados por tipo.

		Raises:
			Exception: La de `error_to_raise`, si está configurada.
		"""
		self._raise_if_configured();
		result = [deepcopy(parameter) for parameter in self._parameters.values()];
		result.sort(key=lambda parameter: parameter.type.value);
		return result;

	def get_by_type(self, parameter_type: ApplicationParameterType) -> ApplicationParameter:
		"""Recupera el parámetro de ese tipo.

		Raises:
			ApplicationParameterNotFoundError: Si no existe el parámetro.
		"""
		self._raise_if_configured();
		parameter = self._parameters.get(parameter_type);
		if parameter is None:
			raise ApplicationParameterNotFoundError(f"No existe el parámetro de la aplicación '{parameter_type}'");
		return deepcopy(parameter);

	def update(self, parameter_type: ApplicationParameterType, value: str) -> None:
		"""Guarda el valor actual de un parámetro. El valor por defecto no se modifica nunca.

		Raises:
			ApplicationParameterNotFoundError: Si no existe el parámetro.
		"""
		self._raise_if_configured();
		parameter = self._parameters.get(parameter_type);
		if parameter is None:
			raise ApplicationParameterNotFoundError(f"No existe el parámetro de la aplicación '{parameter_type}'");
		parameter.value = value;

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _raise_if_configured(self) -> None:
		"""Lanza `error_to_raise` si está configurada.

		Raises:
			Exception: La configurada en `error_to_raise`.
		"""
		if self.error_to_raise is not None:
			raise self.error_to_raise;

	# endregion PRIVATE METHODS

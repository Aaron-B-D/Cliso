from app.domain.models import ApplicationParameter, ApplicationParameterType;


class ApplicationParameterBuilder:
	"""Fábrica de parámetros de la aplicación de ejemplo para las pruebas, con valores por defecto válidos.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def build(
		type: ApplicationParameterType = ApplicationParameterType.LANGUAGE,
		default_value: str = "es-ES",
		value: str | None = None,
	) -> ApplicationParameter:
		"""Crea un parámetro de ejemplo.

		Args:
			type: Tipo del parámetro.
			default_value: Valor por defecto.
			value: Valor actual (si es None, igual al valor por defecto).

		Returns:
			El parámetro.
		"""
		current_value = default_value;
		if value is not None:
			current_value = value;
		else:
			# Sin valor actual: coincide con el valor por defecto.
			pass;
		return ApplicationParameter(type=type, default_value=default_value, value=current_value);

	@staticmethod
	def build_all() -> list[ApplicationParameter]:
		"""Crea los cinco parámetros de la aplicación con los valores de los datos básicos.

		Returns:
			Un parámetro por cada tipo, con su valor por defecto como valor actual.
		"""
		return [
			ApplicationParameterBuilder.build(ApplicationParameterType.LANGUAGE, "es-ES"),
			ApplicationParameterBuilder.build(ApplicationParameterType.BIM_MODELS_DIRECTORY, "data/models"),
			ApplicationParameterBuilder.build(ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS, "1800000"),
			ApplicationParameterBuilder.build(ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, "30000"),
			ApplicationParameterBuilder.build(ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "10240"),
		];

	# endregion PUBLIC STATIC METHODS

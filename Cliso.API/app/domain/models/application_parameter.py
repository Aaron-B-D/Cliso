from dataclasses import dataclass;

from app.domain.models.application_parameter_type import ApplicationParameterType;


@dataclass(kw_only=True)
class ApplicationParameter:
	"""Parámetro de la aplicación guardado en base de datos, que se puede editar sin tocar el fichero de arranque.

	Los valores son siempre texto: quien los usa los interpreta según el tipo de parámetro. Hay parámetros que se leen
	en cada uso y otros solo al arrancar, y estos últimos requieren reiniciar para aplicar un cambio.
	"""

	# region PUBLIC PROPERTIES

	type: ApplicationParameterType;
	"""Tipo de parámetro: identifica de cuál se trata."""

	default_value: str;
	"""Valor con el que se creó el parámetro."""

	value: str;
	"""Valor actual del parámetro."""

	# endregion PUBLIC PROPERTIES

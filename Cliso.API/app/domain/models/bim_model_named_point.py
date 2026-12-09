from dataclasses import dataclass;
from typing import ClassVar;

from app.domain.models.bim_model_point import BIMModelPoint;


@dataclass(kw_only=True)
class BIMModelNamedPoint(BIMModelPoint):
	"""Punto del modelo BIM con nombre y descripción, para distinguirlo de los demás de la pieza a la que pertenece."""

	# region PUBLIC CONSTANTS

	DESCRIPTION_MAX: ClassVar[int] = 1000;
	"""Longitud máxima, incluida, de la descripción de un punto."""

	NAME_MAX: ClassVar[int] = 100;
	"""Longitud máxima, incluida, del nombre de un punto."""

	# endregion PUBLIC CONSTANTS

	# region PUBLIC PROPERTIES

	name: str = "";
	"""Nombre del punto. Vacío si no tiene."""

	description: str = "";
	"""Descripción del punto. Vacía si no tiene."""

	# endregion PUBLIC PROPERTIES

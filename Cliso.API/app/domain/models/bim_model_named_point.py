from dataclasses import dataclass;

from app.domain.models.bim_model_point import BIMModelPoint;


@dataclass(kw_only=True)
class BIMModelNamedPoint(BIMModelPoint):
	"""Punto del modelo BIM con nombre y descripción, para distinguirlo de los demás de la pieza a la que pertenece."""

	# region PUBLIC PROPERTIES

	name: str = "";
	"""Nombre del punto. Vacío si no tiene."""

	description: str = "";
	"""Descripción del punto. Vacía si no tiene."""

	# endregion PUBLIC PROPERTIES

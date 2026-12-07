from dataclasses import dataclass;


@dataclass(kw_only=True)
class BIMModelPoint:
	"""Punto del modelo BIM, dado por sus tres coordenadas."""

	# region PUBLIC PROPERTIES

	x: float;
	"""Coordenada X del punto en el modelo BIM."""

	y: float;
	"""Coordenada Y del punto en el modelo BIM."""

	z: float;
	"""Coordenada Z del punto en el modelo BIM."""

	# endregion PUBLIC PROPERTIES

from pydantic import BaseModel;


class BIMModelPointDto(BaseModel):
	"""DTO de un punto del modelo BIM, de entrada y de salida."""

	# region PUBLIC PROPERTIES

	x: float;
	"""Coordenada X del punto en el modelo BIM."""

	y: float;
	"""Coordenada Y del punto en el modelo BIM."""

	z: float;
	"""Coordenada Z del punto en el modelo BIM."""

	# endregion PUBLIC PROPERTIES

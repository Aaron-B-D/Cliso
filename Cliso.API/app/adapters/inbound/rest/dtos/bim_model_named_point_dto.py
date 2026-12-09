from typing import Annotated;

from pydantic import StringConstraints;

from app.adapters.inbound.rest.dtos.bim_model_point_dto import BIMModelPointDto;
from app.domain.models import BIMModelNamedPoint;


class BIMModelNamedPointDto(BIMModelPointDto):
	"""DTO de un punto del modelo BIM con nombre y descripción, de entrada y de salida."""

	# region PUBLIC PROPERTIES

	name: Annotated[str, StringConstraints(max_length=BIMModelNamedPoint.NAME_MAX)] = "";
	"""Nombre del punto. Vacío si no tiene."""

	description: Annotated[str, StringConstraints(max_length=BIMModelNamedPoint.DESCRIPTION_MAX)] = "";
	"""Descripción del punto. Vacía si no tiene."""

	# endregion PUBLIC PROPERTIES

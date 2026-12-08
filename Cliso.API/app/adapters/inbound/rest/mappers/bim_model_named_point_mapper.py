from app.adapters.inbound.rest import BIMModelNamedPointDto;
from app.domain.models import BIMModelNamedPoint;


class BIMModelNamedPointMapper:
	"""Convierte, campo a campo, entre un punto con nombre del modelo BIM de dominio y su DTO.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_dto(point: BIMModelNamedPoint) -> BIMModelNamedPointDto:
		"""Convierte un punto con nombre de dominio en su DTO.

		Args:
			point: Punto de dominio.

		Returns:
			El DTO del punto.
		"""
		return BIMModelNamedPointDto(x=point.x, y=point.y, z=point.z, name=point.name, description=point.description);

	@staticmethod
	def to_domain(dto: BIMModelNamedPointDto) -> BIMModelNamedPoint:
		"""Convierte un DTO recibido en un punto con nombre de dominio.

		Args:
			dto: DTO recibido.

		Returns:
			El punto de dominio.
		"""
		return BIMModelNamedPoint(x=dto.x, y=dto.y, z=dto.z, name=dto.name, description=dto.description);

	# endregion PUBLIC STATIC METHODS

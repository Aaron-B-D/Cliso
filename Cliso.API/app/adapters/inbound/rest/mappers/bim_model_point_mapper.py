from app.adapters.inbound.rest import BIMModelPointDto;
from app.domain.models import BIMModelPoint;


class BIMModelPointMapper:
	"""Convierte, campo a campo, entre un punto del modelo BIM de dominio y su DTO.

	Clase estática: no se instancia.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def to_dto(point: BIMModelPoint) -> BIMModelPointDto:
		"""Convierte un punto de dominio en su DTO.

		Args:
			point: Punto de dominio.

		Returns:
			El DTO del punto.
		"""
		return BIMModelPointDto(x=point.x, y=point.y, z=point.z);

	@staticmethod
	def to_domain(dto: BIMModelPointDto) -> BIMModelPoint:
		"""Convierte un DTO recibido en un punto de dominio.

		Args:
			dto: DTO recibido.

		Returns:
			El punto de dominio.
		"""
		return BIMModelPoint(x=dto.x, y=dto.y, z=dto.z);

	# endregion PUBLIC STATIC METHODS

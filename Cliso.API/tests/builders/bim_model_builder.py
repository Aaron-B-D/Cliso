from datetime import datetime;
from typing import ClassVar;

from app.domain.models import BIMModel;


class BIMModelBuilder:
	"""Fábrica de modelos BIM de ejemplo para las pruebas, con valores por defecto válidos.

	Clase estática: no se instancia. El modelo nace sin `id` (como antes de guardarlo) salvo que se indique.
	"""

	# region PUBLIC CONSTANTS

	DEFAULT_STORED_FILE_NAME: ClassVar[str] = "00000000000000000000000000000001.ifc";
	"""Nombre de almacenamiento por defecto, fijo para que las pruebas sean deterministas."""

	DEFAULT_CREATION_DATE: ClassVar[datetime] = datetime(2025, 1, 1, 10, 0, 0);
	"""Fecha de creación por defecto, fija para que las pruebas sean deterministas."""

	# endregion PUBLIC CONSTANTS

	# region PUBLIC STATIC METHODS

	@staticmethod
	def build(
		id: int | None = None,
		name: str = "Modelo",
		description: str = "Descripción del modelo",
		observations: str = "",
		file_name: str = "modelo.ifc",
		stored_file_name: str = DEFAULT_STORED_FILE_NAME,
		active: bool = True,
		creation_date: datetime = DEFAULT_CREATION_DATE,
		update_date: datetime | None = None,
	) -> BIMModel:
		"""Crea un modelo BIM de ejemplo.

		Args:
			id: Identificador (None si no se ha guardado).
			name: Nombre.
			description: Descripción.
			observations: Observaciones.
			file_name: Nombre original del fichero (vacío si aún no tiene fichero).
			stored_file_name: Nombre con el que se guarda el fichero en disco.
			active: Si está activo.
			creation_date: Fecha de creación.
			update_date: Fecha de modificación (None si nunca se ha modificado).

		Returns:
			El modelo BIM.
		"""
		return BIMModel(
			id=id,
			name=name,
			description=description,
			observations=observations,
			file_name=file_name,
			stored_file_name=stored_file_name,
			active=active,
			creation_date=creation_date,
			update_date=update_date,
		);

	# endregion PUBLIC STATIC METHODS

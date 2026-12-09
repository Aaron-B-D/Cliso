import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import (
	BIMModelNamedPointDto,
	BIMModelPointDto,
	BIMModelVisualizationMarkerPieceDto,
	BIMModelVisualizationPolylinePieceDto,
	VisualizationPieceAppearanceDto,
);
from app.adapters.outbound.persistence import (
	BIMModelVisualizationMarkerPieceContentMapper,
	BIMModelVisualizationPolylinePieceContentMapper,
	VisualizationPieceAppearanceContentMapper,
);
from app.domain.models import BIMModelVisualizationMarkerPiece, BIMModelVisualizationPolylinePiece, VisualizationPieceAppearance;
from tests.builders import MarkerPieceBuilder, PolylinePieceBuilder;


class TestVisualizationPieceLimitsSync(unittest.TestCase):
	"""Comprueba que los DTO y los lectores del contenido guardado aceptan y rechazan lo mismo.

	Los rangos y formatos se definen una sola vez, en las clases de dominio. Si alguien vuelve a escribir un límite a mano en
	un DTO o en un lector, estas pruebas fallan porque ya no coinciden con el dominio.
	"""

	# region PUBLIC METHODS

	def test_opacity_limits_are_the_same_in_the_dto_and_the_stored_content(self) -> None:
		"""La opacidad admite sus dos extremos y rechaza lo que pasa de ellos, en el DTO y en el contenido guardado."""
		minimum = VisualizationPieceAppearance.OPACITY_MIN;
		maximum = VisualizationPieceAppearance.OPACITY_MAX;

		for valid in (minimum, maximum):
			VisualizationPieceAppearanceDto(opacity=valid);
			VisualizationPieceAppearanceContentMapper.from_data(1, {"opacity": valid});
		for invalid in (minimum - 0.1, maximum + 0.1):
			with self.assertRaises(ValidationError):
				VisualizationPieceAppearanceDto(opacity=invalid);
			with self.assertRaises(ValueError):
				VisualizationPieceAppearanceContentMapper.from_data(1, {"opacity": invalid});

	def test_color_format_is_the_same_for_the_appearance_and_the_marker_text(self) -> None:
		"""El color de la apariencia y el del título de un marcador aceptan y rechazan los mismos formatos, en el DTO y en el contenido guardado."""
		marker_data = BIMModelVisualizationMarkerPieceContentMapper.to_data(MarkerPieceBuilder.build());
		marker_dto = self._marker_dto_data();

		for valid in ("#aB09fF", "#000000"):
			VisualizationPieceAppearanceDto(color=valid);
			VisualizationPieceAppearanceContentMapper.from_data(1, {"color": valid});
			BIMModelVisualizationMarkerPieceDto.model_validate({**marker_dto, "text_color": valid});
			BIMModelVisualizationMarkerPieceContentMapper.from_data(1, {**marker_data, "text_color": valid});
		for invalid in ("#GGGGGG", "#FFF", "#12345678", "FF0000", "#FF0000\n", ""):
			with self.assertRaises(ValidationError):
				VisualizationPieceAppearanceDto(color=invalid);
			with self.assertRaises(ValueError):
				VisualizationPieceAppearanceContentMapper.from_data(1, {"color": invalid});
			with self.assertRaises(ValidationError):
				BIMModelVisualizationMarkerPieceDto.model_validate({**marker_dto, "text_color": invalid});
			with self.assertRaises(ValueError):
				BIMModelVisualizationMarkerPieceContentMapper.from_data(1, {**marker_data, "text_color": invalid});

	def test_marker_limits_are_the_same_in_the_dto_and_the_stored_content(self) -> None:
		"""El tamaño, el anclaje y las listas de valores permitidos de un marcador coinciden en el DTO y en el contenido guardado."""
		marker_data = BIMModelVisualizationMarkerPieceContentMapper.to_data(MarkerPieceBuilder.build());
		marker_dto = self._marker_dto_data();

		# Tamaño: el mínimo queda fuera y el máximo dentro
		BIMModelVisualizationMarkerPieceDto.model_validate({**marker_dto, "size": BIMModelVisualizationMarkerPiece.SIZE_MAX});
		BIMModelVisualizationMarkerPieceContentMapper.from_data(1, {**marker_data, "size": BIMModelVisualizationMarkerPiece.SIZE_MAX});
		for invalid_size in (BIMModelVisualizationMarkerPiece.SIZE_MIN, BIMModelVisualizationMarkerPiece.SIZE_MAX + 1):
			with self.assertRaises(ValidationError):
				BIMModelVisualizationMarkerPieceDto.model_validate({**marker_dto, "size": invalid_size});
			with self.assertRaises(ValueError):
				BIMModelVisualizationMarkerPieceContentMapper.from_data(1, {**marker_data, "size": invalid_size});

		# Anclaje: el mínimo vale y lo que está por debajo, no
		BIMModelVisualizationMarkerPieceDto.model_validate({**marker_dto, "anchor_id": BIMModelVisualizationMarkerPiece.ANCHOR_ID_MIN});
		BIMModelVisualizationMarkerPieceContentMapper.from_data(
			1, {**marker_data, "anchor_id": BIMModelVisualizationMarkerPiece.ANCHOR_ID_MIN}
		);
		with self.assertRaises(ValidationError):
			BIMModelVisualizationMarkerPieceDto.model_validate(
				{**marker_dto, "anchor_id": BIMModelVisualizationMarkerPiece.ANCHOR_ID_MIN - 1}
			);
		with self.assertRaises(ValueError):
			BIMModelVisualizationMarkerPieceContentMapper.from_data(
				1, {**marker_data, "anchor_id": BIMModelVisualizationMarkerPiece.ANCHOR_ID_MIN - 1}
			);

		# Listas de valores permitidos: cada valor vale y uno desconocido, no
		allowed: dict[str, tuple[str, ...]] = {
			"icon": BIMModelVisualizationMarkerPiece.ICONS,
			"link_target": BIMModelVisualizationMarkerPiece.LINK_TARGETS,
			"title_position": BIMModelVisualizationMarkerPiece.TITLE_POSITIONS,
		};
		for key, values in allowed.items():
			for value in values:
				BIMModelVisualizationMarkerPieceDto.model_validate({**marker_dto, key: value});
				BIMModelVisualizationMarkerPieceContentMapper.from_data(1, {**marker_data, key: value});
			with self.assertRaises(ValidationError):
				BIMModelVisualizationMarkerPieceDto.model_validate({**marker_dto, key: "DESCONOCIDO"});
			with self.assertRaises(ValueError):
				BIMModelVisualizationMarkerPieceContentMapper.from_data(1, {**marker_data, key: "DESCONOCIDO"});

	def test_polyline_limits_are_the_same_in_the_dto_and_the_stored_content(self) -> None:
		"""El grosor y el mínimo de puntos de una multilínea coinciden en el DTO y en el contenido guardado."""
		polyline_data = BIMModelVisualizationPolylinePieceContentMapper.to_data(PolylinePieceBuilder.build());
		polyline_dto = self._polyline_dto_data(BIMModelVisualizationPolylinePiece.POINTS_MIN);

		# Grosor: el mínimo queda fuera y el máximo dentro
		BIMModelVisualizationPolylinePieceDto.model_validate({**polyline_dto, "width": BIMModelVisualizationPolylinePiece.WIDTH_MAX});
		BIMModelVisualizationPolylinePieceContentMapper.from_data(
			1, {**polyline_data, "width": BIMModelVisualizationPolylinePiece.WIDTH_MAX}
		);
		for invalid_width in (BIMModelVisualizationPolylinePiece.WIDTH_MIN, BIMModelVisualizationPolylinePiece.WIDTH_MAX + 1):
			with self.assertRaises(ValidationError):
				BIMModelVisualizationPolylinePieceDto.model_validate({**polyline_dto, "width": invalid_width});
			with self.assertRaises(ValueError):
				BIMModelVisualizationPolylinePieceContentMapper.from_data(1, {**polyline_data, "width": invalid_width});

		# Puntos: con el mínimo vale y con uno menos, no
		too_few = self._polyline_dto_data(BIMModelVisualizationPolylinePiece.POINTS_MIN - 1);
		with self.assertRaises(ValidationError):
			BIMModelVisualizationPolylinePieceDto.model_validate(too_few);
		with self.assertRaises(ValueError):
			BIMModelVisualizationPolylinePieceContentMapper.from_data(
				1, {**polyline_data, "points": too_few["points"]}
			);

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _marker_dto_data(self) -> dict[str, object]:
		"""Crea los datos mínimos válidos de un marcador tal y como llegarían al DTO.

		Returns:
			Un diccionario con los datos de un marcador válido.
		"""
		return BIMModelVisualizationMarkerPieceDto(position=BIMModelPointDto(x=0.0, y=0.0, z=0.0)).model_dump();

	def _polyline_dto_data(self, point_count: int) -> dict[str, object]:
		"""Crea los datos de una multilínea con un número de puntos dado, tal y como llegarían al DTO.

		Args:
			point_count: Número de puntos.

		Returns:
			Un diccionario con los datos de la multilínea.
		"""
		points = [BIMModelNamedPointDto(x=float(index), y=0.0, z=0.0).model_dump() for index in range(point_count)];
		return {"points": points};

	# endregion PRIVATE METHODS

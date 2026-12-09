import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import BIMModelVisualizationPolylinePieceDto, VisualizationDto;
from app.domain.models import BIMModelNamedPoint, BIMModelVisualizationPolylinePiece;


class TestBIMModelVisualizationPolylinePieceDto(unittest.TestCase):
	"""Pruebas de las validaciones del DTO de una pieza de multilínea y de su lugar en `VisualizationDto`."""

	# region PRIVATE CONSTANTS

	_TWO_POINTS: list[dict[str, float]] = [{"x": 0, "y": 0, "z": 0}, {"x": 1, "y": 2, "z": 3}];
	"""Dos puntos válidos, el mínimo de una multilínea."""

	# endregion PRIVATE CONSTANTS

	# region PUBLIC METHODS

	def test_two_points_are_enough(self) -> None:
		"""Con dos puntos es válido: el tipo es POLYLINE y los demás datos llevan su valor por defecto."""
		dto = BIMModelVisualizationPolylinePieceDto.model_validate({"points": self._TWO_POINTS});

		self.assertEqual("POLYLINE", dto.type);
		self.assertEqual("#FF0000", dto.appearance.color);
		self.assertEqual(1.0, dto.appearance.opacity);
		self.assertEqual(1.0, dto.width);
		self.assertEqual("", dto.title);
		self.assertTrue(dto.appearance.visible_through_model);
		self.assertIsNone(dto.id);
		self.assertEqual(2, len(dto.points));
		self.assertEqual(3.0, dto.points[1].z);

	def test_points_are_required(self) -> None:
		"""Sin `points`, la validación falla."""
		with self.assertRaises(ValidationError):
			BIMModelVisualizationPolylinePieceDto.model_validate({});

	def test_fewer_than_two_points_are_rejected(self) -> None:
		"""Una lista vacía o con un solo punto se rechaza."""
		with self.assertRaises(ValidationError):
			BIMModelVisualizationPolylinePieceDto.model_validate({"points": []});
		with self.assertRaises(ValidationError):
			BIMModelVisualizationPolylinePieceDto.model_validate({"points": [{"x": 0, "y": 0, "z": 0}]});

	def test_more_than_500_points_are_rejected(self) -> None:
		"""500 puntos es el máximo: 501 se rechazan."""
		valid: list[dict[str, float]] = [{"x": 0, "y": 0, "z": 0} for _ in range(500)];
		too_many: list[dict[str, float]] = [{"x": 0, "y": 0, "z": 0} for _ in range(501)];

		dto = BIMModelVisualizationPolylinePieceDto.model_validate({"points": valid});

		self.assertEqual(500, len(dto.points));
		with self.assertRaises(ValidationError):
			BIMModelVisualizationPolylinePieceDto.model_validate({"points": too_many});

	def test_each_coordinate_of_a_point_is_required_and_numeric(self) -> None:
		"""Un punto sin alguna coordenada, o con una que no es un número, se rechaza."""
		with self.assertRaises(ValidationError):
			BIMModelVisualizationPolylinePieceDto.model_validate({"points": [{"x": 0, "y": 0}, {"x": 1, "y": 1, "z": 1}]});
		with self.assertRaises(ValidationError):
			BIMModelVisualizationPolylinePieceDto.model_validate(
				{"points": [{"x": "abc", "y": 0, "z": 0}, {"x": 1, "y": 1, "z": 1}]}
			);

	def test_invalid_color_is_rejected(self) -> None:
		"""Un color que no es `#RRGGBB` se rechaza."""
		for color in ["rojo", "#FFF", "#GGGGGG", "FF0000", ""]:
			with self.assertRaises(ValidationError):
				BIMModelVisualizationPolylinePieceDto.model_validate({"points": self._TWO_POINTS, "appearance": {"color": color}});

	def test_opacity_and_width_ranges(self) -> None:
		"""La opacidad (dentro de `appearance`) va de 0 a 1 (ambos incluidos) y el grosor de 0 (excluido) a 10."""
		for opacity in [-0.1, 1.1]:
			with self.assertRaises(ValidationError):
				BIMModelVisualizationPolylinePieceDto.model_validate(
					{"points": self._TWO_POINTS, "appearance": {"opacity": opacity}}
				);
		for width in [0, -1, 10.5]:
			with self.assertRaises(ValidationError):
				BIMModelVisualizationPolylinePieceDto.model_validate({"points": self._TWO_POINTS, "width": width});

		limits = BIMModelVisualizationPolylinePieceDto.model_validate(
			{"points": self._TWO_POINTS, "appearance": {"opacity": 0}, "width": 10}
		);

		self.assertEqual(0.0, limits.appearance.opacity);
		self.assertEqual(10.0, limits.width);

	def test_title_is_limited_to_100_characters(self) -> None:
		"""Un título de 100 caracteres es válido; de 101, no."""
		dto = BIMModelVisualizationPolylinePieceDto.model_validate({"points": self._TWO_POINTS, "title": "a" * 100});

		self.assertEqual(100, len(dto.title));
		with self.assertRaises(ValidationError):
			BIMModelVisualizationPolylinePieceDto.model_validate({"points": self._TWO_POINTS, "title": "a" * 101});

	def test_description_length_limit_is_the_domain_one(self) -> None:
		"""La descripción admite exactamente `DESCRIPTION_MAX` caracteres y rechaza uno más."""
		maximum = BIMModelVisualizationPolylinePiece.DESCRIPTION_MAX;

		BIMModelVisualizationPolylinePieceDto.model_validate({"points": self._TWO_POINTS, "description": "a" * maximum});
		with self.assertRaises(ValidationError):
			BIMModelVisualizationPolylinePieceDto.model_validate({"points": self._TWO_POINTS, "description": "a" * (maximum + 1)});

	def test_point_name_and_description_length_limits_are_the_domain_ones(self) -> None:
		"""El nombre y la descripción de un punto admiten exactamente su máximo y rechazan uno más."""
		limits = {"name": BIMModelNamedPoint.NAME_MAX, "description": BIMModelNamedPoint.DESCRIPTION_MAX};

		for field_name, maximum in limits.items():
			valid_point = {"x": 0, "y": 0, "z": 0, field_name: "a" * maximum};
			invalid_point = {"x": 0, "y": 0, "z": 0, field_name: "a" * (maximum + 1)};

			BIMModelVisualizationPolylinePieceDto.model_validate({"points": [valid_point, self._TWO_POINTS[1]]});
			with self.assertRaises(ValidationError):
				BIMModelVisualizationPolylinePieceDto.model_validate({"points": [invalid_point, self._TWO_POINTS[1]]});

	def test_only_polyline_type_is_accepted(self) -> None:
		"""Un tipo distinto de POLYLINE se rechaza."""
		with self.assertRaises(ValidationError):
			BIMModelVisualizationPolylinePieceDto.model_validate({"type": "MARKER", "points": self._TWO_POINTS});

	def test_visualization_dto_chooses_the_piece_dto_by_its_type(self) -> None:
		"""En una visualización, cada pieza se valida con el DTO de su `type`: marcadores y multilíneas pueden mezclarse."""
		dto = VisualizationDto.model_validate(
			{
				"bim_model_id": 1,
				"name": "Mezcla",
				"pieces": [
					{"type": "MARKER", "position": {"x": 1, "y": 2, "z": 3}},
					{"type": "POLYLINE", "points": self._TWO_POINTS},
				],
			}
		);

		assert dto.pieces is not None;
		self.assertEqual(["MARKER", "POLYLINE"], [piece.type for piece in dto.pieces]);
		self.assertIsInstance(dto.pieces[1], BIMModelVisualizationPolylinePieceDto);

	def test_visualization_dto_rejects_a_piece_with_an_unknown_type(self) -> None:
		"""Una pieza con un `type` desconocido, o sin él, se rechaza al validar la visualización."""
		with self.assertRaises(ValidationError):
			VisualizationDto.model_validate({"bim_model_id": 1, "name": "X", "pieces": [{"type": "CIRCLE", "position": {"x": 0, "y": 0, "z": 0}}]});
		with self.assertRaises(ValidationError):
			VisualizationDto.model_validate({"bim_model_id": 1, "name": "X", "pieces": [{"position": {"x": 0, "y": 0, "z": 0}}]});

	# endregion PUBLIC METHODS

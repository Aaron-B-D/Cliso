import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import BIMModelVisualizationMarkerPieceDto;


class TestBIMModelVisualizationMarkerPieceDto(unittest.TestCase):
	"""Pruebas de las validaciones del DTO de una pieza de marcador."""

	# region PUBLIC METHODS

	def test_coordinates_are_enough(self) -> None:
		"""Con las tres coordenadas es válido: el tipo es MARKER y el color, rojo por defecto."""
		dto = BIMModelVisualizationMarkerPieceDto.model_validate({"x": 1, "y": 2.5, "z": -3});

		self.assertEqual("MARKER", dto.type);
		self.assertEqual("#FF0000", dto.color);
		self.assertIsNone(dto.id);
		self.assertEqual(1.0, dto.x);
		self.assertEqual(2.5, dto.y);
		self.assertEqual(-3.0, dto.z);

	def test_each_coordinate_is_required(self) -> None:
		"""Si falta x, y o z, la validación falla."""
		for field_name in ["x", "y", "z"]:
			data: dict[str, object] = {"x": 1.0, "y": 2.0, "z": 3.0};
			del data[field_name];

			with self.assertRaises(ValidationError):
				BIMModelVisualizationMarkerPieceDto.model_validate(data);

	def test_non_numeric_coordinate_is_rejected(self) -> None:
		"""Una coordenada que no es un número se rechaza."""
		with self.assertRaises(ValidationError):
			BIMModelVisualizationMarkerPieceDto.model_validate({"x": "abc", "y": 0, "z": 0});

	def test_valid_color_is_accepted(self) -> None:
		"""Un color `#RRGGBB`, en mayúsculas o minúsculas, es válido."""
		for color in ["#00FF00", "#abcdef"]:
			dto = BIMModelVisualizationMarkerPieceDto.model_validate({"x": 0, "y": 0, "z": 0, "color": color});

			self.assertEqual(color, dto.color);

	def test_invalid_color_is_rejected(self) -> None:
		"""Un color que no es `#RRGGBB` se rechaza."""
		for color in ["rojo", "#FFF", "#GGGGGG", "FF0000", "#FF00000", ""]:
			with self.assertRaises(ValidationError):
				BIMModelVisualizationMarkerPieceDto.model_validate({"x": 0, "y": 0, "z": 0, "color": color});

	def test_only_marker_type_is_accepted(self) -> None:
		"""Un tipo distinto de MARKER se rechaza."""
		with self.assertRaises(ValidationError):
			BIMModelVisualizationMarkerPieceDto.model_validate({"type": "CIRCLE", "x": 0, "y": 0, "z": 0});

	def test_explicit_marker_type_is_accepted(self) -> None:
		"""El tipo MARKER indicado de forma explícita es válido."""
		dto = BIMModelVisualizationMarkerPieceDto.model_validate({"type": "MARKER", "x": 0, "y": 0, "z": 0});

		self.assertEqual("MARKER", dto.type);

	def test_extra_fields_are_ignored(self) -> None:
		"""Los campos desconocidos se ignoran."""
		dto = BIMModelVisualizationMarkerPieceDto.model_validate({"x": 0, "y": 0, "z": 0, "unknown_field": 9});

		self.assertNotIn("unknown_field", dto.model_dump());

	# endregion PUBLIC METHODS

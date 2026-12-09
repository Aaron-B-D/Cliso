import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import BIMModelVisualizationMarkerPieceDto;
from app.domain.models import BIMModelVisualizationMarkerPiece, VisualizationPiece;


class TestBIMModelVisualizationMarkerPieceDto(unittest.TestCase):
	"""Pruebas de las validaciones del DTO de una pieza de marcador."""

	# region PRIVATE CONSTANTS

	_POSITION: dict[str, float] = {"x": 1, "y": 2.5, "z": -3};
	"""Posición válida: lo único obligatorio de un marcador."""

	# endregion PRIVATE CONSTANTS

	# region PUBLIC METHODS

	def test_position_is_enough(self) -> None:
		"""Con la posición es válido: el tipo es MARKER y la apariencia, la de por defecto."""
		dto = BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION});

		self.assertEqual("MARKER", dto.type);
		self.assertEqual("#FF0000", dto.appearance.color);
		self.assertEqual(1.0, dto.appearance.opacity);
		self.assertTrue(dto.appearance.visible_through_model);
		self.assertEqual("", dto.title);
		self.assertIsNone(dto.id);
		self.assertEqual(1.0, dto.position.x);
		self.assertEqual(2.5, dto.position.y);
		self.assertEqual(-3.0, dto.position.z);

	def test_position_is_required(self) -> None:
		"""Sin `position`, la validación falla."""
		with self.assertRaises(ValidationError):
			BIMModelVisualizationMarkerPieceDto.model_validate({});

	def test_each_coordinate_is_required(self) -> None:
		"""Si falta x, y o z dentro de `position`, la validación falla."""
		for field_name in ["x", "y", "z"]:
			position: dict[str, float] = {"x": 1.0, "y": 2.0, "z": 3.0};
			del position[field_name];

			with self.assertRaises(ValidationError):
				BIMModelVisualizationMarkerPieceDto.model_validate({"position": position});

	def test_non_numeric_coordinate_is_rejected(self) -> None:
		"""Una coordenada que no es un número se rechaza."""
		with self.assertRaises(ValidationError):
			BIMModelVisualizationMarkerPieceDto.model_validate({"position": {"x": "abc", "y": 0, "z": 0}});

	def test_loose_coordinates_are_no_longer_a_position(self) -> None:
		"""Las coordenadas sueltas (`x`, `y`, `z`) del contrato antiguo no sustituyen a `position`."""
		with self.assertRaises(ValidationError):
			BIMModelVisualizationMarkerPieceDto.model_validate({"x": 1, "y": 2, "z": 3});

	def test_appearance_is_validated_with_its_own_rules(self) -> None:
		"""Un color o una opacidad inválidos dentro de `appearance` se rechazan, y los válidos se aceptan."""
		for color in ["#00FF00", "#abcdef"]:
			dto = BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "appearance": {"color": color}});

			self.assertEqual(color, dto.appearance.color);
		for color in ["rojo", "#FFF", "#GGGGGG", "FF0000", "#FF00000", ""]:
			with self.assertRaises(ValidationError):
				BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "appearance": {"color": color}});
		with self.assertRaises(ValidationError):
			BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "appearance": {"opacity": 1.5}});

	def test_link_accepts_empty_http_and_https(self) -> None:
		"""El enlace puede estar vacío o empezar por `http://` o `https://` con algo detrás."""
		for link in ["", "http://a.es", "https://a.es/ruta?x=1"]:
			dto = BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "link": link});

			self.assertEqual(link, dto.link);

	def test_link_rejects_other_schemes_and_empty_addresses(self) -> None:
		"""Un enlace con otro esquema, sin nada tras `http://` o con espacios se rechaza."""
		for link in ["javascript:alert(1)", "ftp://a.es", "http://", "https://", "a.es", "https://a es"]:
			with self.assertRaises(ValidationError):
				BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "link": link});

	def test_link_length_limit_is_the_domain_one(self) -> None:
		"""El enlace admite exactamente `LINK_MAX` caracteres y rechaza uno más."""
		prefix = "https://";
		valid_link = prefix + "a" * (BIMModelVisualizationMarkerPiece.LINK_MAX - len(prefix));

		BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "link": valid_link});
		with self.assertRaises(ValidationError):
			BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "link": valid_link + "a"});

	def test_description_length_limit_is_the_domain_one(self) -> None:
		"""La descripción admite exactamente `DESCRIPTION_MAX` caracteres y rechaza uno más."""
		maximum = BIMModelVisualizationMarkerPiece.DESCRIPTION_MAX;

		BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "description": "a" * maximum});
		with self.assertRaises(ValidationError):
			BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "description": "a" * (maximum + 1)});

	def test_title_length_limit_is_the_domain_one(self) -> None:
		"""El título admite exactamente `TITLE_MAX` caracteres y rechaza uno más."""
		maximum = VisualizationPiece.TITLE_MAX;

		BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "title": "a" * maximum});
		with self.assertRaises(ValidationError):
			BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "title": "a" * (maximum + 1)});

	def test_only_marker_type_is_accepted(self) -> None:
		"""Un tipo distinto de MARKER se rechaza."""
		with self.assertRaises(ValidationError):
			BIMModelVisualizationMarkerPieceDto.model_validate({"type": "CIRCLE", "position": self._POSITION});

	def test_explicit_marker_type_is_accepted(self) -> None:
		"""El tipo MARKER indicado de forma explícita es válido."""
		dto = BIMModelVisualizationMarkerPieceDto.model_validate({"type": "MARKER", "position": self._POSITION});

		self.assertEqual("MARKER", dto.type);

	def test_extra_fields_are_ignored(self) -> None:
		"""Los campos desconocidos se ignoran."""
		dto = BIMModelVisualizationMarkerPieceDto.model_validate({"position": self._POSITION, "unknown_field": 9});

		self.assertNotIn("unknown_field", dto.model_dump());

	# endregion PUBLIC METHODS

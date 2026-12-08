import unittest;

from pydantic import ValidationError;

from app.adapters.inbound.rest import BIMModelVisualizationMarkerPieceDto, VisualizationDto;


class TestVisualizationDto(unittest.TestCase):
	"""Pruebas de las validaciones del DTO de una visualización."""

	# region PUBLIC METHODS

	def test_model_id_and_name_are_enough(self) -> None:
		"""Con el modelo BIM y el nombre es válido: el resto toma su valor por defecto."""
		dto = VisualizationDto.model_validate({"bim_model_id": 1, "name": "Vista"});

		self.assertEqual("", dto.description);
		self.assertEqual("", dto.observations);
		self.assertFalse(dto.is_public);
		self.assertIsNone(dto.pieces);
		self.assertIsNone(dto.id);
		self.assertIsNone(dto.user_id);

	def test_bim_model_id_is_required(self) -> None:
		"""Sin modelo BIM, la validación falla."""
		with self.assertRaises(ValidationError):
			VisualizationDto.model_validate({"name": "Vista"});

	def test_name_is_required(self) -> None:
		"""Sin nombre, la validación falla."""
		with self.assertRaises(ValidationError):
			VisualizationDto.model_validate({"bim_model_id": 1});

	def test_bim_model_id_of_wrong_type_is_rejected(self) -> None:
		"""Un id de modelo que no es un número se rechaza."""
		with self.assertRaises(ValidationError):
			VisualizationDto.model_validate({"bim_model_id": "abc", "name": "Vista"});

	def test_is_public_of_wrong_type_is_rejected(self) -> None:
		"""Un `is_public` que no se puede entender como booleano se rechaza."""
		with self.assertRaises(ValidationError):
			VisualizationDto.model_validate({"bim_model_id": 1, "name": "V", "is_public": "quizás"});

	def test_pieces_are_validated(self) -> None:
		"""Una lista de piezas válidas se convierte en DTOs de pieza."""
		dto = VisualizationDto.model_validate(
			{"bim_model_id": 1, "name": "V", "pieces": [{"type": "MARKER", "position": {"x": 1, "y": 2, "z": 3}}]}
		);

		self.assertIsNotNone(dto.pieces);
		if dto.pieces is not None:
			self.assertEqual(1, len(dto.pieces));
			piece = dto.pieces[0];
			assert isinstance(piece, BIMModelVisualizationMarkerPieceDto);
			self.assertEqual(3.0, piece.position.z);
		else:
			self.fail("El DTO no lleva piezas");

	def test_empty_pieces_list_is_kept_empty(self) -> None:
		"""Una lista vacía de piezas se distingue de None (vaciar frente a no tocar)."""
		dto = VisualizationDto.model_validate({"bim_model_id": 1, "name": "V", "pieces": []});

		self.assertEqual([], dto.pieces);

	def test_invalid_piece_is_rejected(self) -> None:
		"""Una pieza a la que le falta una coordenada hace fallar toda la validación."""
		with self.assertRaises(ValidationError):
			VisualizationDto.model_validate({"bim_model_id": 1, "name": "V", "pieces": [{"type": "MARKER", "position": {"x": 1, "y": 2}}]});

	def test_extra_fields_are_ignored(self) -> None:
		"""Los campos desconocidos se ignoran."""
		dto = VisualizationDto.model_validate({"bim_model_id": 1, "name": "V", "active": False});

		self.assertNotIn("active", dto.model_dump());

	# endregion PUBLIC METHODS

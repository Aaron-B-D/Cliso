import unittest;
from datetime import datetime;

from pydantic import ValidationError;

from app.adapters.inbound.rest import BIMModelDto;


class TestBIMModelDto(unittest.TestCase):
	"""Pruebas de las validaciones del DTO de un modelo BIM."""

	# region PUBLIC METHODS

	def test_only_name_is_required(self) -> None:
		"""Con solo el nombre es válido: el resto toma sus valores por defecto."""
		dto = BIMModelDto.model_validate({"name": "Modelo"});

		self.assertEqual("Modelo", dto.name);
		self.assertEqual("", dto.description);
		self.assertEqual("", dto.observations);
		self.assertIsNone(dto.id);
		self.assertIsNone(dto.file_name);
		self.assertIsNone(dto.creation_date);
		self.assertIsNone(dto.file_size);

	def test_name_is_required(self) -> None:
		"""Sin nombre, la validación falla."""
		with self.assertRaises(ValidationError):
			BIMModelDto.model_validate({"description": "Sin nombre"});

	def test_name_of_wrong_type_is_rejected(self) -> None:
		"""Un nombre que no es texto se rechaza."""
		with self.assertRaises(ValidationError):
			BIMModelDto.model_validate({"name": 5});

	def test_creation_date_is_parsed_from_iso_text(self) -> None:
		"""La fecha en texto ISO 8601 se convierte en datetime."""
		dto = BIMModelDto.model_validate({"name": "M", "creation_date": "2025-03-04T05:06:07"});

		self.assertEqual(datetime(2025, 3, 4, 5, 6, 7), dto.creation_date);

	def test_invalid_creation_date_is_rejected(self) -> None:
		"""Una fecha que no se entiende se rechaza."""
		with self.assertRaises(ValidationError):
			BIMModelDto.model_validate({"name": "M", "creation_date": "ayer"});

	def test_invalid_id_is_rejected(self) -> None:
		"""Un id que no es un número se rechaza."""
		with self.assertRaises(ValidationError):
			BIMModelDto.model_validate({"name": "M", "id": "abc"});

	def test_extra_fields_are_ignored(self) -> None:
		"""Los campos desconocidos (por ejemplo, `stored_file_name`) se ignoran."""
		dto = BIMModelDto.model_validate({"name": "M", "stored_file_name": "x.ifc"});

		self.assertNotIn("stored_file_name", dto.model_dump());

	# endregion PUBLIC METHODS

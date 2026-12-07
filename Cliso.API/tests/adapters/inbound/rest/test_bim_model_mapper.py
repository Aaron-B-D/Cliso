import unittest;
from datetime import datetime;

from app.adapters.inbound.rest import BIMModelDto, BIMModelMapper;
from app.domain.wrappers import BIMModelWrapper;


class TestBIMModelMapper(unittest.TestCase):
	"""Pruebas de la conversión entre el modelo BIM de dominio y su DTO."""

	# region PUBLIC METHODS

	def test_to_dto_copies_every_field(self) -> None:
		"""Al convertir a DTO se copian, campo a campo, los datos del modelo y el tamaño del fichero."""
		creation_date = datetime(2025, 3, 4, 5, 6, 7);
		wrapper = BIMModelWrapper(
			id=7,
			name="Edificio A",
			description="Descripción",
			observations="Observaciones",
			file_name="edificio.ifc",
			stored_file_name="abc.ifc",
			creation_date=creation_date,
			file_size=2048,
		);

		dto = BIMModelMapper.to_dto(wrapper);

		self.assertEqual(7, dto.id);
		self.assertEqual("Edificio A", dto.name);
		self.assertEqual("Descripción", dto.description);
		self.assertEqual("Observaciones", dto.observations);
		self.assertEqual("edificio.ifc", dto.file_name);
		self.assertEqual(creation_date, dto.creation_date);
		self.assertEqual(2048, dto.file_size);

	def test_to_dto_does_not_expose_stored_file_name(self) -> None:
		"""El nombre con el que se guarda el fichero en disco es un dato interno: no sale en el DTO."""
		wrapper = BIMModelWrapper(
			id=1, name="Modelo", file_name="modelo.ifc", stored_file_name="secreto.ifc", file_size=0
		);

		dto = BIMModelMapper.to_dto(wrapper);

		self.assertNotIn("stored_file_name", dto.model_dump());
		self.assertNotIn("secreto.ifc", dto.model_dump().values());

	def test_to_dto_keeps_zero_file_size(self) -> None:
		"""Un modelo sin fichero sale con tamaño 0, no con None."""
		wrapper = BIMModelWrapper(id=1, name="Modelo", file_name="", file_size=0);

		dto = BIMModelMapper.to_dto(wrapper);

		self.assertEqual(0, dto.file_size);

	def test_to_domain_copies_client_fields_and_uses_given_file_name(self) -> None:
		"""Al convertir a dominio se copian nombre, descripción y observaciones; el fichero lo decide quien llama."""
		dto = BIMModelDto(name="Edificio B", description="Desc", observations="Obs");

		model = BIMModelMapper.to_domain(dto, "subido.ifc");

		self.assertEqual("Edificio B", model.name);
		self.assertEqual("Desc", model.description);
		self.assertEqual("Obs", model.observations);
		self.assertEqual("subido.ifc", model.file_name);

	def test_to_domain_ignores_system_fields_of_the_dto(self) -> None:
		"""El id, el nombre de fichero y la fecha de creación que mande el cliente se ignoran."""
		dto = BIMModelDto(
			id=99,
			name="Modelo",
			file_name="malicioso.ifc",
			creation_date=datetime(2000, 1, 1),
			file_size=12345,
		);

		model = BIMModelMapper.to_domain(dto, "guardado.ifc");

		self.assertIsNone(model.id);
		self.assertEqual("guardado.ifc", model.file_name);
		self.assertNotEqual(datetime(2000, 1, 1), model.creation_date);
		self.assertTrue(model.active);
		self.assertIsNone(model.update_date);

	def test_to_domain_generates_stored_file_name(self) -> None:
		"""El modelo de dominio recibe un nombre de almacenamiento aleatorio, distinto en cada conversión."""
		dto = BIMModelDto(name="Modelo");

		first = BIMModelMapper.to_domain(dto, "a.ifc");
		second = BIMModelMapper.to_domain(dto, "a.ifc");

		self.assertTrue(first.stored_file_name.endswith(".ifc"));
		self.assertNotEqual(first.stored_file_name, second.stored_file_name);

	# endregion PUBLIC METHODS

import re;
import unittest;

from app.domain.models import BIMModel;


class TestBIMModel(unittest.TestCase):
	"""Pruebas de los valores por defecto y del nombre de fichero generado de un modelo BIM."""

	def test_defaults(self) -> None:
		"""Un modelo recién creado está activo, sin id, sin fecha de modificación y con textos vacíos."""
		model = BIMModel(name="Edificio", file_name="");

		self.assertIsNone(model.id);
		self.assertTrue(model.active);
		self.assertIsNone(model.update_date);
		self.assertEqual(model.description, "");
		self.assertEqual(model.observations, "");
		self.assertIsNotNone(model.creation_date);

	def test_stored_file_name_is_generated_with_ifc_extension(self) -> None:
		"""El nombre guardado en disco es un identificador hexadecimal de 32 caracteres con extensión .ifc."""
		model = BIMModel(name="Edificio", file_name="");

		self.assertIsNotNone(re.fullmatch(r"[0-9a-f]{32}\.ifc", model.stored_file_name));

	def test_stored_file_name_is_unique_per_model(self) -> None:
		"""Dos modelos distintos nunca comparten nombre de fichero guardado."""
		first = BIMModel(name="Uno", file_name="");
		second = BIMModel(name="Uno", file_name="");

		self.assertNotEqual(first.stored_file_name, second.stored_file_name);

	def test_stored_file_name_can_be_given(self) -> None:
		"""Si se indica un nombre guardado (al leer de base de datos) se respeta."""
		model = BIMModel(name="Edificio", file_name="a.ifc", stored_file_name="fijo.ifc");

		self.assertEqual(model.stored_file_name, "fijo.ifc");

	def test_stored_file_name_does_not_depend_on_original_file_name(self) -> None:
		"""El nombre original del fichero no influye en el nombre guardado."""
		model = BIMModel(name="Edificio", file_name="mi plano.ifc");

		self.assertNotIn("plano", model.stored_file_name);


if __name__ == "__main__":
	unittest.main();

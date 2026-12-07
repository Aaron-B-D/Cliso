import unittest;

from app.domain.models import BIMModel;
from app.domain.wrappers import BIMModelWrapper;


class TestBIMModelWrapper(unittest.TestCase):
	"""Pruebas del modelo BIM ampliado con el tamaño de su fichero."""

	def test_is_a_bim_model(self) -> None:
		"""El wrapper es un BIMModel con un dato extra."""
		wrapper = BIMModelWrapper(name="Edificio", file_name="a.ifc", file_size=10);

		self.assertIsInstance(wrapper, BIMModel);

	def test_keeps_file_size(self) -> None:
		"""El tamaño del fichero se conserva."""
		wrapper = BIMModelWrapper(name="Edificio", file_name="a.ifc", file_size=2048);

		self.assertEqual(wrapper.file_size, 2048);

	def test_zero_file_size_means_no_file(self) -> None:
		"""Un tamaño 0 es válido (modelo sin fichero) y el resto de campos conservan sus valores por defecto."""
		wrapper = BIMModelWrapper(name="Edificio", file_name="", file_size=0);

		self.assertEqual(wrapper.file_size, 0);
		self.assertTrue(wrapper.active);
		self.assertTrue(wrapper.stored_file_name.endswith(".ifc"));

	def test_file_size_is_required(self) -> None:
		"""El tamaño del fichero es obligatorio: sin él no se puede crear el wrapper."""
		with self.assertRaises(TypeError):
			BIMModelWrapper(name="Edificio", file_name="a.ifc");  # pyright: ignore[reportCallIssue]


if __name__ == "__main__":
	unittest.main();

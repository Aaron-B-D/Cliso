import unittest;

from app.domain.models import Permission;


class TestPermission(unittest.TestCase):
	"""Pruebas de los códigos de los permisos, que viajan al cliente."""

	def test_value_is_the_name(self) -> None:
		"""El valor de cada permiso es igual a su nombre: es el código que recibe el cliente."""
		for permission in Permission:
			self.assertEqual(permission.value, permission.name);

	def test_there_are_eleven_permissions(self) -> None:
		"""Hay once permisos: añadir uno obliga a revisar la matriz de permisos."""
		self.assertEqual(len(list(Permission)), 11);

	def test_own_and_any_variants_exist(self) -> None:
		"""Las visualizaciones distinguen entre lo propio y lo ajeno."""
		names = [permission.name for permission in Permission];

		self.assertIn("VISUALIZATIONS_EDIT_OWN", names);
		self.assertIn("VISUALIZATIONS_EDIT_ANY", names);
		self.assertIn("VISUALIZATIONS_DELETE_OWN", names);
		self.assertIn("VISUALIZATIONS_DELETE_ANY", names);

	def test_unknown_text_raises_value_error(self) -> None:
		"""Un texto que no es un permiso lanza ValueError."""
		with self.assertRaises(ValueError):
			Permission("TODO");


if __name__ == "__main__":
	unittest.main();

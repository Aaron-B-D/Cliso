import unittest;

from app.domain.models import UserRole;


class TestUserRole(unittest.TestCase):
	"""Pruebas de los códigos de los roles, que se guardan en base de datos y viajan al cliente."""

	def test_values_are_the_stored_codes(self) -> None:
		"""Los valores de los roles no deben cambiar: están guardados en la columna `role`."""
		self.assertEqual(UserRole.ADMIN.value, "ADMIN");
		self.assertEqual(UserRole.OPERATOR.value, "OPERATOR");
		self.assertEqual(UserRole.VIEWER.value, "VIEWER");

	def test_there_are_exactly_three_roles(self) -> None:
		"""Hay tres roles: añadir uno obliga a revisar la matriz de permisos."""
		self.assertEqual(len(list(UserRole)), 3);

	def test_can_be_built_from_stored_text(self) -> None:
		"""Un texto guardado se convierte de nuevo en su rol."""
		self.assertEqual(UserRole("VIEWER"), UserRole.VIEWER);

	def test_unknown_text_raises_value_error(self) -> None:
		"""Un texto que no es un rol lanza ValueError."""
		with self.assertRaises(ValueError):
			UserRole("SUPERADMIN");

	def test_role_equals_its_text(self) -> None:
		"""Al ser un StrEnum, el rol se compara directamente con su texto."""
		self.assertEqual(UserRole.ADMIN, "ADMIN");


if __name__ == "__main__":
	unittest.main();

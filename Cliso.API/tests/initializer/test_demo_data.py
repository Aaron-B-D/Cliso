import unittest;

from app.domain.models import UserRole;
from app.initializer import DemoData;
from app.utils import PasswordUtils;


class TestDemoData(unittest.TestCase):
	"""Pruebas de `DemoData`: datos de demostración como objetos de dominio, sin guardar y sin tocar disco."""

	# region TESTS: USERS

	def test_get_users_returns_two_operators_and_a_viewer_without_id(self) -> None:
		"""Hay dos operadores y un visor, todos sin `id` (sin guardar)."""
		users = DemoData.get_users();

		self.assertEqual(3, len(users));
		self.assertEqual([UserRole.OPERATOR, UserRole.OPERATOR, UserRole.VIEWER], [user.role for user in users]);
		for user in users:
			self.assertIsNone(user.id);

	def test_get_users_has_unique_nicks_including_the_public_constants(self) -> None:
		"""Los nicks son únicos y entre ellos están los de las constantes públicas."""
		nicks = [user.nick for user in DemoData.get_users()];

		self.assertEqual(len(nicks), len(set(nicks)));
		self.assertIn(DemoData.OPERATOR_NICK, nicks);
		self.assertIn(DemoData.OPERATOR2_NICK, nicks);

	def test_get_users_password_is_the_hashed_nick(self) -> None:
		"""La contraseña de cada usuario demo es su nick, guardada hasheada."""
		for user in DemoData.get_users():
			self.assertNotEqual(user.nick, user.password);
			self.assertTrue(PasswordUtils.verify(user.nick, user.password));

	def test_get_users_does_not_include_the_admin(self) -> None:
		"""El administrador no está entre los usuarios demo."""
		for user in DemoData.get_users():
			self.assertNotEqual(UserRole.ADMIN, user.role);

	# endregion TESTS: USERS

	# region TESTS: BIM MODELS

	def test_get_bim_models_returns_four_models_without_id(self) -> None:
		"""Hay cuatro modelos, sin `id`."""
		models = DemoData.get_bim_models();

		self.assertEqual(4, len(models));
		for model in models:
			self.assertIsNone(model.id);

	def test_get_bim_models_has_unique_file_names_and_stored_file_names(self) -> None:
		"""Ni los nombres de fichero ni los guardados se repiten (el guardado es único en la base de datos)."""
		models = DemoData.get_bim_models();

		file_names = [model.file_name for model in models];
		stored_names = [model.stored_file_name for model in models];
		self.assertEqual(4, len(set(file_names)));
		self.assertEqual(4, len(set(stored_names)));

	def test_get_bim_models_uses_the_public_file_constants(self) -> None:
		"""Los ficheros de los modelos son los de las constantes públicas."""
		file_names = [model.file_name for model in DemoData.get_bim_models()];

		self.assertEqual(
			sorted([DemoData.HOUSE_FILE, DemoData.DUPLEX_FILE, DemoData.HUB_FILE, DemoData.WELLNESS_FILE]),
			sorted(file_names),
		);

	def test_get_bim_model_file_path_points_to_an_existing_ifc_file(self) -> None:
		"""La ruta del fichero de cada modelo existe en disco y se llama como el `file_name`."""
		for model in DemoData.get_bim_models():
			path = DemoData.get_bim_model_file_path(model);

			self.assertEqual(model.file_name, path.name);
			self.assertTrue(path.is_file());

	# endregion TESTS: BIM MODELS

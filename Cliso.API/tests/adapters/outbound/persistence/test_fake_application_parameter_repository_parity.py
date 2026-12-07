import unittest;

from app.adapters.outbound.persistence import SQLiteApplicationParameterRepository;
from tests.fakes import FakeApplicationParameterRepository;
from tests.helpers import TemporarySqliteDatabase;


class TestFakeApplicationParameterRepositoryParity(unittest.TestCase):
	"""Comprueba que el doble en memoria de los parámetros no se desfasa de los datos básicos de la base de datos real."""

	# region SETUP

	def setUp(self) -> None:
		"""Crea una base de datos SQLite temporal recién creada, con sus datos básicos."""
		self._database = TemporarySqliteDatabase();
		self._database.create();

	def tearDown(self) -> None:
		"""Borra la base de datos temporal."""
		self._database.dispose();

	# endregion SETUP

	# region TESTS

	def test_fake_get_all_matches_sqlite_on_a_new_database(self) -> None:
		"""`get_all` del doble coincide en tipo, valor por defecto y valor actual con el repositorio SQLite."""
		real = SQLiteApplicationParameterRepository(self._database.connect_provider()).get_all();
		fake = FakeApplicationParameterRepository().get_all();

		self.assertEqual(len(real), len(fake));
		for index in range(len(real)):
			self.assertEqual(real[index].type, fake[index].type);
			self.assertEqual(real[index].default_value, fake[index].default_value);
			self.assertEqual(real[index].value, fake[index].value);

	# endregion TESTS

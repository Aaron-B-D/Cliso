import unittest;

from app.application.exceptions import ApplicationParameterNotFoundError, PersistenceError;
from app.domain.models import ApplicationParameterType;
from tests.builders import ApplicationParameterBuilder;
from tests.fakes import FakeApplicationParameterRepository;


class TestFakeApplicationParameterRepository(unittest.TestCase):
	"""Pruebas de humo: el doble de parámetros cumple el contrato del repositorio."""

	def setUp(self) -> None:
		"""Crea un repositorio con los parámetros por defecto."""
		self.repository = FakeApplicationParameterRepository();

	def test_get_all_returns_five_parameters_sorted_by_type(self) -> None:
		"""Por defecto hay cinco parámetros, ordenados por tipo."""
		types = [parameter.type.value for parameter in self.repository.get_all()];
		self.assertEqual(5, len(types));
		self.assertEqual(sorted(types), types);

	def test_update_changes_value_but_not_default(self) -> None:
		"""update cambia el valor actual y nunca el valor por defecto."""
		self.repository.update(ApplicationParameterType.LANGUAGE, "en-US");
		parameter = self.repository.get_by_type(ApplicationParameterType.LANGUAGE);
		self.assertEqual("en-US", parameter.value);
		self.assertEqual("es-ES", parameter.default_value);

	def test_get_by_type_returns_copy(self) -> None:
		"""get_by_type devuelve una copia: modificarla no cambia lo guardado."""
		parameter = self.repository.get_by_type(ApplicationParameterType.LANGUAGE);
		parameter.value = "xx";
		self.assertEqual("es-ES", self.repository.get_by_type(ApplicationParameterType.LANGUAGE).value);

	def test_missing_parameter_raises(self) -> None:
		"""Con un repositorio sin parámetros, get_by_type y update lanzan ApplicationParameterNotFoundError."""
		empty = FakeApplicationParameterRepository([]);
		with self.assertRaises(ApplicationParameterNotFoundError):
			empty.get_by_type(ApplicationParameterType.LANGUAGE);
		with self.assertRaises(ApplicationParameterNotFoundError):
			empty.update(ApplicationParameterType.LANGUAGE, "en-US");

	def test_custom_initial_parameters(self) -> None:
		"""Los parámetros iniciales indicados sustituyen a los por defecto."""
		custom = FakeApplicationParameterRepository(
			[ApplicationParameterBuilder.build(ApplicationParameterType.LANGUAGE, "es-ES", "fr-FR")]
		);
		self.assertEqual(1, len(custom.get_all()));
		self.assertEqual("fr-FR", custom.get_by_type(ApplicationParameterType.LANGUAGE).value);

	def test_error_to_raise_is_raised(self) -> None:
		"""Con error_to_raise configurado, las operaciones lanzan esa excepción."""
		self.repository.error_to_raise = PersistenceError("fallo simulado");
		with self.assertRaises(PersistenceError):
			self.repository.get_all();

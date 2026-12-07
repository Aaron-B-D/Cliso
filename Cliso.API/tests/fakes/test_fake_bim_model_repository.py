import unittest;

from app.application.exceptions import BIMModelNotFoundError, PersistenceError;
from tests.builders import BIMModelBuilder;
from tests.fakes import FakeBIMModelRepository;


class TestFakeBIMModelRepository(unittest.TestCase):
	"""Pruebas de humo: el doble de modelos BIM cumple el contrato del repositorio."""

	def setUp(self) -> None:
		"""Crea un repositorio vacío."""
		self.repository = FakeBIMModelRepository();

	def test_add_assigns_id_and_get_by_id_returns_copy(self) -> None:
		"""Añadir asigna el id y get_by_id devuelve una copia independiente."""
		added = self.repository.add(BIMModelBuilder.build(name="Torre"));
		self.assertEqual(1, added.id);
		found = self.repository.get_by_id(1);
		found.name = "Cambiado";
		self.assertEqual("Torre", self.repository.get_by_id(1).name);

	def test_get_all_returns_active_sorted_by_name(self) -> None:
		"""get_all devuelve solo los activos, ordenados por nombre."""
		self.repository.add(BIMModelBuilder.build(name="C"));
		self.repository.add(BIMModelBuilder.build(name="A"));
		removed = self.repository.add(BIMModelBuilder.build(name="B"));
		self.repository.deactivate(removed.id or 0);
		names = [model.name for model in self.repository.get_all()];
		self.assertEqual(["A", "C"], names);

	def test_get_by_id_inactive_needs_include_inactive(self) -> None:
		"""Un modelo inactivo solo se encuentra con include_inactive."""
		added = self.repository.add(BIMModelBuilder.build());
		self.repository.deactivate(added.id or 0);
		with self.assertRaises(BIMModelNotFoundError):
			self.repository.get_by_id(added.id or 0);
		self.assertFalse(self.repository.get_by_id(added.id or 0, include_inactive=True).active);

	def test_update_keeps_stored_file_name(self) -> None:
		"""update cambia los datos editables y nunca el nombre de almacenamiento."""
		added = self.repository.add(BIMModelBuilder.build(stored_file_name="a.ifc"));
		changes = BIMModelBuilder.build(id=added.id, name="Nuevo", file_name="nuevo.ifc", stored_file_name="b.ifc");
		self.repository.update(changes);
		stored = self.repository.get_by_id(added.id or 0);
		self.assertEqual("Nuevo", stored.name);
		self.assertEqual("nuevo.ifc", stored.file_name);
		self.assertEqual("a.ifc", stored.stored_file_name);
		self.assertIsNotNone(stored.update_date);

	def test_missing_id_raises(self) -> None:
		"""get_by_id, update, deactivate y delete de un id inexistente lanzan BIMModelNotFoundError."""
		with self.assertRaises(BIMModelNotFoundError):
			self.repository.get_by_id(99);
		with self.assertRaises(BIMModelNotFoundError):
			self.repository.update(BIMModelBuilder.build(id=99));
		with self.assertRaises(BIMModelNotFoundError):
			self.repository.deactivate(99);
		with self.assertRaises(BIMModelNotFoundError):
			self.repository.delete(99);

	def test_delete_removes_even_inactive(self) -> None:
		"""delete borra de verdad, aunque el modelo esté inactivo."""
		added = self.repository.add(BIMModelBuilder.build());
		self.repository.deactivate(added.id or 0);
		self.repository.delete(added.id or 0);
		with self.assertRaises(BIMModelNotFoundError):
			self.repository.get_by_id(added.id or 0, include_inactive=True);

	def test_error_to_raise_is_raised(self) -> None:
		"""Con error_to_raise configurado, las operaciones lanzan esa excepción."""
		self.repository.error_to_raise = PersistenceError("fallo simulado");
		with self.assertRaises(PersistenceError):
			self.repository.get_all();

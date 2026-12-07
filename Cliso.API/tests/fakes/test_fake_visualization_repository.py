import unittest;

from app.application.exceptions import PersistenceError, VisualizationNotFoundError;
from tests.builders import MarkerPieceBuilder, VisualizationBuilder;
from tests.fakes import FakeVisualizationRepository;


class TestFakeVisualizationRepository(unittest.TestCase):
	"""Pruebas de humo: el doble de visualizaciones cumple el contrato del repositorio."""

	def setUp(self) -> None:
		"""Crea un repositorio vacío."""
		self.repository = FakeVisualizationRepository();

	def test_add_assigns_ids_to_visualization_and_pieces(self) -> None:
		"""Añadir asigna el id de la visualización y el de cada pieza."""
		added = self.repository.add(
			VisualizationBuilder.build(pieces=[MarkerPieceBuilder.build(), MarkerPieceBuilder.build()])
		);
		self.assertEqual(1, added.id);
		assert added.pieces is not None;
		self.assertEqual([1, 2], [piece.id for piece in added.pieces]);

	def test_depth_zero_returns_no_pieces(self) -> None:
		"""Con profundidad 0 las piezas quedan a None; con 1 se devuelven."""
		added = self.repository.add(VisualizationBuilder.build(pieces=[MarkerPieceBuilder.build()]));
		shallow = self.repository.get_by_id(added.id or 0, 0);
		deep = self.repository.get_by_id(added.id or 0, 1);
		self.assertIsNone(shallow.pieces);
		assert deep.pieces is not None;
		self.assertEqual(1, len(deep.pieces));

	def test_get_all_filters_by_model_and_visibility(self) -> None:
		"""get_all filtra por modelo, por visibilidad (públicas y propias) y excluye las inactivas."""
		self.repository.add(VisualizationBuilder.build(name="Propia", user_id=1, bim_model_id=1));
		self.repository.add(VisualizationBuilder.build(name="Pública", user_id=2, bim_model_id=1, is_public=True));
		self.repository.add(VisualizationBuilder.build(name="Ajena", user_id=2, bim_model_id=1));
		self.repository.add(VisualizationBuilder.build(name="Otro modelo", user_id=1, bim_model_id=2));
		removed = self.repository.add(VisualizationBuilder.build(name="Borrada", user_id=1, bim_model_id=1));
		self.repository.deactivate(removed.id or 0);
		visible = [item.name for item in self.repository.get_all(1, 1, 0)];
		everything = [item.name for item in self.repository.get_all(None, None, 0)];
		self.assertEqual(["Propia", "Pública"], visible);
		self.assertEqual(["Ajena", "Otro modelo", "Propia", "Pública"], everything);

	def test_update_replaces_pieces_only_if_not_none(self) -> None:
		"""update sustituye las piezas si no son None y las deja como están si lo son."""
		added = self.repository.add(VisualizationBuilder.build(pieces=[MarkerPieceBuilder.build(x=1.0)]));
		self.repository.update(VisualizationBuilder.build(id=added.id, name="Nueva", pieces=None));
		kept = self.repository.get_by_id(added.id or 0, 1);
		assert kept.pieces is not None;
		self.assertEqual("Nueva", kept.name);
		self.assertEqual(1, len(kept.pieces));
		self.assertIsNotNone(kept.update_date);
		self.repository.update(VisualizationBuilder.build(id=added.id, pieces=[]));
		replaced = self.repository.get_by_id(added.id or 0, 1);
		self.assertEqual([], replaced.pieces);

	def test_missing_id_raises(self) -> None:
		"""get_by_id, update, deactivate y delete de un id inexistente lanzan VisualizationNotFoundError."""
		with self.assertRaises(VisualizationNotFoundError):
			self.repository.get_by_id(99, 0);
		with self.assertRaises(VisualizationNotFoundError):
			self.repository.update(VisualizationBuilder.build(id=99));
		with self.assertRaises(VisualizationNotFoundError):
			self.repository.deactivate(99);
		with self.assertRaises(VisualizationNotFoundError):
			self.repository.delete(99);

	def test_inactive_needs_include_inactive(self) -> None:
		"""Una visualización inactiva solo se encuentra con include_inactive."""
		added = self.repository.add(VisualizationBuilder.build());
		self.repository.deactivate(added.id or 0);
		with self.assertRaises(VisualizationNotFoundError):
			self.repository.get_by_id(added.id or 0, 0);
		self.assertFalse(self.repository.get_by_id(added.id or 0, 0, include_inactive=True).active);

	def test_error_to_raise_is_raised(self) -> None:
		"""Con error_to_raise configurado, las operaciones lanzan esa excepción."""
		self.repository.error_to_raise = PersistenceError("fallo simulado");
		with self.assertRaises(PersistenceError):
			self.repository.get_all(None, None, 0);

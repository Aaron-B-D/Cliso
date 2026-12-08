import io;
import sys;
import tempfile;
import unittest;
from pathlib import Path;

from app.application.exceptions import (
	BIMModelNotFoundError,
	PermissionDeniedError,
	PersistenceError,
	VisualizationNotFoundError,
	VisualizationValidationError,
);
from app.application.use_cases import PermissionService, VisualizationService;
from app.domain.models import (
	BIMModelNamedPoint,
	BIMModelVisualizationMarkerPiece,
	BIMModelVisualizationPolylinePiece,
	Session,
	UserRole,
	Visualization,
	VisualizationPiece,
);
from app.logger import Logger, LogLevel;
from tests.builders import BIMModelBuilder, MarkerPieceBuilder, PolylinePieceBuilder, SessionBuilder, VisualizationBuilder;
from tests.fakes import FakeBIMModelRepository, FakeVisualizationRepository;


class TestVisualizationService(unittest.TestCase):
	"""Pruebas de `VisualizationService`: alta, consulta, modificación y borrado según rol, propiedad y visibilidad.

	Usa el `PermissionService` real (la matriz de permisos de verdad) y repositorios en memoria.
	"""

	# region CONSTANTS

	_OWNER_ID = 1;
	"""Identificador del propietario de las visualizaciones de ejemplo."""

	_OTHER_ID = 2;
	"""Identificador de otro usuario, distinto del propietario."""

	# endregion CONSTANTS

	# region SETUP

	def setUp(self) -> None:
		"""Prepara el logger en una carpeta temporal y un servicio con dos modelos BIM y cuatro visualizaciones."""
		self._temp_directory = tempfile.TemporaryDirectory();
		self._original_stderr = sys.stderr;
		sys.stderr = io.StringIO();
		Logger.setup(Path(self._temp_directory.name) / "test.log", LogLevel.DEBUG);
		self.addCleanup(Logger.close);

		self.bim_model_repository = FakeBIMModelRepository(
			[BIMModelBuilder.build(id=1, name="Modelo 1"), BIMModelBuilder.build(id=2, name="Modelo 2")]
		);
		# Siempre con `pieces` explícitas: el doble devuelve None con profundidad 1 si no las tiene.
		self.repository = FakeVisualizationRepository(
			[
				VisualizationBuilder.build(
					id=10, user_id=self._OWNER_ID, bim_model_id=1, name="A privada del dueño", is_public=False,
					pieces=[MarkerPieceBuilder.build(id=100)],
				),
				VisualizationBuilder.build(
					id=11, user_id=self._OWNER_ID, bim_model_id=1, name="B pública del dueño", is_public=True,
					pieces=[],
				),
				VisualizationBuilder.build(
					id=12, user_id=self._OTHER_ID, bim_model_id=2, name="C privada ajena", is_public=False,
					pieces=[],
				),
				VisualizationBuilder.build(
					id=13, user_id=self._OTHER_ID, bim_model_id=2, name="D pública ajena", is_public=True,
					pieces=[],
				),
				VisualizationBuilder.build(
					id=14, user_id=self._OWNER_ID, bim_model_id=1, name="E inactiva", is_public=True, active=False,
					pieces=[],
				),
			]
		);
		self.service = VisualizationService(self.repository, self.bim_model_repository, PermissionService());

	def tearDown(self) -> None:
		"""Cierra el logger, restaura la consola y borra la carpeta temporal."""
		Logger.close();
		sys.stderr = self._original_stderr;
		self._temp_directory.cleanup();

	# endregion SETUP

	# region HELPERS

	def _session(self, role: UserRole, user_id: int) -> Session:
		"""Crea la sesión de un usuario con el rol y el identificador indicados."""
		return SessionBuilder.for_role(role, user_id);

	def _new_visualization(
		self, name: str = "Nueva", bim_model_id: int = 1, pieces: list[VisualizationPiece] | None = None
	) -> Visualization:
		"""Crea una visualización nueva (sin `id`), con piezas explícitas ([] si no se indican)."""
		new_pieces: list[VisualizationPiece] = [];
		if pieces is not None:
			new_pieces = pieces;
		else:
			# No se indican piezas: la visualización va sin ellas.
			pass;
		return VisualizationBuilder.build(
			user_id=999, bim_model_id=bim_model_id, name=name, pieces=new_pieces
		);

	def _changes(
		self, name: str = "Cambiada", bim_model_id: int = 1, pieces: list[VisualizationPiece] | None = None
	) -> Visualization:
		"""Crea una visualización con los datos nuevos para `update_visualization` (`pieces` None si no se indican)."""
		return VisualizationBuilder.build(
			bim_model_id=bim_model_id,
			name=name,
			description="Descripción nueva",
			observations="Observaciones nuevas",
			is_public=True,
			pieces=pieces,
		);

	def _names(self, visualizations: list[Visualization]) -> list[str]:
		"""Devuelve los nombres de una lista de visualizaciones, en su orden."""
		return [visualization.name for visualization in visualizations];

	# endregion HELPERS

	# region get_visualizations

	def test_get_visualizations_as_viewer_returns_public_and_own(self) -> None:
		"""Sin VIEW_ANY (rol operador) se ven las públicas y las propias, no las privadas ajenas ni las inactivas."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		result = self.service.get_visualizations(session, None, 0);
		self.assertEqual(
			["A privada del dueño", "B pública del dueño", "D pública ajena"], self._names(result)
		);

	def test_get_visualizations_as_other_user_does_not_see_foreign_private(self) -> None:
		"""Otro operador no ve la privada del dueño, pero sí las públicas y la suya."""
		session = self._session(UserRole.OPERATOR, self._OTHER_ID);
		result = self.service.get_visualizations(session, None, 0);
		self.assertEqual(["B pública del dueño", "C privada ajena", "D pública ajena"], self._names(result));

	def test_get_visualizations_as_admin_sees_all_active(self) -> None:
		"""El administrador (VIEW_ANY) ve todas las activas, incluidas las privadas ajenas."""
		session = self._session(UserRole.ADMIN, 77);
		result = self.service.get_visualizations(session, None, 0);
		self.assertEqual(4, len(result));
		self.assertNotIn("E inactiva", self._names(result));

	def test_get_visualizations_filters_by_bim_model(self) -> None:
		"""Con `bim_model_id` solo se devuelven las de ese modelo."""
		session = self._session(UserRole.ADMIN, 77);
		result = self.service.get_visualizations(session, 2, 0);
		self.assertEqual(["C privada ajena", "D pública ajena"], self._names(result));

	def test_get_visualizations_of_model_without_visualizations_is_empty(self) -> None:
		"""Un modelo sin visualizaciones da una lista vacía, no un error."""
		session = self._session(UserRole.ADMIN, 77);
		self.assertEqual([], self.service.get_visualizations(session, 99, 0));

	def test_get_visualizations_depth_controls_pieces(self) -> None:
		"""Con profundidad 0 las piezas son None; con 1 se devuelven."""
		session = self._session(UserRole.ADMIN, 77);
		shallow = self.service.get_visualizations(session, 1, 0);
		deep = self.service.get_visualizations(session, 1, 1);
		self.assertIsNone(shallow[0].pieces);
		self.assertIsNotNone(deep[0].pieces);
		if deep[0].pieces is not None:
			self.assertEqual(1, len(deep[0].pieces));

	def test_get_visualizations_persistence_error(self) -> None:
		"""Un fallo del almacenamiento se propaga."""
		self.repository.error_to_raise = PersistenceError("fallo");
		with self.assertRaises(PersistenceError):
			self.service.get_visualizations(self._session(UserRole.ADMIN, 77), None, 0);

	# endregion get_visualizations

	# region get_visualization

	def test_get_visualization_own_private(self) -> None:
		"""El propietario ve su visualización privada."""
		session = self._session(UserRole.VIEWER, self._OWNER_ID);
		result = self.service.get_visualization(session, 10, 0);
		self.assertEqual(10, result.id);

	def test_get_visualization_public_of_other(self) -> None:
		"""Cualquiera ve una visualización pública ajena."""
		session = self._session(UserRole.VIEWER, 55);
		self.assertEqual(11, self.service.get_visualization(session, 11, 0).id);

	def test_get_visualization_private_of_other_is_not_found(self) -> None:
		"""Una privada ajena se trata como inexistente (404) para quien no tiene VIEW_ANY."""
		session = self._session(UserRole.OPERATOR, 55);
		with self.assertRaises(VisualizationNotFoundError):
			self.service.get_visualization(session, 10, 0);

	def test_get_visualization_private_of_other_as_admin(self) -> None:
		"""El administrador sí ve una privada ajena."""
		session = self._session(UserRole.ADMIN, 55);
		self.assertEqual(10, self.service.get_visualization(session, 10, 0).id);

	def test_get_visualization_does_not_exist(self) -> None:
		"""Un identificador inexistente lanza VisualizationNotFoundError."""
		with self.assertRaises(VisualizationNotFoundError):
			self.service.get_visualization(self._session(UserRole.ADMIN, 1), 999, 0);

	def test_get_visualization_inactive_is_not_found(self) -> None:
		"""Una visualización con borrado lógico no se recupera."""
		with self.assertRaises(VisualizationNotFoundError):
			self.service.get_visualization(self._session(UserRole.ADMIN, 1), 14, 0);

	def test_get_visualization_depth_returns_pieces(self) -> None:
		"""Con profundidad 1 vienen las piezas; con 0, None."""
		session = self._session(UserRole.ADMIN, 1);
		self.assertIsNone(self.service.get_visualization(session, 10, 0).pieces);
		pieces = self.service.get_visualization(session, 10, 1).pieces;
		self.assertIsNotNone(pieces);
		if pieces is not None:
			self.assertEqual(100, pieces[0].id);

	def test_get_visualization_persistence_error(self) -> None:
		"""Un fallo del almacenamiento se propaga."""
		self.repository.error_to_raise = PersistenceError("fallo");
		with self.assertRaises(PersistenceError):
			self.service.get_visualization(self._session(UserRole.ADMIN, 1), 10, 0);

	# endregion get_visualization

	# region add_visualization

	def test_add_visualization_assigns_id_and_owner(self) -> None:
		"""Al crear, el sistema pone el `id` y el propietario es el de la sesión, no el que venía en el objeto."""
		session = self._session(UserRole.OPERATOR, 42);
		saved = self.service.add_visualization(session, self._new_visualization());
		self.assertIsNotNone(saved.id);
		self.assertEqual(42, saved.user_id);
		stored = self.repository.get_by_id(saved.id if saved.id is not None else -1, 0);
		self.assertEqual(42, stored.user_id);

	def test_add_visualization_assigns_piece_ids(self) -> None:
		"""Las piezas guardadas reciben su propio `id`."""
		session = self._session(UserRole.OPERATOR, 42);
		pieces: list[VisualizationPiece] = [MarkerPieceBuilder.build(), MarkerPieceBuilder.build(x=5.0)];
		saved = self.service.add_visualization(session, self._new_visualization(pieces=pieces));
		self.assertIsNotNone(saved.pieces);
		if saved.pieces is not None:
			self.assertEqual(2, len(saved.pieces));
			self.assertIsNotNone(saved.pieces[0].id);
			self.assertNotEqual(saved.pieces[0].id, saved.pieces[1].id);

	def test_add_visualization_assigns_layer_order_from_the_list_order(self) -> None:
		"""El orden de capa de cada pieza es su posición en la lista (0, 1, 2...), sea cual sea el que traiga."""
		session = self._session(UserRole.OPERATOR, 42);
		first = MarkerPieceBuilder.build();
		first.layer_order = 9;
		second = MarkerPieceBuilder.build(x=5.0);
		second.layer_order = 9;
		saved = self.service.add_visualization(session, self._new_visualization(pieces=[first, second]));
		stored = self.repository.get_by_id(saved.id if saved.id is not None else -1, 1).pieces;
		self.assertIsNotNone(stored);
		if stored is not None:
			self.assertEqual([0, 1], [piece.layer_order for piece in stored]);

	def test_add_visualization_trims_name(self) -> None:
		"""El nombre se guarda sin espacios al principio ni al final."""
		session = self._session(UserRole.OPERATOR, 42);
		saved = self.service.add_visualization(session, self._new_visualization(name="  Mi vista  "));
		self.assertEqual("Mi vista", saved.name);

	def test_add_visualization_admin_allowed(self) -> None:
		"""El administrador también puede crear."""
		saved = self.service.add_visualization(self._session(UserRole.ADMIN, 3), self._new_visualization());
		self.assertEqual(3, saved.user_id);

	def test_add_visualization_viewer_denied(self) -> None:
		"""El rol visor no tiene VISUALIZATIONS_CREATE."""
		with self.assertRaises(PermissionDeniedError):
			self.service.add_visualization(self._session(UserRole.VIEWER, 3), self._new_visualization());

	def test_add_visualization_empty_name(self) -> None:
		"""Un nombre vacío o solo de espacios no es válido."""
		session = self._session(UserRole.OPERATOR, 3);
		with self.assertRaises(VisualizationValidationError):
			self.service.add_visualization(session, self._new_visualization(name=""));
		with self.assertRaises(VisualizationValidationError):
			self.service.add_visualization(session, self._new_visualization(name="   "));

	def test_add_visualization_name_length_limit(self) -> None:
		"""200 caracteres es el máximo permitido; 201, no."""
		session = self._session(UserRole.OPERATOR, 3);
		saved = self.service.add_visualization(session, self._new_visualization(name="a" * 200));
		self.assertEqual(200, len(saved.name));
		with self.assertRaises(VisualizationValidationError):
			self.service.add_visualization(session, self._new_visualization(name="a" * 201));

	def test_add_visualization_name_limit_counts_trimmed_name(self) -> None:
		"""Los espacios de los extremos no cuentan para el límite."""
		session = self._session(UserRole.OPERATOR, 3);
		saved = self.service.add_visualization(session, self._new_visualization(name=" " + "a" * 200 + " "));
		self.assertEqual(200, len(saved.name));

	def test_add_visualization_non_finite_coordinates(self) -> None:
		"""NaN e infinito en cualquier coordenada de una pieza se rechazan."""
		session = self._session(UserRole.OPERATOR, 3);
		for bad_piece in (
			MarkerPieceBuilder.build(x=float("nan")),
			MarkerPieceBuilder.build(y=float("inf")),
			MarkerPieceBuilder.build(z=float("-inf")),
		):
			with self.assertRaises(VisualizationValidationError):
				self.service.add_visualization(session, self._new_visualization(pieces=[bad_piece]));

	def test_add_visualization_non_finite_polyline_point(self) -> None:
		"""NaN e infinito en cualquier coordenada de un punto de una multilínea se rechazan."""
		session = self._session(UserRole.OPERATOR, 3);
		for bad_point in (
			BIMModelNamedPoint(x=float("nan"), y=0.0, z=0.0),
			BIMModelNamedPoint(x=0.0, y=float("inf"), z=0.0),
			BIMModelNamedPoint(x=0.0, y=0.0, z=float("-inf")),
		):
			polyline = PolylinePieceBuilder.build(points=[BIMModelNamedPoint(x=0.0, y=0.0, z=0.0), bad_point]);
			with self.assertRaises(VisualizationValidationError):
				self.service.add_visualization(session, self._new_visualization(pieces=[polyline]));

	def test_add_visualization_with_a_valid_polyline_is_saved(self) -> None:
		"""Una multilínea con puntos finitos se acepta y se guarda."""
		session = self._session(UserRole.OPERATOR, 3);

		saved = self.service.add_visualization(session, self._new_visualization(pieces=[PolylinePieceBuilder.build()]));

		assert saved.pieces is not None;
		self.assertEqual(1, len(saved.pieces));
		self.assertIsInstance(saved.pieces[0], BIMModelVisualizationPolylinePiece);

	def test_add_visualization_non_finite_piece_is_not_saved(self) -> None:
		"""Si la validación falla no se guarda nada."""
		session = self._session(UserRole.OPERATOR, 3);
		with self.assertRaises(VisualizationValidationError):
			self.service.add_visualization(
				session, self._new_visualization(pieces=[MarkerPieceBuilder.build(x=float("nan"))])
			);
		self.assertEqual(4, len(self.service.get_visualizations(self._session(UserRole.ADMIN, 1), None, 0)));

	def test_add_visualization_bim_model_does_not_exist(self) -> None:
		"""Sobre un modelo BIM inexistente se lanza BIMModelNotFoundError."""
		with self.assertRaises(BIMModelNotFoundError):
			self.service.add_visualization(
				self._session(UserRole.OPERATOR, 3), self._new_visualization(bim_model_id=99)
			);

	def test_add_visualization_bim_model_inactive(self) -> None:
		"""Sobre un modelo BIM con borrado lógico tampoco se puede crear."""
		self.bim_model_repository.add(BIMModelBuilder.build(name="Inactivo", active=False));
		with self.assertRaises(BIMModelNotFoundError):
			self.service.add_visualization(
				self._session(UserRole.OPERATOR, 3), self._new_visualization(bim_model_id=3)
			);

	def test_add_visualization_permission_checked_before_validation(self) -> None:
		"""Un visor con datos inválidos recibe PermissionDenied, no un error de validación."""
		with self.assertRaises(PermissionDeniedError):
			self.service.add_visualization(self._session(UserRole.VIEWER, 3), self._new_visualization(name=""));

	def test_add_visualization_persistence_error(self) -> None:
		"""Un fallo del repositorio de visualizaciones se propaga."""
		self.repository.error_to_raise = PersistenceError("fallo");
		with self.assertRaises(PersistenceError):
			self.service.add_visualization(self._session(UserRole.OPERATOR, 3), self._new_visualization());

	def test_add_visualization_bim_model_repository_persistence_error(self) -> None:
		"""Un fallo del repositorio de modelos BIM al comprobar el modelo se propaga."""
		self.bim_model_repository.error_to_raise = PersistenceError("fallo");
		with self.assertRaises(PersistenceError):
			self.service.add_visualization(self._session(UserRole.OPERATOR, 3), self._new_visualization());

	# endregion add_visualization

	# region update_visualization

	def test_update_visualization_own_as_operator(self) -> None:
		"""Un operador modifica su visualización: cambian los campos y se anota la fecha de modificación."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		result = self.service.update_visualization(session, 10, self._changes(name="  Nuevo nombre "));
		self.assertEqual("Nuevo nombre", result.name);
		self.assertEqual("Descripción nueva", result.description);
		self.assertEqual("Observaciones nuevas", result.observations);
		self.assertTrue(result.is_public);
		self.assertIsNotNone(result.update_date);
		stored = self.repository.get_by_id(10, 0);
		self.assertEqual("Nuevo nombre", stored.name);
		self.assertTrue(stored.is_public);

	def test_update_visualization_does_not_change_owner(self) -> None:
		"""El administrador modifica una ajena y el propietario sigue siendo el original."""
		session = self._session(UserRole.ADMIN, 77);
		changes = self._changes();
		changes.user_id = 77;
		result = self.service.update_visualization(session, 10, changes);
		self.assertEqual(self._OWNER_ID, result.user_id);
		self.assertEqual(self._OWNER_ID, self.repository.get_by_id(10, 0).user_id);

	def test_update_visualization_pieces_none_keeps_stored_pieces(self) -> None:
		"""Con `pieces` a None las piezas guardadas no se tocan."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		result = self.service.update_visualization(session, 10, self._changes(pieces=None));
		self.assertIsNone(result.pieces);
		stored_pieces = self.repository.get_by_id(10, 1).pieces;
		self.assertIsNotNone(stored_pieces);
		if stored_pieces is not None:
			self.assertEqual(1, len(stored_pieces));

	def test_update_visualization_pieces_replace_stored_pieces(self) -> None:
		"""Con piezas, sustituyen a todas las guardadas."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		new_pieces: list[VisualizationPiece] = [MarkerPieceBuilder.build(x=7.0), MarkerPieceBuilder.build(x=8.0)];
		result = self.service.update_visualization(session, 10, self._changes(pieces=new_pieces));
		self.assertIsNotNone(result.pieces);
		stored_pieces = self.repository.get_by_id(10, 1).pieces;
		self.assertIsNotNone(stored_pieces);
		if stored_pieces is not None:
			self.assertEqual(2, len(stored_pieces));
			first = stored_pieces[0];
			self.assertIsInstance(first, BIMModelVisualizationMarkerPiece);
			if isinstance(first, BIMModelVisualizationMarkerPiece):
				self.assertEqual(7.0, first.position.x);

	def test_update_visualization_reassigns_layer_order_from_the_list_order(self) -> None:
		"""Al modificar, el orden de capa vuelve a ser la posición en la lista nueva."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		new_pieces: list[VisualizationPiece] = [
			MarkerPieceBuilder.build(x=7.0),
			MarkerPieceBuilder.build(x=8.0),
			MarkerPieceBuilder.build(x=9.0),
		];
		new_pieces[0].layer_order = 5;
		self.service.update_visualization(session, 10, self._changes(pieces=new_pieces));
		stored_pieces = self.repository.get_by_id(10, 1).pieces;
		self.assertIsNotNone(stored_pieces);
		if stored_pieces is not None:
			self.assertEqual([0, 1, 2], [piece.layer_order for piece in stored_pieces]);

	def test_update_visualization_empty_pieces_removes_all(self) -> None:
		"""Una lista vacía de piezas deja la visualización sin ninguna."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		self.service.update_visualization(session, 10, self._changes(pieces=[]));
		self.assertEqual([], self.repository.get_by_id(10, 1).pieces);

	def test_update_visualization_admin_on_other_user(self) -> None:
		"""El administrador tiene EDIT_ANY: modifica la de otro, incluso privada."""
		session = self._session(UserRole.ADMIN, 77);
		result = self.service.update_visualization(session, 12, self._changes(bim_model_id=2));
		self.assertEqual("Cambiada", result.name);

	def test_update_visualization_operator_on_public_of_other_is_denied(self) -> None:
		"""Un operador la ve (es pública) pero no tiene EDIT_ANY: PermissionDenied."""
		session = self._session(UserRole.OPERATOR, 55);
		with self.assertRaises(PermissionDeniedError):
			self.service.update_visualization(session, 11, self._changes());

	def test_update_visualization_operator_on_private_of_other_is_not_found(self) -> None:
		"""Una privada ajena no se revela: NotFound, no PermissionDenied."""
		session = self._session(UserRole.OPERATOR, 55);
		with self.assertRaises(VisualizationNotFoundError):
			self.service.update_visualization(session, 10, self._changes());

	def test_update_visualization_viewer_on_own_is_denied(self) -> None:
		"""El visor no tiene EDIT_OWN: ni siquiera puede modificar la suya."""
		session = self._session(UserRole.VIEWER, self._OWNER_ID);
		with self.assertRaises(PermissionDeniedError):
			self.service.update_visualization(session, 10, self._changes());

	def test_update_visualization_permission_checked_before_validation(self) -> None:
		"""Sin permiso no se revela nada de la validación de los datos."""
		session = self._session(UserRole.VIEWER, self._OWNER_ID);
		with self.assertRaises(PermissionDeniedError):
			self.service.update_visualization(session, 10, self._changes(name=""));

	def test_update_visualization_does_not_exist(self) -> None:
		"""Una visualización inexistente lanza VisualizationNotFoundError."""
		session = self._session(UserRole.ADMIN, 1);
		with self.assertRaises(VisualizationNotFoundError):
			self.service.update_visualization(session, 999, self._changes());

	def test_update_visualization_inactive_is_not_found(self) -> None:
		"""Una visualización con borrado lógico no se puede modificar."""
		session = self._session(UserRole.ADMIN, 1);
		with self.assertRaises(VisualizationNotFoundError):
			self.service.update_visualization(session, 14, self._changes());

	def test_update_visualization_empty_name(self) -> None:
		"""Un nombre vacío es un error de validación y no cambia lo guardado."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		with self.assertRaises(VisualizationValidationError):
			self.service.update_visualization(session, 10, self._changes(name="  "));
		self.assertEqual("A privada del dueño", self.repository.get_by_id(10, 0).name);

	def test_update_visualization_name_too_long(self) -> None:
		"""Un nombre de más de 200 caracteres es un error de validación."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		with self.assertRaises(VisualizationValidationError):
			self.service.update_visualization(session, 10, self._changes(name="a" * 201));

	def test_update_visualization_non_finite_coordinates(self) -> None:
		"""Una coordenada no finita en las piezas nuevas se rechaza."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		with self.assertRaises(VisualizationValidationError):
			self.service.update_visualization(
				session, 10, self._changes(pieces=[MarkerPieceBuilder.build(z=float("nan"))])
			);

	def test_update_visualization_cannot_change_bim_model(self) -> None:
		"""Cambiar el modelo BIM de una visualización existente es un error de validación."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		with self.assertRaises(VisualizationValidationError):
			self.service.update_visualization(session, 10, self._changes(bim_model_id=2));
		self.assertEqual(1, self.repository.get_by_id(10, 0).bim_model_id);

	def test_update_visualization_persistence_error(self) -> None:
		"""Un fallo del almacenamiento se propaga."""
		self.repository.error_to_raise = PersistenceError("fallo");
		with self.assertRaises(PersistenceError):
			self.service.update_visualization(self._session(UserRole.ADMIN, 1), 10, self._changes());

	# endregion update_visualization

	# region delete_visualization

	def test_delete_visualization_soft_deactivates(self) -> None:
		"""Sin `force` el borrado es lógico: deja de verse pero los datos se conservan."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		self.service.delete_visualization(session, 10, False);
		with self.assertRaises(VisualizationNotFoundError):
			self.service.get_visualization(session, 10, 0);
		kept = self.repository.get_by_id(10, 0, include_inactive=True);
		self.assertFalse(kept.active);

	def test_delete_visualization_force_removes_for_good(self) -> None:
		"""Con `force` desaparece del todo, también para quien mira las inactivas."""
		session = self._session(UserRole.OPERATOR, self._OWNER_ID);
		self.service.delete_visualization(session, 10, True);
		with self.assertRaises(VisualizationNotFoundError):
			self.repository.get_by_id(10, 0, include_inactive=True);

	def test_delete_visualization_force_on_inactive(self) -> None:
		"""Con `force` se puede borrar de verdad una que ya estaba desactivada."""
		session = self._session(UserRole.ADMIN, 1);
		self.service.delete_visualization(session, 14, True);
		with self.assertRaises(VisualizationNotFoundError):
			self.repository.get_by_id(14, 0, include_inactive=True);

	def test_delete_visualization_soft_on_inactive_is_not_found(self) -> None:
		"""Sin `force`, una ya desactivada se trata como inexistente."""
		with self.assertRaises(VisualizationNotFoundError):
			self.service.delete_visualization(self._session(UserRole.ADMIN, 1), 14, False);

	def test_delete_visualization_admin_on_other_user(self) -> None:
		"""El administrador tiene DELETE_ANY: borra la de otro."""
		self.service.delete_visualization(self._session(UserRole.ADMIN, 77), 12, False);
		self.assertFalse(self.repository.get_by_id(12, 0, include_inactive=True).active);

	def test_delete_visualization_operator_on_public_of_other_is_denied(self) -> None:
		"""Un operador no puede borrar la pública de otro: PermissionDenied, y sigue activa."""
		session = self._session(UserRole.OPERATOR, 55);
		with self.assertRaises(PermissionDeniedError):
			self.service.delete_visualization(session, 11, False);
		self.assertTrue(self.repository.get_by_id(11, 0).active);

	def test_delete_visualization_operator_on_private_of_other_is_not_found(self) -> None:
		"""Una privada ajena no se revela: NotFound."""
		session = self._session(UserRole.OPERATOR, 55);
		with self.assertRaises(VisualizationNotFoundError):
			self.service.delete_visualization(session, 10, False);

	def test_delete_visualization_viewer_on_own_is_denied(self) -> None:
		"""El visor no tiene DELETE_OWN."""
		session = self._session(UserRole.VIEWER, self._OWNER_ID);
		with self.assertRaises(PermissionDeniedError):
			self.service.delete_visualization(session, 10, False);

	def test_delete_visualization_does_not_exist(self) -> None:
		"""Una inexistente lanza VisualizationNotFoundError, con o sin `force`."""
		session = self._session(UserRole.ADMIN, 1);
		with self.assertRaises(VisualizationNotFoundError):
			self.service.delete_visualization(session, 999, False);
		with self.assertRaises(VisualizationNotFoundError):
			self.service.delete_visualization(session, 999, True);

	def test_delete_visualization_persistence_error(self) -> None:
		"""Un fallo del almacenamiento se propaga."""
		self.repository.error_to_raise = PersistenceError("fallo");
		with self.assertRaises(PersistenceError):
			self.service.delete_visualization(self._session(UserRole.ADMIN, 1), 10, False);

	# endregion delete_visualization

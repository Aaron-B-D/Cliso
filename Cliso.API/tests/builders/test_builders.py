import unittest;

from app.domain.models import ApplicationParameterType, BIMModelNamedPoint, UserRole;
from app.utils import PasswordUtils;
from tests.builders import (
	ApplicationParameterBuilder,
	BIMModelBuilder,
	MarkerPieceBuilder,
	PolylinePieceBuilder,
	SessionBuilder,
	UserBuilder,
	VisualizationBuilder,
);


class TestBuilders(unittest.TestCase):
	"""Pruebas de humo: las fábricas crean objetos de dominio válidos."""

	def test_user_roles(self) -> None:
		"""Cada fábrica de usuario pone su rol y no asigna id."""
		self.assertEqual(UserRole.ADMIN, UserBuilder.admin().role);
		self.assertEqual(UserRole.OPERATOR, UserBuilder.operator().role);
		self.assertEqual(UserRole.VIEWER, UserBuilder.viewer().role);
		self.assertIsNone(UserBuilder.build().id);

	def test_user_plain_password_is_hashed(self) -> None:
		"""Con plain_password, la contraseña guardada es un hash que la verifica."""
		user = UserBuilder.build(plain_password="Clave1234");
		self.assertNotEqual("Clave1234", user.password);
		self.assertTrue(PasswordUtils.verify("Clave1234", user.password));

	def test_session_for_role_and_user(self) -> None:
		"""SessionBuilder crea sesiones por rol y desde un usuario."""
		self.assertEqual(UserRole.VIEWER, SessionBuilder.for_role(UserRole.VIEWER).role);
		session = SessionBuilder.for_user(UserBuilder.admin(id=7), token="t", ip_address="10.0.0.1");
		self.assertEqual(7, session.user_id);
		self.assertEqual("t", session.token);
		self.assertEqual("10.0.0.1", session.ip_address);
		with self.assertRaises(ValueError):
			SessionBuilder.for_user(UserBuilder.admin());

	def test_bim_model_defaults(self) -> None:
		"""El modelo BIM por defecto está activo, sin id y con nombre de almacenamiento fijo."""
		model = BIMModelBuilder.build();
		self.assertIsNone(model.id);
		self.assertTrue(model.active);
		self.assertEqual(BIMModelBuilder.DEFAULT_STORED_FILE_NAME, model.stored_file_name);

	def test_visualization_and_pieces(self) -> None:
		"""La visualización lleva las piezas indicadas y por defecto ninguna cargada."""
		self.assertIsNone(VisualizationBuilder.build().pieces);
		visualization = VisualizationBuilder.build(pieces=[MarkerPieceBuilder.build(color="#00FF00")]);
		assert visualization.pieces is not None;
		self.assertEqual(1, len(visualization.pieces));

	def test_polyline_piece_has_at_least_two_points_by_default(self) -> None:
		"""La multilínea de ejemplo trae dos puntos y respeta los que se le pasan."""
		self.assertEqual(2, len(PolylinePieceBuilder.build().points));
		self.assertEqual(1, len(PolylinePieceBuilder.build(points=[BIMModelNamedPoint(x=1.0, y=1.0, z=1.0)]).points));

	def test_application_parameters(self) -> None:
		"""build_all crea un parámetro por tipo y build usa el valor por defecto como actual."""
		parameters = ApplicationParameterBuilder.build_all();
		self.assertEqual(len(ApplicationParameterType), len(parameters));
		self.assertEqual("es-ES", ApplicationParameterBuilder.build().value);

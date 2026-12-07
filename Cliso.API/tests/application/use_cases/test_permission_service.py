import unittest;

from app.application.exceptions import PermissionDeniedError;
from app.application.use_cases import PermissionService;
from app.domain.models import Permission, UserRole;
from tests.builders import SessionBuilder;


class TestPermissionService(unittest.TestCase):
	"""Pruebas de la matriz de permisos por rol y de sus consultas (`has`, `check` y `get_permissions`)."""

	# region PUBLIC METHODS

	def setUp(self) -> None:
		"""Crea el servicio de permisos, que no necesita dependencias."""
		self._service = PermissionService();

	def test_admin_has_every_permission(self) -> None:
		"""El administrador tiene todos los permisos que existen."""
		permissions = self._service.get_permissions(UserRole.ADMIN);

		self.assertEqual(set(Permission), set(permissions));
		self.assertEqual(len(Permission), len(permissions));

	def test_operator_permissions_are_exactly_the_expected_ones(self) -> None:
		"""El operador puede leer y editar modelos, y crear/editar/borrar sus propias visualizaciones, y nada más."""
		expected = {
			Permission.BIM_MODELS_READ,
			Permission.BIM_MODELS_EDIT,
			Permission.VISUALIZATIONS_CREATE,
			Permission.VISUALIZATIONS_EDIT_OWN,
			Permission.VISUALIZATIONS_DELETE_OWN,
		};

		permissions = self._service.get_permissions(UserRole.OPERATOR);

		self.assertEqual(expected, set(permissions));

	def test_viewer_can_only_read_bim_models(self) -> None:
		"""El visor solo puede consultar modelos BIM."""
		permissions = self._service.get_permissions(UserRole.VIEWER);

		self.assertEqual([Permission.BIM_MODELS_READ], permissions);

	def test_get_permissions_has_no_repeated_permissions(self) -> None:
		"""Ningún rol tiene un permiso repetido en su lista."""
		for role in UserRole:
			permissions = self._service.get_permissions(role);
			self.assertEqual(len(set(permissions)), len(permissions));

	def test_get_permissions_returns_a_copy(self) -> None:
		"""Modificar la lista devuelta no altera la matriz: la siguiente consulta sigue igual."""
		first_result = self._service.get_permissions(UserRole.VIEWER);
		first_result.append(Permission.USERS_MANAGE);

		second_result = self._service.get_permissions(UserRole.VIEWER);

		self.assertEqual([Permission.BIM_MODELS_READ], second_result);

	def test_has_is_consistent_with_get_permissions_for_every_role(self) -> None:
		"""Para cada rol y cada permiso, `has` es True exactamente cuando el permiso está en `get_permissions`."""
		for role in UserRole:
			session = SessionBuilder.for_role(role);
			role_permissions = self._service.get_permissions(role);
			for permission in Permission:
				self.assertEqual(permission in role_permissions, self._service.has(session, permission));

	def test_has_returns_true_when_role_has_permission(self) -> None:
		"""Un operador tiene el permiso de editar modelos BIM."""
		session = SessionBuilder.for_role(UserRole.OPERATOR);

		self.assertTrue(self._service.has(session, Permission.BIM_MODELS_EDIT));

	def test_has_returns_false_when_role_lacks_permission(self) -> None:
		"""Un operador no puede gestionar usuarios ni borrar modelos BIM."""
		session = SessionBuilder.for_role(UserRole.OPERATOR);

		self.assertFalse(self._service.has(session, Permission.USERS_MANAGE));
		self.assertFalse(self._service.has(session, Permission.BIM_MODELS_DELETE));

	def test_only_admin_manages_users_and_edits_application_parameters(self) -> None:
		"""Gestionar usuarios y editar los parámetros de la aplicación son cosa solo del administrador."""
		admin_session = SessionBuilder.for_role(UserRole.ADMIN);
		operator_session = SessionBuilder.for_role(UserRole.OPERATOR);
		viewer_session = SessionBuilder.for_role(UserRole.VIEWER);

		for permission in [Permission.USERS_MANAGE, Permission.APPLICATION_PARAMETERS_EDIT]:
			self.assertTrue(self._service.has(admin_session, permission));
			self.assertFalse(self._service.has(operator_session, permission));
			self.assertFalse(self._service.has(viewer_session, permission));

	def test_only_admin_acts_on_visualizations_of_others(self) -> None:
		"""Ver, editar o borrar las visualizaciones ajenas (`..._ANY`) es solo del administrador."""
		any_permissions = [
			Permission.VISUALIZATIONS_VIEW_ANY,
			Permission.VISUALIZATIONS_EDIT_ANY,
			Permission.VISUALIZATIONS_DELETE_ANY,
		];

		for permission in any_permissions:
			self.assertTrue(self._service.has(SessionBuilder.for_role(UserRole.ADMIN), permission));
			self.assertFalse(self._service.has(SessionBuilder.for_role(UserRole.OPERATOR), permission));
			self.assertFalse(self._service.has(SessionBuilder.for_role(UserRole.VIEWER), permission));

	def test_check_does_nothing_when_role_has_permission(self) -> None:
		"""`check` no lanza nada si el rol tiene el permiso."""
		session = SessionBuilder.for_role(UserRole.ADMIN);

		self._service.check(session, Permission.USERS_MANAGE);

	def test_check_raises_permission_denied_when_role_lacks_permission(self) -> None:
		"""`check` lanza `PermissionDeniedError` si el rol no tiene el permiso."""
		session = SessionBuilder.for_role(UserRole.VIEWER);

		with self.assertRaises(PermissionDeniedError):
			self._service.check(session, Permission.BIM_MODELS_EDIT);

	def test_check_depends_on_the_role_of_the_session_only(self) -> None:
		"""Dos sesiones con distinto rol obtienen resultados distintos para el mismo permiso."""
		admin_session = SessionBuilder.for_role(UserRole.ADMIN);
		viewer_session = SessionBuilder.for_role(UserRole.VIEWER, user_id=2);

		self._service.check(admin_session, Permission.BIM_MODELS_DELETE);
		with self.assertRaises(PermissionDeniedError):
			self._service.check(viewer_session, Permission.BIM_MODELS_DELETE);

	# endregion PUBLIC METHODS

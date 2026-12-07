import io;
import sys;
import tempfile;
import unittest;
from pathlib import Path;

from app.application.exceptions import (
	ApplicationParameterNotFoundError,
	ApplicationParameterValidationError,
	PermissionDeniedError,
	PersistenceError,
);
from app.application.use_cases import ApplicationParameterService, PermissionService;
from app.domain.models import ApplicationParameter, ApplicationParameterType, UserRole;
from app.logger import Logger, LogLevel;
from tests.builders import ApplicationParameterBuilder, SessionBuilder;
from tests.fakes import FakeApplicationParameterRepository;


class TestApplicationParameterService(unittest.TestCase):
	"""Pruebas de las reglas de negocio del servicio de parámetros de la aplicación, con un repositorio en memoria.

	Nota: el servicio no ofrece la operación de restablecer un parámetro a su valor por defecto, así que no se prueba.
	"""

	# region PUBLIC METHODS

	def setUp(self) -> None:
		"""Prepara el log en una carpeta temporal, el repositorio en memoria y el servicio, con el permiso real."""
		self._log_directory = tempfile.TemporaryDirectory();
		self._original_stderr = sys.stderr;
		sys.stderr = io.StringIO();
		Logger.setup(Path(self._log_directory.name) / "test.log", LogLevel.DEBUG);
		self.addCleanup(Logger.close);

		self._repository = FakeApplicationParameterRepository();
		self._service = ApplicationParameterService(self._repository, PermissionService());
		self._admin = SessionBuilder.for_role(UserRole.ADMIN);

	def tearDown(self) -> None:
		"""Cierra el log, restaura la consola y borra la carpeta temporal."""
		Logger.close();
		sys.stderr = self._original_stderr;
		self._log_directory.cleanup();

	# region Lectura

	def test_get_parameters_returns_the_five_parameters(self) -> None:
		"""Devuelve los cinco parámetros guardados."""
		parameters = self._service.get_parameters();

		types = sorted([parameter.type.value for parameter in parameters]);
		self.assertEqual(sorted([parameter_type.value for parameter_type in ApplicationParameterType]), types);

	def test_get_parameters_returns_empty_list_when_there_are_none(self) -> None:
		"""Si no hay parámetros guardados, devuelve una lista vacía."""
		service = ApplicationParameterService(FakeApplicationParameterRepository([]), PermissionService());

		self.assertEqual([], service.get_parameters());

	def test_get_parameters_does_not_require_a_session(self) -> None:
		"""Consultar no exige sesión ni permiso: el servicio no recibe ninguna."""
		parameters = self._service.get_parameters();

		self.assertEqual(5, len(parameters));

	def test_get_parameter_max_file_size_has_the_default_value_of_10_gb(self) -> None:
		"""El tamaño máximo del fichero de un modelo BIM vale por defecto 10240 megabytes (10 GB), tanto por defecto como actual."""
		parameter = self._service.get_parameter(ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES);

		self.assertEqual("10240", parameter.default_value);
		self.assertEqual("10240", parameter.value);

	def test_get_parameter_returns_the_one_requested(self) -> None:
		"""Devuelve el parámetro del tipo pedido, con su valor por defecto y su valor actual."""
		parameter = self._service.get_parameter(ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS);

		self.assertEqual(ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS, parameter.type);
		self.assertEqual("1800000", parameter.default_value);
		self.assertEqual("1800000", parameter.value);

	def test_get_parameter_raises_when_not_found(self) -> None:
		"""Si el parámetro no existe, lanza ApplicationParameterNotFoundError."""
		service = ApplicationParameterService(FakeApplicationParameterRepository([]), PermissionService());

		with self.assertRaises(ApplicationParameterNotFoundError):
			service.get_parameter(ApplicationParameterType.LANGUAGE);

	def test_get_parameters_raises_persistence_error(self) -> None:
		"""Si falla el almacenamiento al leer todos, el error se propaga."""
		self._repository.error_to_raise = PersistenceError("fallo simulado");

		with self.assertRaises(PersistenceError):
			self._service.get_parameters();

	def test_get_parameter_raises_persistence_error(self) -> None:
		"""Si falla el almacenamiento al leer uno, el error se propaga."""
		self._repository.error_to_raise = PersistenceError("fallo simulado");

		with self.assertRaises(PersistenceError):
			self._service.get_parameter(ApplicationParameterType.LANGUAGE);

	# endregion Lectura

	# region Modificación correcta

	def test_update_language_changes_the_value(self) -> None:
		"""Un idioma válido se guarda y se devuelve el parámetro con el valor nuevo."""
		updated = self._service.update_parameter(self._admin, ApplicationParameterType.LANGUAGE, "en-US");

		self.assertEqual("en-US", updated.value);
		self.assertEqual("en-US", self._service.get_parameter(ApplicationParameterType.LANGUAGE).value);

	def test_update_keeps_the_default_value(self) -> None:
		"""Modificar el valor actual no cambia el valor por defecto."""
		updated = self._service.update_parameter(self._admin, ApplicationParameterType.LANGUAGE, "en-US");

		self.assertEqual("es-ES", updated.default_value);
		self.assertEqual("es-ES", self._service.get_parameter(ApplicationParameterType.LANGUAGE).default_value);

	def test_update_does_not_change_other_parameters(self) -> None:
		"""Modificar un parámetro no toca los demás."""
		self._service.update_parameter(self._admin, ApplicationParameterType.LANGUAGE, "en-US");

		other = self._service.get_parameter(ApplicationParameterType.BIM_MODELS_DIRECTORY);
		self.assertEqual("data/models", other.value);

	def test_update_directory_accepts_inner_spaces(self) -> None:
		"""La carpeta de los modelos acepta espacios en medio de la ruta."""
		updated = self._service.update_parameter(
			self._admin, ApplicationParameterType.BIM_MODELS_DIRECTORY, "mis modelos/ifc"
		);

		self.assertEqual("mis modelos/ifc", updated.value);

	def test_update_refresh_interval_accepts_minimum_and_maximum(self) -> None:
		"""El intervalo de refresco acepta exactamente 5 segundos y exactamente 1 día."""
		minimum = self._service.update_parameter(
			self._admin, ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, "5000"
		);
		maximum = self._service.update_parameter(
			self._admin, ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, "86400000"
		);

		self.assertEqual("5000", minimum.value);
		self.assertEqual("86400000", maximum.value);

	def test_update_session_timeout_accepts_one_and_the_maximum(self) -> None:
		"""El tiempo de caducidad de la sesión acepta 1 milisegundo y exactamente 1 año."""
		minimum = self._service.update_parameter(
			self._admin, ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS, "1"
		);
		maximum = self._service.update_parameter(
			self._admin,
			ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS,
			str(ApplicationParameterService.MAX_SESSION_TIMEOUT_MILLISECONDS),
		);

		self.assertEqual("1", minimum.value);
		self.assertEqual("31536000000", maximum.value);

	def test_update_max_file_size_accepts_minimum_and_maximum(self) -> None:
		"""El tamaño máximo del fichero acepta exactamente 1 megabyte y exactamente 100 GB (102400 megabytes)."""
		minimum = self._service.update_parameter(
			self._admin, ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "1"
		);
		maximum = self._service.update_parameter(
			self._admin, ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "102400"
		);

		self.assertEqual("1", minimum.value);
		self.assertEqual("102400", maximum.value);

	def test_update_accepts_value_of_maximum_length(self) -> None:
		"""Un valor de exactamente 500 caracteres no se rechaza por longitud."""
		value = "a" * 500;

		updated = self._service.update_parameter(self._admin, ApplicationParameterType.BIM_MODELS_DIRECTORY, value);

		self.assertEqual(value, updated.value);

	# endregion Modificación correcta

	# region Validación

	def test_update_rejects_value_longer_than_maximum(self) -> None:
		"""Un valor de más de 500 caracteres se rechaza y no se guarda."""
		value = "a" * 501;

		with self.assertRaises(ApplicationParameterValidationError):
			self._service.update_parameter(self._admin, ApplicationParameterType.BIM_MODELS_DIRECTORY, value);

		self._assert_unchanged(ApplicationParameterType.BIM_MODELS_DIRECTORY, "data/models");

	def test_update_numeric_parameters_reject_huge_numbers_with_validation_error(self) -> None:
		"""Un número de miles de dígitos da error de validación (400), no un ValueError (500), en cada parámetro numérico."""
		huge_value = "9" * 5000;
		numeric_types = [
			ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL,
			ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS,
			ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES,
		];

		for parameter_type in numeric_types:
			with self.assertRaises(ApplicationParameterValidationError):
				self._service.update_parameter(self._admin, parameter_type, huge_value);

	def test_update_numeric_parameters_reject_long_numbers_within_value_length(self) -> None:
		"""Un número de 400 dígitos (dentro del largo máximo del valor) también da error de validación."""
		with self.assertRaises(ApplicationParameterValidationError):
			self._service.update_parameter(
				self._admin, ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS, "9" * 400
			);

	def test_update_language_rejects_invalid_codes(self) -> None:
		"""El idioma rechaza lo que no sea un código como es-ES, y no se guarda."""
		invalid_values = ["", "es", "ES-es", "es_ES", "spa-ESP", " es-ES", "es-ES ", "es-ES\n"];

		for value in invalid_values:
			with self.assertRaises(ApplicationParameterValidationError):
				self._service.update_parameter(self._admin, ApplicationParameterType.LANGUAGE, value);

		self._assert_unchanged(ApplicationParameterType.LANGUAGE, "es-ES");

	def test_update_directory_rejects_empty_value(self) -> None:
		"""La carpeta de los modelos no puede estar vacía."""
		with self.assertRaises(ApplicationParameterValidationError):
			self._service.update_parameter(self._admin, ApplicationParameterType.BIM_MODELS_DIRECTORY, "");

		self._assert_unchanged(ApplicationParameterType.BIM_MODELS_DIRECTORY, "data/models");

	def test_update_directory_rejects_blank_value(self) -> None:
		"""La carpeta de los modelos no puede tener solo espacios."""
		with self.assertRaises(ApplicationParameterValidationError):
			self._service.update_parameter(self._admin, ApplicationParameterType.BIM_MODELS_DIRECTORY, "   ");

		self._assert_unchanged(ApplicationParameterType.BIM_MODELS_DIRECTORY, "data/models");

	def test_update_directory_rejects_surrounding_spaces(self) -> None:
		"""La carpeta de los modelos no puede empezar ni acabar con espacios."""
		for value in [" data/models", "data/models ", "\tdata/models"]:
			with self.assertRaises(ApplicationParameterValidationError):
				self._service.update_parameter(self._admin, ApplicationParameterType.BIM_MODELS_DIRECTORY, value);

		self._assert_unchanged(ApplicationParameterType.BIM_MODELS_DIRECTORY, "data/models");

	def test_update_directory_error_message_does_not_repeat_the_value(self) -> None:
		"""El mensaje de error de la carpeta no incluye el valor, para no revelar la estructura del servidor."""
		with self.assertRaises(ApplicationParameterValidationError) as context:
			self._service.update_parameter(self._admin, ApplicationParameterType.BIM_MODELS_DIRECTORY, " /secreto ");

		self.assertNotIn("secreto", str(context.exception));

	def test_update_refresh_interval_rejects_non_positive_integers(self) -> None:
		"""El intervalo de refresco rechaza lo que no sea un entero positivo escrito solo con dígitos."""
		invalid_values = ["", " ", "abc", "0", "-5000", "+5000", "5000.5", "5 000", " 5000", "5000 ", "٥٠٠٠"];

		for value in invalid_values:
			with self.assertRaises(ApplicationParameterValidationError):
				self._service.update_parameter(
					self._admin, ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, value
				);

		self._assert_unchanged(ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, "30000");

	def test_update_refresh_interval_rejects_below_minimum(self) -> None:
		"""El intervalo de refresco no puede ser menor de 5000 milisegundos."""
		with self.assertRaises(ApplicationParameterValidationError):
			self._service.update_parameter(self._admin, ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, "4999");

		self._assert_unchanged(ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, "30000");

	def test_update_refresh_interval_rejects_above_maximum(self) -> None:
		"""El intervalo de refresco no puede superar 1 día."""
		with self.assertRaises(ApplicationParameterValidationError):
			self._service.update_parameter(
				self._admin, ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, "86400001"
			);

		self._assert_unchanged(ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, "30000");

	def test_update_session_timeout_rejects_non_positive_integers(self) -> None:
		"""El tiempo de caducidad de la sesión rechaza lo que no sea un entero positivo."""
		for value in ["", "abc", "0", "-1", "1.5", " 100", "1e3"]:
			with self.assertRaises(ApplicationParameterValidationError):
				self._service.update_parameter(
					self._admin, ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS, value
				);

		self._assert_unchanged(ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS, "1800000");

	def test_update_session_timeout_rejects_above_one_year(self) -> None:
		"""El tiempo de caducidad de la sesión no puede superar 1 año."""
		value = str(ApplicationParameterService.MAX_SESSION_TIMEOUT_MILLISECONDS + 1);

		with self.assertRaises(ApplicationParameterValidationError):
			self._service.update_parameter(self._admin, ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS, value);

		self._assert_unchanged(ApplicationParameterType.SESSION_TIMEOUT_MILLISECONDS, "1800000");

	def test_update_max_file_size_rejects_invalid_values(self) -> None:
		"""El tamaño máximo del fichero rechaza 0, los negativos, los decimales, los textos y el vacío, y no se guarda."""
		for value in ["0", "-1", "-10240", "1.5", "10240.0", "abc", "10 GB", "", " ", " 100", "100 ", "1e3", "+5"]:
			with self.assertRaises(ApplicationParameterValidationError):
				self._service.update_parameter(
					self._admin, ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, value
				);

		self._assert_unchanged(ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "10240");

	def test_update_max_file_size_rejects_above_maximum(self) -> None:
		"""El tamaño máximo del fichero no puede superar 100 GB (102400 megabytes)."""
		with self.assertRaises(ApplicationParameterValidationError):
			self._service.update_parameter(
				self._admin, ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "102401"
			);

		self._assert_unchanged(ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "10240");

	# endregion Validación

	# region Permisos

	def test_update_is_denied_for_operator_and_viewer(self) -> None:
		"""Solo el administrador puede modificar: operador y visor reciben PermissionDeniedError y nada cambia."""
		for role in [UserRole.OPERATOR, UserRole.VIEWER]:
			session = SessionBuilder.for_role(role);

			with self.assertRaises(PermissionDeniedError):
				self._service.update_parameter(session, ApplicationParameterType.LANGUAGE, "en-US");

		self._assert_unchanged(ApplicationParameterType.LANGUAGE, "es-ES");

	def test_update_checks_permission_before_anything_else(self) -> None:
		"""Sin permiso se lanza PermissionDeniedError aunque el parámetro no exista o el valor sea inválido."""
		viewer = SessionBuilder.for_role(UserRole.VIEWER);
		empty_service = ApplicationParameterService(FakeApplicationParameterRepository([]), PermissionService());

		with self.assertRaises(PermissionDeniedError):
			empty_service.update_parameter(viewer, ApplicationParameterType.LANGUAGE, "valor-invalido");

		with self.assertRaises(PermissionDeniedError):
			self._service.update_parameter(viewer, ApplicationParameterType.LANGUAGE, "valor-invalido");

	# endregion Permisos

	# region No encontrado y persistencia

	def test_update_raises_when_parameter_not_found(self) -> None:
		"""Modificar un parámetro que no existe lanza ApplicationParameterNotFoundError."""
		only_language = FakeApplicationParameterRepository(
			[ApplicationParameterBuilder.build(ApplicationParameterType.LANGUAGE, "es-ES")]
		);
		service = ApplicationParameterService(only_language, PermissionService());

		with self.assertRaises(ApplicationParameterNotFoundError):
			service.update_parameter(self._admin, ApplicationParameterType.BIM_MODELS_DIRECTORY, "otra/carpeta");

	def test_update_not_found_takes_precedence_over_invalid_value(self) -> None:
		"""Si el parámetro no existe se avisa de eso antes de validar el valor."""
		service = ApplicationParameterService(FakeApplicationParameterRepository([]), PermissionService());

		with self.assertRaises(ApplicationParameterNotFoundError):
			service.update_parameter(self._admin, ApplicationParameterType.LANGUAGE, "valor-invalido");

	def test_update_raises_persistence_error(self) -> None:
		"""Si falla el almacenamiento al modificar, el error se propaga."""
		self._repository.error_to_raise = PersistenceError("fallo simulado");

		with self.assertRaises(PersistenceError):
			self._service.update_parameter(self._admin, ApplicationParameterType.LANGUAGE, "en-US");

	def test_update_returns_parameter_with_all_fields(self) -> None:
		"""El parámetro devuelto lleva el tipo, el valor por defecto y el valor nuevo."""
		updated = self._service.update_parameter(
			self._admin, ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, "60000"
		);

		expected = ApplicationParameter(
			type=ApplicationParameterType.BIM_MODELS_REFRESH_INTERVAL, default_value="30000", value="60000"
		);
		self.assertEqual(expected, updated);

	# endregion No encontrado y persistencia

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _assert_unchanged(self, parameter_type: ApplicationParameterType, expected_value: str) -> None:
		"""Comprueba que el valor guardado de un parámetro sigue siendo el esperado (no se guardó nada).

		Args:
			parameter_type: Tipo del parámetro.
			expected_value: Valor que debe seguir guardado.
		"""
		self.assertEqual(expected_value, self._repository.get_by_type(parameter_type).value);

	# endregion PRIVATE METHODS

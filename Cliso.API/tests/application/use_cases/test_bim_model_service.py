import io;
import sys;
import tempfile;
import unittest;
from pathlib import Path;

from app.application.exceptions import (
	ApplicationParameterError,
	BIMModelContentNotFoundError,
	BIMModelContentTooLargeError,
	BIMModelNotFoundError,
	BIMModelValidationError,
	FileStorageError,
	PermissionDeniedError,
	PersistenceError,
);
from app.application.use_cases import ApplicationParameterService, BIMModelService, PermissionService;
from app.domain.models import ApplicationParameterType, BIMModel, UserRole;
from app.domain.wrappers import BIMModelWrapper;
from app.logger import Logger, LogLevel;
from tests.builders import BIMModelBuilder, SessionBuilder;
from tests.fakes import (
	FakeApplicationParameterRepository,
	FakeAsyncByteStream,
	FakeBIMModelFileStorage,
	FakeBIMModelRepository,
);


class TestBIMModelService(unittest.IsolatedAsyncioTestCase):
	"""Pruebas de las reglas de negocio del servicio de modelos BIM, con dobles en memoria y el servicio de permisos real."""

	# region SETUP

	def setUp(self) -> None:
		"""Prepara el logger en una carpeta temporal, los dobles, el servicio y una sesión por cada rol."""
		self.log_directory = tempfile.TemporaryDirectory();
		self._original_stderr = sys.stderr;
		sys.stderr = io.StringIO();
		Logger.setup(Path(self.log_directory.name) / "test.log", LogLevel.DEBUG);
		self.addCleanup(Logger.close);
		self.repository = FakeBIMModelRepository();
		self.storage = FakeBIMModelFileStorage();
		permission_service = PermissionService();
		self.parameter_repository = FakeApplicationParameterRepository();
		self.parameter_service = ApplicationParameterService(self.parameter_repository, permission_service);
		self.service = BIMModelService(self.repository, self.storage, permission_service, self.parameter_service);
		self.admin = SessionBuilder.for_role(UserRole.ADMIN);
		self.operator = SessionBuilder.for_role(UserRole.OPERATOR);
		self.viewer = SessionBuilder.for_role(UserRole.VIEWER);

	def tearDown(self) -> None:
		"""Cierra el logger, restaura la consola y borra la carpeta temporal."""
		Logger.close();
		sys.stderr = self._original_stderr;
		self.log_directory.cleanup();

	# endregion SETUP

	# region ALTA

	def test_add_assigns_id_and_has_no_file(self) -> None:
		"""Un modelo nuevo recibe id, queda activo y sin fichero (tamaño 0)."""
		saved = self.service.add_bim_model(self.operator, BIMModelBuilder.build(name="Edificio", file_name=""));
		self.assertIsNotNone(saved.id);
		self.assertEqual("Edificio", saved.name);
		self.assertEqual("", saved.file_name);
		self.assertEqual(0, saved.file_size);
		self.assertTrue(saved.active);
		self.assertEqual(1, len(self.repository.get_all()));

	def test_add_trims_name(self) -> None:
		"""El nombre se guarda sin espacios al principio ni al final."""
		saved = self.service.add_bim_model(self.admin, BIMModelBuilder.build(name="  Puente  ", file_name=""));
		self.assertEqual("Puente", saved.name);
		self.assertEqual("Puente", self.repository.get_by_id(self._require_id(saved)).name);

	def test_add_accepts_name_of_maximum_length(self) -> None:
		"""Un nombre de 200 caracteres (el límite) es válido."""
		saved = self.service.add_bim_model(self.admin, BIMModelBuilder.build(name="a" * 200, file_name=""));
		self.assertEqual(200, len(saved.name));

	def test_add_rejects_name_too_long(self) -> None:
		"""Un nombre de 201 caracteres se rechaza y no se guarda nada."""
		with self.assertRaises(BIMModelValidationError):
			self.service.add_bim_model(self.admin, BIMModelBuilder.build(name="a" * 201, file_name=""));
		self.assertEqual([], self.repository.get_all());

	def test_add_rejects_empty_name(self) -> None:
		"""Un nombre vacío se rechaza."""
		with self.assertRaises(BIMModelValidationError):
			self.service.add_bim_model(self.admin, BIMModelBuilder.build(name="", file_name=""));
		self.assertEqual([], self.repository.get_all());

	def test_add_rejects_blank_name(self) -> None:
		"""Un nombre de solo espacios se rechaza (tras quitar los espacios queda vacío)."""
		with self.assertRaises(BIMModelValidationError):
			self.service.add_bim_model(self.admin, BIMModelBuilder.build(name="   ", file_name=""));
		self.assertEqual([], self.repository.get_all());

	def test_add_name_length_is_checked_after_trimming(self) -> None:
		"""Los espacios sobrantes no cuentan para el límite de longitud."""
		saved = self.service.add_bim_model(self.admin, BIMModelBuilder.build(name=" " + "a" * 200 + " ", file_name=""));
		self.assertEqual(200, len(saved.name));

	def test_add_persistence_error_is_propagated(self) -> None:
		"""Si falla la persistencia, el error llega al llamador."""
		self.repository.error_to_raise = PersistenceError("Fallo simulado");
		with self.assertRaises(PersistenceError):
			self.service.add_bim_model(self.admin, BIMModelBuilder.build(name="Edificio", file_name=""));

	# endregion ALTA

	# region CONSULTA

	def test_get_bim_models_empty(self) -> None:
		"""Sin modelos, la lista queda vacía."""
		self.assertEqual([], self.service.get_bim_models(self.viewer));

	async def test_get_bim_models_returns_only_active_sorted_by_name_with_size(self) -> None:
		"""Devuelve solo los activos, ordenados por nombre, con el tamaño de su fichero."""
		beta = await self._store_model("Beta", "beta.ifc", "beta-stored.ifc", [b"12345"]);
		await self._store_model("Alfa", "", "alfa-stored.ifc", []);
		deleted = await self._store_model("Gamma", "gamma.ifc", "gamma-stored.ifc", [b"1"]);
		self.service.delete_bim_model(self.admin, self._require_id(deleted), False);
		models = self.service.get_bim_models(self.viewer);
		self.assertEqual(["Alfa", "Beta"], [model.name for model in models]);
		self.assertEqual(0, models[0].file_size);
		self.assertEqual(5, models[1].file_size);
		self.assertEqual(beta.id, models[1].id);

	async def test_get_bim_model_returns_model_with_size(self) -> None:
		"""Un modelo existente se devuelve con el tamaño de su fichero."""
		stored = await self._store_model("Edificio", "edificio.ifc", "e.ifc", [b"abc", b"de"]);
		found = self.service.get_bim_model(self.viewer, self._require_id(stored));
		self.assertEqual("Edificio", found.name);
		self.assertEqual("edificio.ifc", found.file_name);
		self.assertEqual(5, found.file_size);

	def test_get_bim_model_not_found(self) -> None:
		"""Un identificador inexistente lanza BIMModelNotFoundError."""
		with self.assertRaises(BIMModelNotFoundError):
			self.service.get_bim_model(self.viewer, 999);

	async def test_get_bim_model_inactive_is_not_found(self) -> None:
		"""Un modelo borrado lógicamente ya no se encuentra."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		self.service.delete_bim_model(self.admin, self._require_id(stored), False);
		with self.assertRaises(BIMModelNotFoundError):
			self.service.get_bim_model(self.viewer, self._require_id(stored));

	async def test_get_bim_model_storage_error_is_propagated(self) -> None:
		"""Si no se puede consultar el tamaño del fichero, el error de almacenamiento llega al llamador."""
		stored = await self._store_model("Edificio", "edificio.ifc", "e.ifc", [b"abc"]);
		self.storage.error_to_raise = FileStorageError("Fallo simulado");
		with self.assertRaises(FileStorageError):
			self.service.get_bim_model(self.viewer, self._require_id(stored));

	def test_get_bim_models_persistence_error_is_propagated(self) -> None:
		"""Si falla la persistencia al listar, el error llega al llamador."""
		self.repository.error_to_raise = PersistenceError("Fallo simulado");
		with self.assertRaises(PersistenceError):
			self.service.get_bim_models(self.viewer);

	# endregion CONSULTA

	# region MODIFICACIÓN

	async def test_update_changes_basic_data_but_not_file(self) -> None:
		"""Se cambian nombre, descripción y observaciones; el fichero y su nombre no se tocan."""
		stored = await self._store_model("Viejo", "viejo.ifc", "v.ifc", [b"abc"]);
		changes = BIMModelBuilder.build(
			name="Nuevo", description="Desc nueva", observations="Obs nuevas", file_name="otro.ifc",
			stored_file_name="otro-stored.ifc",
		);
		updated = self.service.update_bim_model(self.operator, self._require_id(stored), changes);
		self.assertEqual("Nuevo", updated.name);
		self.assertEqual("Desc nueva", updated.description);
		self.assertEqual("Obs nuevas", updated.observations);
		self.assertEqual("viejo.ifc", updated.file_name);
		self.assertEqual("v.ifc", updated.stored_file_name);
		self.assertEqual(3, updated.file_size);
		persisted = self.repository.get_by_id(self._require_id(stored));
		self.assertEqual("Nuevo", persisted.name);
		self.assertEqual("viejo.ifc", persisted.file_name);

	async def test_update_sets_update_date(self) -> None:
		"""Al modificar, queda anotada la fecha de modificación."""
		stored = await self._store_model("Viejo", "", "v.ifc", []);
		self.assertIsNone(stored.update_date);
		updated = self.service.update_bim_model(self.operator, self._require_id(stored), BIMModelBuilder.build(name="Nuevo"));
		self.assertIsNotNone(updated.update_date);

	async def test_update_trims_name(self) -> None:
		"""El nombre nuevo se guarda sin espacios sobrantes."""
		stored = await self._store_model("Viejo", "", "v.ifc", []);
		updated = self.service.update_bim_model(self.admin, self._require_id(stored), BIMModelBuilder.build(name="  Nuevo "));
		self.assertEqual("Nuevo", updated.name);

	async def test_update_rejects_invalid_name_and_keeps_data(self) -> None:
		"""Un nombre vacío o demasiado largo se rechaza y el modelo conserva sus datos."""
		stored = await self._store_model("Viejo", "", "v.ifc", []);
		model_id = self._require_id(stored);
		with self.assertRaises(BIMModelValidationError):
			self.service.update_bim_model(self.admin, model_id, BIMModelBuilder.build(name=" "));
		with self.assertRaises(BIMModelValidationError):
			self.service.update_bim_model(self.admin, model_id, BIMModelBuilder.build(name="a" * 201));
		self.assertEqual("Viejo", self.repository.get_by_id(model_id).name);

	def test_update_not_found(self) -> None:
		"""Modificar un modelo inexistente lanza BIMModelNotFoundError."""
		with self.assertRaises(BIMModelNotFoundError):
			self.service.update_bim_model(self.admin, 999, BIMModelBuilder.build(name="Nuevo"));

	async def test_update_inactive_is_not_found(self) -> None:
		"""Un modelo borrado lógicamente no se puede modificar."""
		stored = await self._store_model("Viejo", "", "v.ifc", []);
		self.service.delete_bim_model(self.admin, self._require_id(stored), False);
		with self.assertRaises(BIMModelNotFoundError):
			self.service.update_bim_model(self.admin, self._require_id(stored), BIMModelBuilder.build(name="Nuevo"));

	async def test_update_persistence_error_is_propagated(self) -> None:
		"""Si falla la persistencia al modificar, el error llega al llamador."""
		stored = await self._store_model("Viejo", "", "v.ifc", []);
		self.repository.error_to_raise = PersistenceError("Fallo simulado");
		with self.assertRaises(PersistenceError):
			self.service.update_bim_model(self.admin, self._require_id(stored), BIMModelBuilder.build(name="Nuevo"));

	# endregion MODIFICACIÓN

	# region SUBIDA DE CONTENIDO

	async def test_set_content_saves_file_and_updates_model(self) -> None:
		"""Al subir el fichero se guarda por trozos y el modelo anota su nombre y su tamaño."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		updated = await self.service.set_content(
			self.operator, self._require_id(stored), "edificio.ifc", FakeAsyncByteStream([b"ab", b"cde"])
		);
		self.assertEqual("edificio.ifc", updated.file_name);
		self.assertEqual(5, updated.file_size);
		self.assertEqual(b"abcde", self.storage.get_content("e.ifc"));
		self.assertEqual("edificio.ifc", self.repository.get_by_id(self._require_id(stored)).file_name);

	async def test_set_content_replaces_previous_file(self) -> None:
		"""Subir otro fichero sustituye al anterior, con el mismo nombre de almacenamiento."""
		stored = await self._store_model("Edificio", "viejo.ifc", "e.ifc", [b"viejo-contenido"]);
		updated = await self.service.set_content(
			self.admin, self._require_id(stored), "nuevo.ifc", FakeAsyncByteStream([b"nuevo"])
		);
		self.assertEqual("nuevo.ifc", updated.file_name);
		self.assertEqual(5, updated.file_size);
		self.assertEqual(b"nuevo", self.storage.get_content("e.ifc"));
		self.assertEqual(["e.ifc"], self.storage.get_file_names());

	async def test_set_content_trims_file_name(self) -> None:
		"""El nombre del fichero se guarda sin espacios sobrantes."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		updated = await self.service.set_content(
			self.admin, self._require_id(stored), "  edificio.ifc ", FakeAsyncByteStream([b"a"])
		);
		self.assertEqual("edificio.ifc", updated.file_name);

	async def test_set_content_accepts_extension_in_uppercase(self) -> None:
		"""La extensión se comprueba sin distinguir mayúsculas de minúsculas."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		updated = await self.service.set_content(
			self.admin, self._require_id(stored), "EDIFICIO.IFC", FakeAsyncByteStream([b"a"])
		);
		self.assertEqual("EDIFICIO.IFC", updated.file_name);

	async def test_set_content_accepts_file_name_of_maximum_length(self) -> None:
		"""Un nombre de fichero de 255 caracteres (el límite) es válido."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		file_name = "a" * 251 + ".ifc";
		updated = await self.service.set_content(
			self.admin, self._require_id(stored), file_name, FakeAsyncByteStream([b"a"])
		);
		self.assertEqual(255, len(updated.file_name));

	async def test_set_content_rejects_file_name_too_long(self) -> None:
		"""Un nombre de fichero de 256 caracteres se rechaza."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		with self.assertRaises(BIMModelValidationError):
			await self.service.set_content(
				self.admin, self._require_id(stored), "a" * 252 + ".ifc", FakeAsyncByteStream([b"a"])
			);
		self.assertEqual([], self.storage.get_file_names());

	async def test_set_content_rejects_empty_file_name(self) -> None:
		"""Un nombre de fichero vacío o de solo espacios se rechaza."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		with self.assertRaises(BIMModelValidationError):
			await self.service.set_content(self.admin, self._require_id(stored), "", FakeAsyncByteStream([b"a"]));
		with self.assertRaises(BIMModelValidationError):
			await self.service.set_content(self.admin, self._require_id(stored), "   ", FakeAsyncByteStream([b"a"]));
		self.assertEqual([], self.storage.get_file_names());

	async def test_set_content_rejects_wrong_extension(self) -> None:
		"""Un fichero que no acaba en .ifc se rechaza, y no se guarda nada ni se anota el nombre."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		for file_name in ["edificio.txt", "edificio", "edificio.ifc.exe", "edificio.ifcx", ".ifc.zip"]:
			with self.assertRaises(BIMModelValidationError):
				await self.service.set_content(self.admin, self._require_id(stored), file_name, FakeAsyncByteStream([b"a"]));
		self.assertEqual([], self.storage.get_file_names());
		self.assertEqual("", self.repository.get_by_id(self._require_id(stored)).file_name);

	async def test_set_content_rejects_file_name_with_path(self) -> None:
		"""Un nombre con ruta (con / o con \\) se rechaza."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		for file_name in ["carpeta/edificio.ifc", "carpeta\\edificio.ifc", "../edificio.ifc", "..\\edificio.ifc"]:
			with self.assertRaises(BIMModelValidationError):
				await self.service.set_content(self.admin, self._require_id(stored), file_name, FakeAsyncByteStream([b"a"]));
		self.assertEqual([], self.storage.get_file_names());

	async def test_set_content_model_not_found(self) -> None:
		"""Subir un fichero a un modelo inexistente lanza BIMModelNotFoundError y no guarda nada."""
		with self.assertRaises(BIMModelNotFoundError):
			await self.service.set_content(self.admin, 999, "edificio.ifc", FakeAsyncByteStream([b"a"]));
		self.assertEqual([], self.storage.get_file_names());

	async def test_set_content_inactive_model_is_not_found(self) -> None:
		"""A un modelo borrado lógicamente no se le puede subir fichero."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		self.service.delete_bim_model(self.admin, self._require_id(stored), False);
		with self.assertRaises(BIMModelNotFoundError):
			await self.service.set_content(self.admin, self._require_id(stored), "edificio.ifc", FakeAsyncByteStream([b"a"]));
		self.assertEqual([], self.storage.get_file_names());

	async def test_set_content_storage_error_keeps_model_unchanged(self) -> None:
		"""Si el almacenamiento falla, el error llega al llamador y el modelo no anota el fichero nuevo."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		self.storage.error_to_raise = FileStorageError("Fallo simulado");
		with self.assertRaises(FileStorageError):
			await self.service.set_content(self.admin, self._require_id(stored), "edificio.ifc", FakeAsyncByteStream([b"a"]));
		self.assertEqual("", self.repository.get_by_id(self._require_id(stored)).file_name);

	async def test_set_content_failed_upload_keeps_previous_file(self) -> None:
		"""Si la subida se corta a mitad, se conservan el fichero anterior y su nombre."""
		stored = await self._store_model("Edificio", "viejo.ifc", "e.ifc", [b"viejo"]);
		with self.assertRaises(FileStorageError):
			await self.service.set_content(
				self.admin, self._require_id(stored), "nuevo.ifc", FakeAsyncByteStream([b"nuevo", b"x"], fail_after_chunks=1)
			);
		self.assertEqual(b"viejo", self.storage.get_content("e.ifc"));
		self.assertEqual("viejo.ifc", self.repository.get_by_id(self._require_id(stored)).file_name);

	async def test_set_content_persistence_error_is_propagated(self) -> None:
		"""Si falla la persistencia, el error llega al llamador."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		self.repository.error_to_raise = PersistenceError("Fallo simulado");
		with self.assertRaises(PersistenceError):
			await self.service.set_content(self.admin, self._require_id(stored), "edificio.ifc", FakeAsyncByteStream([b"a"]));

	async def test_set_content_passes_the_default_limit_in_bytes_to_the_storage(self) -> None:
		"""Con el valor por defecto del parámetro (10240 MB), el almacenamiento recibe 10240 * 1024 * 1024 bytes."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		await self.service.set_content(self.admin, self._require_id(stored), "e.ifc", FakeAsyncByteStream([b"a"]));
		self.assertEqual(10240 * 1024 * 1024, self.storage.last_max_size_bytes);

	async def test_set_content_converts_megabytes_to_bytes(self) -> None:
		"""El parámetro se interpreta en megabytes de 1024 * 1024 bytes."""
		self.parameter_repository.update(ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "3");
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		await self.service.set_content(self.admin, self._require_id(stored), "e.ifc", FakeAsyncByteStream([b"a"]));
		self.assertEqual(3 * 1024 * 1024, self.storage.last_max_size_bytes);

	async def test_set_content_rejects_a_file_over_the_limit_of_the_parameter(self) -> None:
		"""Con el límite en 1 MB, un fichero de un byte más se rechaza (sin escribir gigas) y no se anota."""
		self.parameter_repository.update(ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "1");
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		with self.assertRaises(BIMModelContentTooLargeError):
			await self.service.set_content(
				self.admin,
				self._require_id(stored),
				"e.ifc",
				FakeAsyncByteStream([b"a" * (1024 * 1024), b"a"]),
			);
		self.assertEqual([], self.storage.get_file_names());
		self.assertEqual("", self.repository.get_by_id(self._require_id(stored)).file_name);

	async def test_set_content_accepts_a_file_exactly_at_the_limit_of_the_parameter(self) -> None:
		"""Un fichero de exactamente 1 MB con el límite en 1 MB se guarda."""
		self.parameter_repository.update(ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "1");
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		updated = await self.service.set_content(
			self.admin, self._require_id(stored), "e.ifc", FakeAsyncByteStream([b"a" * (1024 * 1024)])
		);
		self.assertEqual(1024 * 1024, updated.file_size);

	async def test_set_content_uses_the_current_value_of_the_parameter_on_each_upload(self) -> None:
		"""Cambiar el parámetro surte efecto en la siguiente subida, sin reiniciar nada."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		model_id = self._require_id(stored);
		big_file = [b"a" * (1024 * 1024), b"a"];

		# Con el valor por defecto, un fichero algo mayor de 1 MB cabe.
		await self.service.set_content(self.admin, model_id, "e.ifc", FakeAsyncByteStream(big_file));

		# El administrador baja el límite a 1 MB: la misma subida ya se rechaza.
		self.parameter_service.update_parameter(
			self.admin, ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "1"
		);
		with self.assertRaises(BIMModelContentTooLargeError):
			await self.service.set_content(self.admin, model_id, "e.ifc", FakeAsyncByteStream(big_file));

		# Lo sube a 2 MB: vuelve a caber.
		self.parameter_service.update_parameter(
			self.admin, ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "2"
		);
		updated = await self.service.set_content(self.admin, model_id, "e.ifc", FakeAsyncByteStream(big_file));
		self.assertEqual(1024 * 1024 + 1, updated.file_size);

	async def test_set_content_with_a_stored_value_that_is_not_an_integer_raises_parameter_error(self) -> None:
		"""Si la base de datos tiene un valor no entero (editada a mano), se lanza ApplicationParameterError y no se guarda nada."""
		self.parameter_repository.update(ApplicationParameterType.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, "mucho");
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		with self.assertRaises(ApplicationParameterError):
			await self.service.set_content(self.admin, self._require_id(stored), "e.ifc", FakeAsyncByteStream([b"a"]));
		self.assertEqual([], self.storage.get_file_names());

	# endregion SUBIDA DE CONTENIDO

	# region DESCARGA DE CONTENIDO

	async def test_get_content_path_returns_path_of_stored_file(self) -> None:
		"""Con fichero subido, devuelve la ruta del fichero guardado."""
		stored = await self._store_model("Edificio", "edificio.ifc", "e.ifc", [b"abc"]);
		path = self.service.get_content_path(self.viewer, self._require_id(stored));
		self.assertEqual("e.ifc", path.name);

	async def test_get_content_path_without_file_raises_content_not_found(self) -> None:
		"""Un modelo sin fichero lanza BIMModelContentNotFoundError."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		with self.assertRaises(BIMModelContentNotFoundError):
			self.service.get_content_path(self.viewer, self._require_id(stored));

	def test_get_content_path_model_not_found(self) -> None:
		"""Un modelo inexistente lanza BIMModelNotFoundError."""
		with self.assertRaises(BIMModelNotFoundError):
			self.service.get_content_path(self.viewer, 999);

	async def test_get_content_path_inactive_model_is_not_found(self) -> None:
		"""Un modelo borrado lógicamente no se puede descargar."""
		stored = await self._store_model("Edificio", "edificio.ifc", "e.ifc", [b"abc"]);
		self.service.delete_bim_model(self.admin, self._require_id(stored), False);
		with self.assertRaises(BIMModelNotFoundError):
			self.service.get_content_path(self.viewer, self._require_id(stored));

	async def test_get_content_path_missing_file_in_storage_raises_content_not_found(self) -> None:
		"""Si el modelo dice tener fichero pero el almacenamiento no lo tiene, lanza BIMModelContentNotFoundError."""
		saved = self.repository.add(BIMModelBuilder.build(name="Edificio", file_name="edificio.ifc", stored_file_name="e.ifc"));
		with self.assertRaises(BIMModelContentNotFoundError):
			self.service.get_content_path(self.viewer, self._require_id(saved));

	# endregion DESCARGA DE CONTENIDO

	# region BORRADO

	async def test_logical_delete_deactivates_model_and_keeps_file(self) -> None:
		"""El borrado lógico deja el modelo inactivo y conserva sus datos y su fichero."""
		stored = await self._store_model("Edificio", "edificio.ifc", "e.ifc", [b"abc"]);
		model_id = self._require_id(stored);
		self.service.delete_bim_model(self.admin, model_id, False);
		self.assertEqual([], self.service.get_bim_models(self.admin));
		self.assertFalse(self.repository.get_by_id(model_id, include_inactive=True).active);
		self.assertEqual(b"abc", self.storage.get_content("e.ifc"));

	async def test_logical_delete_logs_the_name_and_the_id(self) -> None:
		"""El log del borrado lógico incluye el nombre del modelo, su id y el nick de quien lo borra."""
		stored = await self._store_model("Edificio Norte", "edificio.ifc", "e.ifc", [b"abc"]);
		model_id = self._require_id(stored);
		self.service.delete_bim_model(self.admin, model_id, False);
		Logger.close();
		log_text = (Path(self.log_directory.name) / "test.log").read_text(encoding="utf-8");
		self.assertIn(f"Modelo BIM 'Edificio Norte' (id {model_id}) desactivado por '{self.admin.nick}'", log_text);

	def test_logical_delete_not_found(self) -> None:
		"""Borrar lógicamente un modelo inexistente lanza BIMModelNotFoundError."""
		with self.assertRaises(BIMModelNotFoundError):
			self.service.delete_bim_model(self.admin, 999, False);

	async def test_logical_delete_twice_is_not_found(self) -> None:
		"""Un modelo ya inactivo no se puede borrar lógicamente otra vez."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		self.service.delete_bim_model(self.admin, self._require_id(stored), False);
		with self.assertRaises(BIMModelNotFoundError):
			self.service.delete_bim_model(self.admin, self._require_id(stored), False);

	async def test_forced_delete_removes_model_and_file(self) -> None:
		"""El borrado forzado elimina el modelo y su fichero de verdad."""
		stored = await self._store_model("Edificio", "edificio.ifc", "e.ifc", [b"abc"]);
		other = await self._store_model("Otro", "otro.ifc", "o.ifc", [b"xyz"]);
		model_id = self._require_id(stored);
		self.service.delete_bim_model(self.admin, model_id, True);
		with self.assertRaises(BIMModelNotFoundError):
			self.repository.get_by_id(model_id, include_inactive=True);
		self.assertEqual(["o.ifc"], self.storage.get_file_names());
		self.assertEqual("Otro", self.service.get_bim_model(self.admin, self._require_id(other)).name);

	async def test_forced_delete_works_on_inactive_model(self) -> None:
		"""El borrado forzado también vale para un modelo ya borrado lógicamente."""
		stored = await self._store_model("Edificio", "edificio.ifc", "e.ifc", [b"abc"]);
		model_id = self._require_id(stored);
		self.service.delete_bim_model(self.admin, model_id, False);
		self.service.delete_bim_model(self.admin, model_id, True);
		with self.assertRaises(BIMModelNotFoundError):
			self.repository.get_by_id(model_id, include_inactive=True);
		self.assertEqual([], self.storage.get_file_names());

	async def test_forced_delete_without_file(self) -> None:
		"""El borrado forzado de un modelo sin fichero funciona."""
		stored = await self._store_model("Edificio", "", "e.ifc", []);
		model_id = self._require_id(stored);
		self.service.delete_bim_model(self.admin, model_id, True);
		with self.assertRaises(BIMModelNotFoundError):
			self.repository.get_by_id(model_id, include_inactive=True);

	def test_forced_delete_not_found(self) -> None:
		"""Borrar de verdad un modelo inexistente lanza BIMModelNotFoundError."""
		with self.assertRaises(BIMModelNotFoundError):
			self.service.delete_bim_model(self.admin, 999, True);

	async def test_forced_delete_storage_error_leaves_model_already_deleted(self) -> None:
		"""Si falla el borrado del fichero, el error llega al llamador, pero el modelo ya se había borrado (queda el fichero huérfano)."""
		stored = await self._store_model("Edificio", "edificio.ifc", "e.ifc", [b"abc"]);
		model_id = self._require_id(stored);
		self.storage.error_to_raise = FileStorageError("Fallo simulado");
		with self.assertRaises(FileStorageError):
			self.service.delete_bim_model(self.admin, model_id, True);
		with self.assertRaises(BIMModelNotFoundError):
			self.repository.get_by_id(model_id, include_inactive=True);

	async def test_delete_persistence_error_is_propagated_and_file_is_kept(self) -> None:
		"""Si falla la persistencia en el borrado forzado, el fichero no se toca."""
		stored = await self._store_model("Edificio", "edificio.ifc", "e.ifc", [b"abc"]);
		self.repository.error_to_raise = PersistenceError("Fallo simulado");
		with self.assertRaises(PersistenceError):
			self.service.delete_bim_model(self.admin, self._require_id(stored), True);
		self.assertEqual(b"abc", self.storage.get_content("e.ifc"));

	# endregion BORRADO

	# region PERMISOS

	async def test_viewer_can_read_but_not_edit_or_delete(self) -> None:
		"""El visor consulta y descarga, pero no crea, modifica, sube ficheros ni borra."""
		stored = await self._store_model("Edificio", "edificio.ifc", "e.ifc", [b"abc"]);
		model_id = self._require_id(stored);
		self.assertEqual(1, len(self.service.get_bim_models(self.viewer)));
		self.assertEqual("Edificio", self.service.get_bim_model(self.viewer, model_id).name);
		self.assertEqual("e.ifc", self.service.get_content_path(self.viewer, model_id).name);
		with self.assertRaises(PermissionDeniedError):
			self.service.add_bim_model(self.viewer, BIMModelBuilder.build(name="Nuevo", file_name=""));
		with self.assertRaises(PermissionDeniedError):
			self.service.update_bim_model(self.viewer, model_id, BIMModelBuilder.build(name="Nuevo"));
		with self.assertRaises(PermissionDeniedError):
			await self.service.set_content(self.viewer, model_id, "nuevo.ifc", FakeAsyncByteStream([b"x"]));
		with self.assertRaises(PermissionDeniedError):
			self.service.delete_bim_model(self.viewer, model_id, False);
		with self.assertRaises(PermissionDeniedError):
			self.service.delete_bim_model(self.viewer, model_id, True);
		persisted = self.repository.get_by_id(model_id);
		self.assertEqual("Edificio", persisted.name);
		self.assertEqual("edificio.ifc", persisted.file_name);
		self.assertEqual(b"abc", self.storage.get_content("e.ifc"));

	async def test_operator_can_read_and_edit_but_not_delete(self) -> None:
		"""El operador consulta, crea, modifica y sube ficheros, pero no borra."""
		saved = self.service.add_bim_model(self.operator, BIMModelBuilder.build(name="Edificio", file_name=""));
		model_id = self._require_id(saved);
		self.service.update_bim_model(self.operator, model_id, BIMModelBuilder.build(name="Edificio 2"));
		await self.service.set_content(self.operator, model_id, "edificio.ifc", FakeAsyncByteStream([b"abc"]));
		self.assertEqual(3, self.service.get_bim_model(self.operator, model_id).file_size);
		self.assertEqual(saved.stored_file_name, self.service.get_content_path(self.operator, model_id).name);
		with self.assertRaises(PermissionDeniedError):
			self.service.delete_bim_model(self.operator, model_id, False);
		with self.assertRaises(PermissionDeniedError):
			self.service.delete_bim_model(self.operator, model_id, True);
		self.assertTrue(self.repository.get_by_id(model_id).active);

	async def test_admin_can_do_everything(self) -> None:
		"""El administrador puede crear, modificar, subir, descargar y borrar."""
		saved = self.service.add_bim_model(self.admin, BIMModelBuilder.build(name="Edificio", file_name=""));
		model_id = self._require_id(saved);
		self.service.update_bim_model(self.admin, model_id, BIMModelBuilder.build(name="Edificio 2"));
		await self.service.set_content(self.admin, model_id, "edificio.ifc", FakeAsyncByteStream([b"abc"]));
		self.service.get_content_path(self.admin, model_id);
		self.service.delete_bim_model(self.admin, model_id, False);
		self.service.delete_bim_model(self.admin, model_id, True);
		self.assertEqual([], self.storage.get_file_names());

	def test_permission_is_checked_before_anything_else(self) -> None:
		"""Sin permiso se lanza PermissionDeniedError aunque el modelo no exista o los datos no sean válidos."""
		with self.assertRaises(PermissionDeniedError):
			self.service.update_bim_model(self.viewer, 999, BIMModelBuilder.build(name=""));
		with self.assertRaises(PermissionDeniedError):
			self.service.add_bim_model(self.viewer, BIMModelBuilder.build(name="", file_name=""));

	# endregion PERMISOS

	# region PRIVATE METHODS

	async def _store_model(
		self, name: str, file_name: str, stored_file_name: str, chunks: list[bytes]
	) -> BIMModelWrapper:
		"""Guarda un modelo directamente en los dobles, saltándose el servicio.

		Args:
			name: Nombre del modelo.
			file_name: Nombre original del fichero (vacío si el modelo no tiene fichero).
			stored_file_name: Nombre con el que se guarda el fichero.
			chunks: Trozos del contenido del fichero (si no hay ninguno, no se guarda fichero).

		Returns:
			El modelo guardado, envuelto como lo devuelve el servicio (con `id`).
		"""
		model = self.repository.add(BIMModelBuilder.build(name=name, file_name=file_name, stored_file_name=stored_file_name));
		if len(chunks) > 0:
			await self.storage.save(stored_file_name, FakeAsyncByteStream(chunks), 10 * 1024 * 1024);
		else:
			# Sin trozos no hay fichero que guardar.
			pass;
		return self._to_wrapper(model);

	def _to_wrapper(self, model: BIMModel) -> BIMModelWrapper:
		"""Envuelve un modelo como el servicio, para poder usar sus campos en las pruebas.

		Args:
			model: Modelo guardado.

		Returns:
			El modelo con el tamaño de su fichero.
		"""
		return BIMModelWrapper(
			id=model.id,
			name=model.name,
			description=model.description,
			observations=model.observations,
			file_name=model.file_name,
			stored_file_name=model.stored_file_name,
			active=model.active,
			creation_date=model.creation_date,
			update_date=model.update_date,
			file_size=self.storage.get_size(model.stored_file_name),
		);

	def _require_id(self, model: BIMModel) -> int:
		"""Devuelve el `id` de un modelo guardado.

		Args:
			model: Modelo que debe tener `id`.

		Returns:
			El identificador.

		Raises:
			ValueError: Si el modelo no tiene `id`.
		"""
		if model.id is None:
			raise ValueError("El modelo debería tener identificador");
		return model.id;

	# endregion PRIVATE METHODS

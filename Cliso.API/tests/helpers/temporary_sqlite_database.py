import tempfile;
from pathlib import Path;

from app.adapters.outbound.persistence import DatabaseConnectionProviderBase, SQLiteAdapter;


class TemporarySqliteDatabase:
	"""Base de datos SQLite real en una carpeta temporal, para probar los repositorios SQLite.

	Nunca toca `Cliso.API/data`: el fichero vive en una carpeta que se crea con `create` y se borra con `dispose`.

	Uso típico en una prueba (`setUp` / `tearDown`, sin gestores de contexto):

		def setUp(self) -> None:
			self._database = TemporarySqliteDatabase();
			self._database.create();
			self._repository = SQLiteUserRepository(self._database.connect_provider());

		def tearDown(self) -> None:
			self._database.dispose();

	Tras `create` la base de datos tiene sus tablas vacías y los datos básicos (los parámetros de la aplicación). No
	lleva usuario administrador ni datos demo: eso lo carga el inicializador, no el adaptador.
	"""

	# region CONSTRUCTOR

	def __init__(self) -> None:
		"""Crea el objeto sin tocar el disco: la carpeta y la base de datos se crean en `create`."""
		self._temp_directory: tempfile.TemporaryDirectory[str] | None = None;
		"""Carpeta temporal que contiene la base de datos (None si no está creada)."""

		self._adapter: SQLiteAdapter | None = None;
		"""Adaptador de la base de datos temporal (None si no está creada)."""

	# endregion CONSTRUCTOR

	# region PUBLIC PROPERTIES

	@property
	def directory(self) -> Path:
		"""Carpeta temporal que contiene la base de datos (sirve también para guardar ficheros de la prueba).

		Raises:
			RuntimeError: Si todavía no se ha llamado a `create` o ya se ha llamado a `dispose`.
		"""
		if self._temp_directory is None:
			raise RuntimeError("La base de datos temporal no está creada: llama a create().");
		return Path(self._temp_directory.name);

	@property
	def database_path(self) -> Path:
		"""Ruta del fichero SQLite.

		Raises:
			RuntimeError: Si todavía no se ha llamado a `create` o ya se ha llamado a `dispose`.
		"""
		return self.directory / "test.db";

	@property
	def adapter(self) -> SQLiteAdapter:
		"""Adaptador SQLite de la base de datos temporal (`exists`, `delete`, `create`, `load_basic_data`, `connect`).

		Raises:
			RuntimeError: Si todavía no se ha llamado a `create` o ya se ha llamado a `dispose`.
		"""
		if self._adapter is None:
			raise RuntimeError("La base de datos temporal no está creada: llama a create().");
		return self._adapter;

	# endregion PUBLIC PROPERTIES

	# region PUBLIC METHODS

	def create(self, load_basic_data: bool = True) -> None:
		"""Crea la carpeta temporal y, dentro, la base de datos con sus tablas.

		Args:
			load_basic_data: Si es True, carga también los datos básicos (los parámetros de la aplicación).

		Raises:
			RuntimeError: Si ya está creada (hay que llamar antes a `dispose`).
		"""
		if self._temp_directory is not None:
			raise RuntimeError("La base de datos temporal ya está creada: llama a dispose() antes.");
		self._temp_directory = tempfile.TemporaryDirectory();
		self._adapter = SQLiteAdapter(self.database_path);
		self._adapter.create();
		if load_basic_data:
			self._adapter.load_basic_data();
		else:
			# Sin datos básicos: la base de datos queda con las tablas vacías.
			pass;

	def connect_provider(self) -> DatabaseConnectionProviderBase:
		"""Devuelve quien entrega las conexiones, para pasarlo al constructor de un repositorio SQLite.

		Returns:
			El adaptador, visto como proveedor de conexiones.

		Raises:
			RuntimeError: Si todavía no se ha llamado a `create` o ya se ha llamado a `dispose`.
		"""
		return self.adapter;

	def dispose(self) -> None:
		"""Borra la carpeta temporal con la base de datos. Se puede llamar aunque no esté creada o ya esté borrada."""
		if self._temp_directory is not None:
			self._temp_directory.cleanup();
		else:
			# No hay nada que borrar.
			pass;
		self._temp_directory = None;
		self._adapter = None;

	# endregion PUBLIC METHODS

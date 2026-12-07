import threading;
import time;

from app.application.exceptions import FileStorageError, PersistenceError;
from app.application.ports.inbound import ServerHealthServiceBase;
from app.application.ports.outbound import ServerHealthProbeBase;
from app.domain.models import ServerHealthCode;
from app.logger import Logger;


class ServerHealthService(ServerHealthServiceBase):
	"""Caso de uso de la salud del servidor: pasa unas comprobaciones ligeras y devuelve un código con el resultado.

	Está pensado para que no se pueda saturar la API pidiéndolo sin parar: el resultado se guarda en memoria unos segundos
	y solo se comprueba de nuevo cuando caduca; solo hay una comprobación a la vez y quien llega mientras otra está en curso
	no espera, recibe el último resultado.
	"""

	# region CONSTRUCTOR

	def __init__(
		self,
		probe: ServerHealthProbeBase,
		cache_seconds: int,
		database_timeout_seconds: int,
		database_slow_milliseconds: int,
		min_free_disk_megabytes: int,
	) -> None:
		"""Crea el servicio.

		Args:
			probe: Quien hace las mediciones.
			cache_seconds: Segundos que se reutiliza el resultado de la última comprobación.
			database_timeout_seconds: Segundos máximos que puede tardar la base de datos en responder; si tarda más, se da por inaccesible.
			database_slow_milliseconds: Milisegundos a partir de los cuales la base de datos se considera lenta.
			min_free_disk_megabytes: Megabytes libres mínimos en el disco.
		"""
		self._probe = probe;
		"""Quien hace las mediciones."""

		self._cache_seconds = cache_seconds;
		"""Segundos que se reutiliza el resultado de la última comprobación."""

		self._database_timeout_seconds = database_timeout_seconds;
		"""Segundos máximos que puede tardar la base de datos en responder."""

		self._database_slow_milliseconds = database_slow_milliseconds;
		"""Milisegundos a partir de los cuales la base de datos se considera lenta."""

		self._min_free_disk_megabytes = min_free_disk_megabytes;
		"""Megabytes libres mínimos en el disco."""

		self._lock = threading.Lock();
		"""Cerrojo que asegura una sola comprobación a la vez: FastAPI atiende varias peticiones en hilos distintos."""

		self._last_code = ServerHealthCode.OK;
		"""Resultado de la última comprobación. Solo vale si `_last_checked_at` tiene valor."""

		self._last_checked_at: float | None = None;
		"""Instante (`time.monotonic()`) en el que terminó la última comprobación. None hasta que se hace la primera."""

		self._check_started_at: float | None = None;
		"""Instante (`time.monotonic()`) en el que empezó la comprobación en curso. None si no hay ninguna."""

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def get_code(self) -> ServerHealthCode:
		"""Devuelve el resultado de la comprobación de salud del servidor.

		Si el último resultado no ha caducado lo reutiliza. Si otra comprobación está en curso no espera: devuelve el último
		resultado, o `DATABASE_UNREACHABLE` si lleva más del tiempo máximo (la base de datos no contesta). Solo la primera
		vez, sin ningún resultado todavía, espera a que termine la comprobación en curso.

		Returns:
			`OK` si todo va bien o el código de lo primero que falla.
		"""
		acquired = self._lock.acquire(blocking=self._last_checked_at is None);
		if acquired:
			try:
				# Quien esperaba el cerrojo puede encontrar el resultado ya renovado por otro hilo
				if self._is_cache_fresh():
					result = self._last_code;
				else:
					result = self._check();
			finally:
				self._lock.release();
		else:
			result = self._get_code_while_checking();
		return result;

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _is_cache_fresh(self) -> bool:
		"""Indica si el último resultado se puede reutilizar.

		Returns:
			True si hay un resultado y se obtuvo hace menos de `cache_seconds` segundos.
		"""
		return self._last_checked_at is not None and time.monotonic() - self._last_checked_at < self._cache_seconds;

	def _get_code_while_checking(self) -> ServerHealthCode:
		"""Devuelve el código para quien llega mientras otro hilo está comprobando.

		Returns:
			`DATABASE_UNREACHABLE` si la comprobación en curso supera el tiempo máximo; si no, el último resultado.
		"""
		started_at = self._check_started_at;
		if started_at is not None and time.monotonic() - started_at > self._database_timeout_seconds:
			result = ServerHealthCode.DATABASE_UNREACHABLE;
		else:
			result = self._last_code;
		return result;

	def _check(self) -> ServerHealthCode:
		"""Hace las comprobaciones, guarda su resultado y deja constancia en el log si ha cambiado.

		Returns:
			El código resultante.
		"""
		self._check_started_at = time.monotonic();
		try:
			code = self._evaluate();
		finally:
			self._check_started_at = None;

		if code != self._last_code:
			if code == ServerHealthCode.OK:
				Logger.info("La comprobación de salud del servidor vuelve a ser correcta.");
			else:
				Logger.warning(f"La comprobación de salud del servidor falla: {code}.");
		else:
			# El resultado no cambia: no se repite en el log
			pass;

		self._last_code = code;
		self._last_checked_at = time.monotonic();
		return code;

	def _evaluate(self) -> ServerHealthCode:
		"""Pasa las comprobaciones por orden: la primera que falla decide el código.

		1. Conexión: si falla o tarda más del tiempo máximo, `DATABASE_UNREACHABLE`.
		2. Lentitud: si la misma medición supera el umbral, `DATABASE_SLOW`.
		3. Disco: si queda menos espacio libre que el mínimo, `LOW_DISK_SPACE`. Si no se puede consultar el disco, se
		   avisa en el log y no cuenta como fallo (no hay un código para ello).

		Returns:
			`OK` si todas salen bien, o el código de la primera que falla.
		"""
		code = ServerHealthCode.OK;

		try:
			database_milliseconds = self._probe.measure_database_milliseconds();
			if database_milliseconds > self._database_timeout_seconds * 1000:
				code = ServerHealthCode.DATABASE_UNREACHABLE;
			elif database_milliseconds > self._database_slow_milliseconds:
				code = ServerHealthCode.DATABASE_SLOW;
			else:
				# La base de datos responde a tiempo
				pass;
		except PersistenceError as error:
			Logger.debug(f"La comprobación de salud no pudo usar la base de datos: {error}");
			code = ServerHealthCode.DATABASE_UNREACHABLE;

		if code == ServerHealthCode.OK:
			try:
				if self._probe.get_free_disk_megabytes() < self._min_free_disk_megabytes:
					code = ServerHealthCode.LOW_DISK_SPACE;
				else:
					# Hay espacio suficiente
					pass;
			except FileStorageError as error:
				Logger.warning(f"La comprobación de salud no pudo consultar el disco: {error}");
		else:
			# Ya hay un fallo: no se mira el disco
			pass;

		return code;

	# endregion PRIVATE METHODS

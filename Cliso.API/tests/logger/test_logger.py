import io;
import re;
import sys;
import tempfile;
import threading;
import unittest;
from pathlib import Path;
from typing import TextIO;

from app.logger import Logger, LogLevel;


class TestLogger(unittest.TestCase):
	"""Pruebas de `Logger`: configuración, niveles, formato, escritura por cola e hilo y cierre.

	Cada test usa una carpeta temporal y captura la salida de errores (donde el logger copia las líneas). En `tearDown`
	se cierra el logger para que no quede ningún hilo escritor ni fichero abierto entre tests.
	"""

	# region PRIVATE CONSTANTS

	_LINE_PATTERN = r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2},\d{3} \[(DEBUG|INFO|WARNING|ERROR)\] ";
	"""Principio de cada línea del log: fecha con milisegundos y nivel entre corchetes."""

	_WRITER_THREAD_NAME = "cliso-logger";
	"""Nombre del hilo escritor del logger."""

	# endregion PRIVATE CONSTANTS

	# region SETUP

	def setUp(self) -> None:
		"""Deja el logger cerrado, crea la carpeta temporal y captura la salida de errores."""
		Logger.close();
		self._temp_directory = tempfile.TemporaryDirectory();
		self._log_path = Path(self._temp_directory.name) / "logs" / "cliso.log";
		self._original_stderr: TextIO | None = sys.stderr;
		self._captured_stderr = io.StringIO();
		sys.stderr = self._captured_stderr;

	def tearDown(self) -> None:
		"""Cierra el logger (vacía la cola y para el hilo), restablece la consola y borra la carpeta temporal."""
		Logger.close();
		sys.stderr = self._original_stderr;
		self._captured_stderr.close();
		self._temp_directory.cleanup();

	# endregion SETUP

	# region TESTS: SETUP

	def test_setup_creates_the_directory_but_not_the_file(self) -> None:
		"""`setup` crea la carpeta del log, pero el fichero no existe hasta que se escribe algo."""
		Logger.setup(self._log_path, LogLevel.INFO);

		self.assertTrue(self._log_path.parent.is_dir());
		self.assertFalse(self._log_path.exists());

	def test_setup_starts_the_writer_thread(self) -> None:
		"""`setup` arranca el hilo escritor y `close` lo para."""
		Logger.setup(self._log_path, LogLevel.INFO);
		self.assertTrue(self._is_writer_thread_alive());

		Logger.close();
		self.assertFalse(self._is_writer_thread_alive());

	def test_setup_deletes_a_leftover_temp_file(self) -> None:
		"""`setup` borra el temporal que dejó una escritura interrumpida."""
		self._log_path.parent.mkdir(parents=True);
		temp_path = self._log_path.with_name("cliso.log.tmp");
		temp_path.write_text("basura", encoding="utf-8");

		Logger.setup(self._log_path, LogLevel.INFO);

		self.assertFalse(temp_path.exists());

	def test_setup_keeps_the_previous_content(self) -> None:
		"""Los mensajes se añaden al final: no se borra lo que ya había en el log."""
		self._log_path.parent.mkdir(parents=True);
		self._log_path.write_text("linea anterior\n", encoding="utf-8");

		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.info("nueva");
		Logger.close();

		lines = self._read_lines();
		self.assertEqual(2, len(lines));
		self.assertEqual("linea anterior", lines[0]);
		self.assertTrue(lines[1].endswith("[INFO] nueva"));

	def test_reconfigure_flushes_pending_messages_to_the_old_file(self) -> None:
		"""Reconfigurar escribe lo pendiente en el fichero antiguo y los mensajes nuevos van al nuevo."""
		second_path = Path(self._temp_directory.name) / "otros" / "segundo.log";
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.info("primero");

		Logger.setup(second_path, LogLevel.INFO);
		Logger.info("segundo");
		Logger.close();

		self.assertEqual(1, len(self._read_lines()));
		self.assertTrue(self._read_lines()[0].endswith("[INFO] primero"));
		second_lines = second_path.read_text(encoding="utf-8").splitlines();
		self.assertEqual(1, len(second_lines));
		self.assertTrue(second_lines[0].endswith("[INFO] segundo"));

	def test_reconfigure_leaves_only_one_writer_thread(self) -> None:
		"""Tras reconfigurar varias veces solo hay un hilo escritor vivo."""
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.setup(self._log_path, LogLevel.DEBUG);
		Logger.setup(self._log_path, LogLevel.ERROR);

		self.assertEqual(1, self._count_writer_threads());

	def test_reconfigure_changes_the_minimum_level(self) -> None:
		"""Al reconfigurar se aplica el nuevo nivel mínimo."""
		Logger.setup(self._log_path, LogLevel.ERROR);
		Logger.info("descartado");
		Logger.setup(self._log_path, LogLevel.DEBUG);
		Logger.debug("escrito");
		Logger.close();

		lines = self._read_lines();
		self.assertEqual(1, len(lines));
		self.assertTrue(lines[0].endswith("[DEBUG] escrito"));

	# endregion TESTS: SETUP

	# region TESTS: NOT CONFIGURED

	def test_debug_without_setup_raises_runtime_error(self) -> None:
		"""`debug` sin `setup` lanza `RuntimeError`."""
		with self.assertRaises(RuntimeError):
			Logger.debug("mensaje");

	def test_info_without_setup_raises_runtime_error(self) -> None:
		"""`info` sin `setup` lanza `RuntimeError`."""
		with self.assertRaises(RuntimeError):
			Logger.info("mensaje");

	def test_warning_without_setup_raises_runtime_error(self) -> None:
		"""`warning` sin `setup` lanza `RuntimeError`."""
		with self.assertRaises(RuntimeError):
			Logger.warning("mensaje");

	def test_error_without_setup_raises_runtime_error(self) -> None:
		"""`error` sin `setup` lanza `RuntimeError`."""
		with self.assertRaises(RuntimeError):
			Logger.error("mensaje");

	def test_close_without_setup_does_nothing(self) -> None:
		"""`close` sin `setup` no falla (ni dos veces seguidas)."""
		Logger.close();
		Logger.close();

		self.assertEqual(0, self._count_writer_threads());

	def test_write_after_close_raises_runtime_error(self) -> None:
		"""Después de `close` hay que volver a llamar a `setup`: escribir lanza `RuntimeError`."""
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.close();

		with self.assertRaises(RuntimeError):
			Logger.info("mensaje");

	def test_setup_after_close_works_again(self) -> None:
		"""Se puede volver a configurar el logger tras cerrarlo."""
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.close();
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.info("de nuevo");
		Logger.close();

		self.assertEqual(1, len(self._read_lines()));

	# endregion TESTS: NOT CONFIGURED

	# region TESTS: LEVELS

	def test_debug_level_writes_every_message(self) -> None:
		"""Con nivel mínimo `DEBUG` se escriben los cuatro niveles."""
		self._write_one_message_of_each_level(LogLevel.DEBUG);

		self.assertEqual(["debug", "info", "warning", "error"], self._read_messages());

	def test_info_level_discards_debug(self) -> None:
		"""Con nivel mínimo `INFO` se descarta `debug`."""
		self._write_one_message_of_each_level(LogLevel.INFO);

		self.assertEqual(["info", "warning", "error"], self._read_messages());

	def test_warning_level_writes_warning_and_error(self) -> None:
		"""Con nivel mínimo `WARNING` solo se escriben `warning` y `error`."""
		self._write_one_message_of_each_level(LogLevel.WARNING);

		self.assertEqual(["warning", "error"], self._read_messages());

	def test_error_level_writes_only_error(self) -> None:
		"""Con nivel mínimo `ERROR` solo se escribe `error`."""
		self._write_one_message_of_each_level(LogLevel.ERROR);

		self.assertEqual(["error"], self._read_messages());

	def test_all_messages_discarded_does_not_create_the_file(self) -> None:
		"""Si todos los mensajes se descartan, el fichero no llega a crearse."""
		Logger.setup(self._log_path, LogLevel.ERROR);
		Logger.debug("a");
		Logger.info("b");
		Logger.warning("c");
		Logger.close();

		self.assertFalse(self._log_path.exists());

	# endregion TESTS: LEVELS

	# region TESTS: FORMAT

	def test_line_has_timestamp_level_and_message(self) -> None:
		"""Cada línea es `fecha,milisegundos [NIVEL] mensaje`."""
		Logger.setup(self._log_path, LogLevel.DEBUG);
		Logger.info("hola mundo");
		Logger.close();

		lines = self._read_lines();
		self.assertEqual(1, len(lines));
		self.assertRegex(lines[0], self._LINE_PATTERN + "hola mundo$");
		self.assertIn("[INFO] hola mundo", lines[0]);

	def test_level_name_is_written_in_uppercase(self) -> None:
		"""El nombre del nivel va en mayúsculas."""
		Logger.setup(self._log_path, LogLevel.DEBUG);
		Logger.debug("a");
		Logger.warning("b");
		Logger.close();

		lines = self._read_lines();
		self.assertIn("[DEBUG] a", lines[0]);
		self.assertIn("[WARNING] b", lines[1]);

	def test_line_breaks_in_message_are_escaped(self) -> None:
		"""Los saltos de línea del mensaje se escriben como texto: no se cuelan líneas falsas."""
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.info("uno\ndos\r\ntres");
		Logger.close();

		lines = self._read_lines();
		self.assertEqual(1, len(lines));
		self.assertTrue(lines[0].endswith("[INFO] uno\\ndos\\r\\ntres"));

	def test_error_with_exception_appends_the_traceback(self) -> None:
		"""`error` con una excepción añade su traza tras la línea del mensaje."""
		Logger.setup(self._log_path, LogLevel.INFO);
		try:
			raise ValueError("fallo de prueba");
		except ValueError as error:
			Logger.error("algo falló", error);
		Logger.close();

		text = self._log_path.read_text(encoding="utf-8");
		lines = text.splitlines();
		self.assertTrue(lines[0].endswith("[ERROR] algo falló"));
		self.assertIn("Traceback", text);
		self.assertIn("ValueError: fallo de prueba", text);

	def test_error_without_exception_writes_a_single_line(self) -> None:
		"""`error` sin excepción escribe solo la línea del mensaje."""
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.error("sin traza");
		Logger.close();

		self.assertEqual(1, len(self._read_lines()));
		self.assertNotIn("Traceback", self._log_path.read_text(encoding="utf-8"));

	def test_unicode_message_is_written_correctly(self) -> None:
		"""Los acentos y la ñ se guardan en UTF-8."""
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.info("Contraseña incorrecta: ¡adiós!");
		Logger.close();

		self.assertEqual(["Contraseña incorrecta: ¡adiós!"], self._read_messages());

	# endregion TESTS: FORMAT

	# region TESTS: WRITING

	def test_close_writes_all_pending_messages_in_order(self) -> None:
		"""`close` vacía la cola: todos los mensajes llegan al fichero, en el orden en que se escribieron."""
		Logger.setup(self._log_path, LogLevel.INFO);
		expected: list[str] = [];
		for number in range(1200):
			message = f"mensaje {number}";
			expected.append(message);
			Logger.info(message);
		Logger.close();

		self.assertEqual(expected, self._read_messages());

	def test_messages_from_several_threads_are_all_written(self) -> None:
		"""Varios hilos escribiendo a la vez no pierden mensajes."""
		Logger.setup(self._log_path, LogLevel.INFO);
		threads: list[threading.Thread] = [];
		for thread_number in range(4):
			thread = threading.Thread(target=self._write_fifty_messages, args=(thread_number,));
			threads.append(thread);
			thread.start();
		for thread in threads:
			thread.join();
		Logger.close();

		messages = self._read_messages();
		self.assertEqual(200, len(messages));
		self.assertEqual(200, len(set(messages)));

	def test_no_temp_file_is_left_after_writing(self) -> None:
		"""Tras escribir y cerrar no queda el fichero temporal del log."""
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.info("a");
		Logger.close();

		self.assertFalse(self._log_path.with_name("cliso.log.tmp").exists());
		self.assertTrue(self._log_path.is_file());

	def test_lines_are_also_written_to_the_console(self) -> None:
		"""Las líneas se copian también en la salida de errores (consola)."""
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.info("a la consola");
		Logger.close();

		self.assertIn("[INFO] a la consola", self._captured_stderr.getvalue());

	def test_console_failure_does_not_stop_the_writing(self) -> None:
		"""Si la consola está cerrada, el mensaje se escribe igualmente en el fichero."""
		self._captured_stderr.close();
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.info("sin consola");
		Logger.close();

		self.assertEqual(["sin consola"], self._read_messages());
		# Se restablece una captura abierta para que tearDown pueda cerrarla.
		self._captured_stderr = io.StringIO();
		sys.stderr = self._captured_stderr;

	def test_writing_with_no_console_works(self) -> None:
		"""Sin consola (`sys.stderr` es None) el mensaje solo se escribe en el fichero."""
		sys.stderr = None;
		Logger.setup(self._log_path, LogLevel.INFO);
		Logger.info("sin stderr");
		Logger.close();
		sys.stderr = self._captured_stderr;

		self.assertEqual(["sin stderr"], self._read_messages());

	# endregion TESTS: WRITING

	# region PRIVATE METHODS

	def _write_one_message_of_each_level(self, minimum_level: LogLevel) -> None:
		"""Configura el logger con un nivel mínimo, escribe un mensaje de cada nivel y lo cierra.

		Args:
			minimum_level: Nivel mínimo con el que se configura el logger.
		"""
		Logger.setup(self._log_path, minimum_level);
		Logger.debug("debug");
		Logger.info("info");
		Logger.warning("warning");
		Logger.error("error");
		Logger.close();

	def _write_fifty_messages(self, thread_number: int) -> None:
		"""Escribe cincuenta mensajes distintos (para probar la escritura desde varios hilos).

		Args:
			thread_number: Número del hilo, que forma parte del texto de cada mensaje.
		"""
		for message_number in range(50):
			Logger.info(f"hilo {thread_number} mensaje {message_number}");

	def _read_lines(self) -> list[str]:
		"""Lee el fichero de log (ya cerrado el logger) y devuelve sus líneas.

		Returns:
			Las líneas del fichero, sin salto de línea.
		"""
		return self._log_path.read_text(encoding="utf-8").splitlines();

	def _read_messages(self) -> list[str]:
		"""Lee el fichero de log y devuelve solo el texto de cada mensaje, sin fecha ni nivel.

		Returns:
			Los mensajes, en orden.
		"""
		messages: list[str] = [];
		for line in self._read_lines():
			match = re.match(self._LINE_PATTERN, line);
			if match is not None:
				messages.append(line[match.end():]);
			else:
				pass;  # Línea sin formato de mensaje (por ejemplo, de una traza): no cuenta.
		return messages;

	def _count_writer_threads(self) -> int:
		"""Cuenta los hilos escritores del logger que siguen vivos.

		Returns:
			El número de hilos vivos con el nombre del hilo escritor.
		"""
		count = 0;
		for thread in threading.enumerate():
			if thread.name == self._WRITER_THREAD_NAME:
				count += 1;
			else:
				pass;  # Otro hilo: no es del logger.
		return count;

	def _is_writer_thread_alive(self) -> bool:
		"""Indica si hay algún hilo escritor del logger vivo.

		Returns:
			True si hay al menos uno.
		"""
		return self._count_writer_threads() > 0;

	# endregion PRIVATE METHODS

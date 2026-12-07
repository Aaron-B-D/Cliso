from collections.abc import AsyncIterator;


class FakeAsyncByteStream:
	"""Contenido de un fichero recibido por trozos (como el de una subida), para probar el almacenamiento.

	Se puede configurar para que falle a mitad de la lectura.
	"""

	# region CONSTRUCTOR

	def __init__(self, chunks: list[bytes], fail_after_chunks: int | None = None) -> None:
		"""Crea el flujo.

		Args:
			chunks: Trozos que se entregan, en orden.
			fail_after_chunks: Si no es None, tras entregar ese número de trozos lanza un `OSError` en lugar del siguiente.
		"""
		self._chunks: list[bytes] = chunks;
		"""Trozos que se entregan."""

		self._fail_after_chunks: int | None = fail_after_chunks;
		"""Número de trozos tras el cual falla la lectura (None si no falla)."""

		self._position: int = 0;
		"""Posición del siguiente trozo a entregar."""

	# endregion CONSTRUCTOR

	# region PUBLIC METHODS

	def __aiter__(self) -> AsyncIterator[bytes]:
		"""Devuelve el propio flujo como iterador asíncrono, empezando por el primer trozo."""
		self._position = 0;
		return self;

	async def __anext__(self) -> bytes:
		"""Entrega el siguiente trozo.

		Raises:
			OSError: Si se ha configurado el fallo y ya se entregaron los trozos indicados.
			StopAsyncIteration: Cuando no quedan más trozos.
		"""
		if self._fail_after_chunks is not None and self._position >= self._fail_after_chunks:
			raise OSError("Fallo simulado durante la lectura del fichero");
		if self._position >= len(self._chunks):
			raise StopAsyncIteration;
		chunk = self._chunks[self._position];
		self._position += 1;
		return chunk;

	# endregion PUBLIC METHODS

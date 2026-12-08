from typing import cast;


class VisualizationPieceContentReader:
	"""Lee y valida, dato a dato, el JSON guardado de una pieza ya convertido en diccionario.

	Clase estática: no se instancia. Todos los métodos reciben el identificador de la pieza para dar mensajes de error claros.
	"""

	# region PUBLIC STATIC METHODS

	@staticmethod
	def read_bool(piece_id: int, data: dict[str, object], key: str, default: bool | None = None) -> bool:
		"""Lee un dato booleano del JSON de una pieza.

		Args:
			piece_id: Identificador de la pieza, para el mensaje de error.
			data: JSON de la pieza ya convertido en diccionario.
			key: Nombre del dato.
			default: Valor si el dato falta (así se leen piezas guardadas antes de añadirse el dato). Sin él, el dato es obligatorio.

		Returns:
			El booleano.

		Raises:
			ValueError: Si el dato falta (y no hay valor por defecto) o no es un booleano.
		"""
		value = data.get(key);
		result: bool = False;
		if isinstance(value, bool):
			result = value;
		elif key not in data and default is not None:
			result = default;
		else:
			raise ValueError(f"El dato '{key}' de la pieza {piece_id} falta o no es un booleano");
		return result;

	@staticmethod
	def read_text(piece_id: int, data: dict[str, object], key: str, default: str | None = None) -> str:
		"""Lee un dato de texto del JSON de una pieza.

		Args:
			piece_id: Identificador de la pieza, para el mensaje de error.
			data: JSON de la pieza ya convertido en diccionario.
			key: Nombre del dato.
			default: Valor si el dato falta (así se leen piezas guardadas antes de añadirse el dato). Sin él, el dato es obligatorio.

		Returns:
			El texto.

		Raises:
			ValueError: Si el dato falta (y no hay valor por defecto) o no es un texto.
		"""
		value = data.get(key);
		result: str = "";
		if isinstance(value, str):
			result = value;
		elif key not in data and default is not None:
			result = default;
		else:
			raise ValueError(f"El dato '{key}' de la pieza {piece_id} falta o no es un texto");
		return result;

	@staticmethod
	def read_color(piece_id: int, data: dict[str, object], key: str, default: str | None = None) -> str:
		"""Lee un color en hexadecimal (`#RRGGBB`) del JSON de una pieza.

		Args:
			piece_id: Identificador de la pieza, para el mensaje de error.
			data: JSON de la pieza ya convertido en diccionario.
			key: Nombre del dato.
			default: Valor si el dato falta. Sin él, el dato es obligatorio.

		Returns:
			El color.

		Raises:
			ValueError: Si el dato falta (y no hay valor por defecto), no es un texto o no tiene el formato `#RRGGBB`.
		"""
		value = VisualizationPieceContentReader.read_text(piece_id, data, key, default);
		# Siete caracteres: la almohadilla y seis dígitos hexadecimales (al quitar estos de lo que sigue, no queda nada)
		is_valid = len(value) == 7 and value.startswith("#") and value[1:].strip("0123456789abcdefABCDEF") == "";
		if not is_valid:
			raise ValueError(f"El dato '{key}' de la pieza {piece_id} no es un color #RRGGBB: '{value}'");
		return value;

	@staticmethod
	def read_range(
		piece_id: int,
		data: dict[str, object],
		key: str,
		default: float,
		minimum: float,
		maximum: float,
		minimum_included: bool,
	) -> float:
		"""Lee un dato numérico del JSON de una pieza que debe estar entre un mínimo y un máximo (incluido).

		Args:
			piece_id: Identificador de la pieza, para el mensaje de error.
			data: JSON de la pieza ya convertido en diccionario.
			key: Nombre del dato.
			default: Valor si el dato falta.
			minimum: Límite inferior.
			maximum: Límite superior, incluido.
			minimum_included: `True` si el propio mínimo es un valor válido.

		Returns:
			El número.

		Raises:
			ValueError: Si el dato no es un número o está fuera del rango.
		"""
		value = VisualizationPieceContentReader.read_number(piece_id, data, key, default);
		is_valid = value <= maximum and (value >= minimum if minimum_included else value > minimum);
		if not is_valid:
			raise ValueError(f"El dato '{key}' de la pieza {piece_id} está fuera de rango: {value}");
		return value;

	@staticmethod
	def read_choice(piece_id: int, data: dict[str, object], key: str, default: str, allowed: tuple[str, ...]) -> str:
		"""Lee un dato de texto del JSON de una pieza que solo puede tomar unos valores concretos.

		Args:
			piece_id: Identificador de la pieza, para el mensaje de error.
			data: JSON de la pieza ya convertido en diccionario.
			key: Nombre del dato.
			default: Valor si el dato falta.
			allowed: Valores permitidos.

		Returns:
			El texto.

		Raises:
			ValueError: Si el dato no es un texto o no es uno de los valores permitidos.
		"""
		value = VisualizationPieceContentReader.read_text(piece_id, data, key, default);
		if value not in allowed:
			raise ValueError(f"El dato '{key}' de la pieza {piece_id} no tiene un valor permitido: '{value}'");
		return value;

	@staticmethod
	def read_optional_int(piece_id: int, data: dict[str, object], key: str) -> int | None:
		"""Lee un dato entero opcional del JSON de una pieza.

		Args:
			piece_id: Identificador de la pieza, para el mensaje de error.
			data: JSON de la pieza ya convertido en diccionario.
			key: Nombre del dato.

		Returns:
			El entero, o None si el dato es null.

		Raises:
			ValueError: Si el dato no es un entero ni null (si falta, se devuelve None: pieza libre).
		"""
		value = data.get(key);
		result: int | None = None;
		if value is None:
			pass;
		elif isinstance(value, int) and not isinstance(value, bool):
			result = value;
		else:
			raise ValueError(f"El dato '{key}' de la pieza {piece_id} no es un entero");
		return result;

	@staticmethod
	def read_non_negative_int(piece_id: int, data: dict[str, object], key: str, default: int) -> int:
		"""Lee un dato entero igual o mayor que cero del JSON de una pieza.

		Args:
			piece_id: Identificador de la pieza, para el mensaje de error.
			data: JSON de la pieza ya convertido en diccionario.
			key: Nombre del dato.
			default: Valor si el dato falta (así se leen piezas guardadas antes de añadirse el dato).

		Returns:
			El entero.

		Raises:
			ValueError: Si el dato no es un entero o es negativo.
		"""
		value = data.get(key);
		result: int = default;
		if key not in data:
			pass;
		elif isinstance(value, int) and not isinstance(value, bool) and value >= 0:
			result = value;
		else:
			raise ValueError(f"El dato '{key}' de la pieza {piece_id} no es un entero igual o mayor que cero");
		return result;

	@staticmethod
	def read_number(piece_id: int, data: dict[str, object], key: str, default: float | None = None) -> float:
		"""Lee un dato numérico del JSON de una pieza.

		Args:
			piece_id: Identificador de la pieza, para el mensaje de error.
			data: JSON de la pieza ya convertido en diccionario.
			key: Nombre del dato.
			default: Valor si el dato falta (así se leen piezas guardadas antes de añadirse el dato). Sin él, el dato es obligatorio.

		Returns:
			El número.

		Raises:
			ValueError: Si el dato falta (y no hay valor por defecto) o no es un número.
		"""
		value = data.get(key);
		result: float = 0.0;
		if not isinstance(value, bool) and isinstance(value, (int, float)):
			result = float(value);
		elif key not in data and default is not None:
			result = default;
		else:
			raise ValueError(f"El dato '{key}' de la pieza {piece_id} falta o no es un número");
		return result;

	@staticmethod
	def read_object(piece_id: int, data: dict[str, object], key: str) -> dict[str, object]:
		"""Lee un dato que es a su vez un objeto JSON (por ejemplo, un punto o la apariencia).

		Args:
			piece_id: Identificador de la pieza, para el mensaje de error.
			data: JSON de la pieza ya convertido en diccionario.
			key: Nombre del dato.

		Returns:
			El objeto, ya convertido en diccionario.

		Raises:
			ValueError: Si el dato falta o no es un objeto JSON.
		"""
		value = data.get(key);
		if not isinstance(value, dict):
			raise ValueError(f"El dato '{key}' de la pieza {piece_id} falta o no es un objeto JSON");
		return cast(dict[str, object], value);

	@staticmethod
	def read_list(piece_id: int, data: dict[str, object], key: str) -> list[object]:
		"""Lee un dato que es una lista JSON (por ejemplo, los puntos de una multilínea).

		Args:
			piece_id: Identificador de la pieza, para el mensaje de error.
			data: JSON de la pieza ya convertido en diccionario.
			key: Nombre del dato.

		Returns:
			La lista, con sus elementos sin comprobar.

		Raises:
			ValueError: Si el dato falta o no es una lista.
		"""
		value = data.get(key);
		if not isinstance(value, list):
			raise ValueError(f"El dato '{key}' de la pieza {piece_id} falta o no es una lista");
		return cast(list[object], value);

	# endregion PUBLIC STATIC METHODS

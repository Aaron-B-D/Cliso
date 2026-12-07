import unittest;
from datetime import datetime;
from typing import Any;

from app.adapters.outbound.persistence import MySQLUserRepository;
from app.domain.models import UserRole;


class TestMySQLUserRepositoryConversion(unittest.TestCase):
	"""Pruebas de la conversión de filas de MySQL (diccionarios de `DictCursor`) a usuarios de dominio."""

	def test_row_is_converted_field_by_field(self) -> None:
		"""Cada columna de la fila llega a su campo del usuario, y el rol se convierte en el enumerado."""
		creation = datetime(2025, 3, 4, 5, 6, 7);
		update = datetime(2025, 4, 5, 6, 7, 8);
		row = self._row(role="ADMIN", creation_date=creation, update_date=update);
		user = MySQLUserRepository._to_user(row);  # pyright: ignore[reportPrivateUsage]
		self.assertEqual(7, user.id);
		self.assertEqual("ana", user.nick);
		self.assertEqual("Ana", user.name);
		self.assertEqual("Pérez", user.surname);
		self.assertEqual("hash", user.password);
		self.assertEqual(UserRole.ADMIN, user.role);
		self.assertEqual(creation, user.creation_date);
		self.assertEqual(update, user.update_date);

	def test_tinyint_active_becomes_bool(self) -> None:
		"""MySQL devuelve BOOLEAN como entero 0 o 1: el usuario lleva True o False de verdad."""
		active = MySQLUserRepository._to_user(self._row(active=1));  # pyright: ignore[reportPrivateUsage]
		inactive = MySQLUserRepository._to_user(self._row(active=0));  # pyright: ignore[reportPrivateUsage]
		self.assertIs(True, active.active);
		self.assertIs(False, inactive.active);

	def test_null_update_date_stays_none(self) -> None:
		"""Un `update_date` NULL (None en Python) llega como None."""
		user = MySQLUserRepository._to_user(self._row(update_date=None));  # pyright: ignore[reportPrivateUsage]
		self.assertIsNone(user.update_date);

	def test_every_role_is_accepted(self) -> None:
		"""Los tres roles guardados en la base de datos se convierten."""
		for role in UserRole:
			user = MySQLUserRepository._to_user(self._row(role=role.value));  # pyright: ignore[reportPrivateUsage]
			self.assertEqual(role, user.role);

	def test_invalid_role_raises_value_error(self) -> None:
		"""Un rol desconocido lanza ValueError (el repositorio lo traduce a PersistenceError)."""
		with self.assertRaises(ValueError):
			MySQLUserRepository._to_user(self._row(role="SUPERMAN"));  # pyright: ignore[reportPrivateUsage]

	def test_missing_column_raises_key_error(self) -> None:
		"""Una fila sin alguna columna esperada falla en voz alta, no con un valor por defecto."""
		row = self._row();
		del row["nick"];
		with self.assertRaises(KeyError):
			MySQLUserRepository._to_user(row);  # pyright: ignore[reportPrivateUsage]

	@staticmethod
	def _row(
		role: str = "OPERATOR",
		active: int = 1,
		creation_date: datetime = datetime(2025, 1, 1, 10, 0, 0),
		update_date: datetime | None = None,
	) -> dict[str, Any]:
		"""Crea una fila de la tabla `user` como la entrega `DictCursor`.

		Args:
			role: Texto del rol.
			active: 1 o 0, como devuelve MySQL para BOOLEAN.
			creation_date: Fecha de creación.
			update_date: Fecha de modificación (None si es NULL).

		Returns:
			La fila, como diccionario por nombre de columna.
		"""
		return {
			"id": 7,
			"nick": "ana",
			"name": "Ana",
			"surname": "Pérez",
			"password": "hash",
			"role": role,
			"active": active,
			"creation_date": creation_date,
			"update_date": update_date,
		};

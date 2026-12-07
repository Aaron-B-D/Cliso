import unittest;
from datetime import datetime;

from app.domain.models import Session, UserRole;


class TestSession(unittest.TestCase):
	"""Pruebas de la sesión en memoria de un usuario."""

	def test_dates_default_to_now(self) -> None:
		"""Las fechas de creación y último acceso se rellenan con el momento de creación."""
		before = datetime.now();
		session = Session(token="t", user_id=1, nick="ana", role=UserRole.ADMIN, ip_address="127.0.0.1");
		after = datetime.now();

		self.assertTrue(before <= session.creation_date <= after);
		self.assertTrue(before <= session.last_access_date <= after);

	def test_given_dates_are_kept(self) -> None:
		"""Si se indican las fechas se respetan."""
		created = datetime(2020, 1, 1, 10, 0, 0);
		accessed = datetime(2020, 1, 1, 11, 0, 0);

		session = Session(
			token="t", user_id=1, nick="ana", role=UserRole.VIEWER, ip_address="::1",
			creation_date=created, last_access_date=accessed,
		);

		self.assertEqual(session.creation_date, created);
		self.assertEqual(session.last_access_date, accessed);

	def test_last_access_date_can_be_updated_without_touching_creation(self) -> None:
		"""Actualizar el último acceso no cambia la fecha de creación."""
		created = datetime(2020, 1, 1, 10, 0, 0);
		session = Session(
			token="t", user_id=1, nick="ana", role=UserRole.OPERATOR, ip_address="::1",
			creation_date=created, last_access_date=created,
		);

		session.last_access_date = datetime(2020, 1, 1, 12, 0, 0);

		self.assertEqual(session.creation_date, created);
		self.assertEqual(session.last_access_date, datetime(2020, 1, 1, 12, 0, 0));

	def test_keeps_identity_data(self) -> None:
		"""La sesión conserva usuario, alias, rol e IP con los que se abrió."""
		session = Session(token="abc", user_id=7, nick="luis", role=UserRole.OPERATOR, ip_address="10.0.0.5");

		self.assertEqual(session.token, "abc");
		self.assertEqual(session.user_id, 7);
		self.assertEqual(session.nick, "luis");
		self.assertEqual(session.role, UserRole.OPERATOR);
		self.assertEqual(session.ip_address, "10.0.0.5");


if __name__ == "__main__":
	unittest.main();

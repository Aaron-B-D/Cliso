import unittest;

from app.domain.models import PasswordRequirement;
from app.utils import PasswordUtils;


class TestPasswordUtils(unittest.TestCase):
	"""Pruebas de PasswordUtils: hash, verificación y requisitos mínimos de las contraseñas."""

	_PASSWORD = "Abcdef1!";
	"""Contraseña válida que se usa en las pruebas."""

	# region hash

	def test_hash_has_expected_format(self) -> None:
		"""El hash tiene seis partes separadas por '$' y empieza por el algoritmo."""
		stored_hash = PasswordUtils.hash(self._PASSWORD);
		parts = stored_hash.split("$");
		self.assertEqual(6, len(parts));
		self.assertEqual("scrypt", parts[0]);
		self.assertEqual("16384", parts[1]);
		self.assertEqual("8", parts[2]);
		self.assertEqual("1", parts[3]);
		self.assertEqual(32, len(parts[4]));
		self.assertEqual(64, len(parts[5]));

	def test_hash_does_not_contain_plain_password(self) -> None:
		"""El hash no deja la contraseña en texto plano."""
		stored_hash = PasswordUtils.hash(self._PASSWORD);
		self.assertNotIn(self._PASSWORD, stored_hash);

	def test_hash_of_same_password_differs_because_of_salt(self) -> None:
		"""Dos hashes de la misma contraseña son distintos (sal aleatoria), pero ambos verifican."""
		first = PasswordUtils.hash(self._PASSWORD);
		second = PasswordUtils.hash(self._PASSWORD);
		self.assertNotEqual(first, second);
		self.assertTrue(PasswordUtils.verify(self._PASSWORD, first));
		self.assertTrue(PasswordUtils.verify(self._PASSWORD, second));

	# endregion hash

	# region verify

	def test_verify_correct_password_returns_true(self) -> None:
		"""La contraseña original verifica contra su hash."""
		stored_hash = PasswordUtils.hash(self._PASSWORD);
		self.assertTrue(PasswordUtils.verify(self._PASSWORD, stored_hash));

	def test_verify_wrong_password_returns_false(self) -> None:
		"""Una contraseña distinta, o con otra capitalización, no verifica."""
		stored_hash = PasswordUtils.hash(self._PASSWORD);
		self.assertFalse(PasswordUtils.verify("abcdef1!", stored_hash));
		self.assertFalse(PasswordUtils.verify("", stored_hash));

	def test_verify_unicode_password(self) -> None:
		"""Las contraseñas con caracteres no ASCII se hashean y verifican bien."""
		password = "Contraseña-ñ-€-1";
		stored_hash = PasswordUtils.hash(password);
		self.assertTrue(PasswordUtils.verify(password, stored_hash));

	def test_verify_empty_hash_returns_false(self) -> None:
		"""Un hash vacío no verifica y no lanza excepción."""
		self.assertFalse(PasswordUtils.verify(self._PASSWORD, ""));

	def test_verify_wrong_number_of_parts_returns_false(self) -> None:
		"""Un hash con un número de partes incorrecto no verifica."""
		self.assertFalse(PasswordUtils.verify(self._PASSWORD, "scrypt$16384$8$1$aabb"));
		self.assertFalse(PasswordUtils.verify(self._PASSWORD, "scrypt$16384$8$1$aabb$ccdd$eeff"));

	def test_verify_other_algorithm_returns_false(self) -> None:
		"""Un hash de otro algoritmo no verifica."""
		self.assertFalse(PasswordUtils.verify(self._PASSWORD, "bcrypt$16384$8$1$aabb$ccdd"));

	def test_verify_corrupted_parameters_returns_false(self) -> None:
		"""Parámetros no numéricos o inválidos para scrypt dan False, no una excepción."""
		self.assertFalse(PasswordUtils.verify(self._PASSWORD, "scrypt$abc$8$1$aabb$ccdd"));
		self.assertFalse(PasswordUtils.verify(self._PASSWORD, "scrypt$3$8$1$aabb$ccdd"));

	def test_verify_corrupted_hexadecimal_returns_false(self) -> None:
		"""Una sal o un hash que no son hexadecimal dan False, no una excepción."""
		self.assertFalse(PasswordUtils.verify(self._PASSWORD, "scrypt$16384$8$1$zzzz$ccdd"));
		self.assertFalse(PasswordUtils.verify(self._PASSWORD, "scrypt$16384$8$1$aabb$zzzz"));

	def test_verify_tampered_hash_returns_false(self) -> None:
		"""Si se altera un carácter del hash calculado, la contraseña ya no verifica."""
		stored_hash = PasswordUtils.hash(self._PASSWORD);
		last_character = stored_hash[-1];
		replacement = "0";
		if last_character == "0":
			replacement = "1";
		else:
			pass;
		tampered = stored_hash[:-1] + replacement;
		self.assertFalse(PasswordUtils.verify(self._PASSWORD, tampered));

	# endregion verify

	# region check_requirements

	def test_check_requirements_valid_password_returns_empty_list(self) -> None:
		"""Una contraseña que cumple todo devuelve una lista vacía."""
		self.assertEqual([], PasswordUtils.check_requirements(self._PASSWORD));

	def test_check_requirements_too_short(self) -> None:
		"""Con 7 caracteres falla solo la longitud; con 8 la cumple."""
		self.assertEqual([PasswordRequirement.MIN_LENGTH], PasswordUtils.check_requirements("Abcde1!"));
		self.assertEqual([], PasswordUtils.check_requirements("Abcdef1!"));

	def test_check_requirements_missing_uppercase(self) -> None:
		"""Sin mayúscula falla solo UPPERCASE."""
		self.assertEqual([PasswordRequirement.UPPERCASE], PasswordUtils.check_requirements("abcdef1!"));

	def test_check_requirements_missing_lowercase(self) -> None:
		"""Sin minúscula falla solo LOWERCASE."""
		self.assertEqual([PasswordRequirement.LOWERCASE], PasswordUtils.check_requirements("ABCDEF1!"));

	def test_check_requirements_missing_digit(self) -> None:
		"""Sin número falla solo DIGIT."""
		self.assertEqual([PasswordRequirement.DIGIT], PasswordUtils.check_requirements("Abcdefg!"));

	def test_check_requirements_missing_symbol(self) -> None:
		"""Sin símbolo falla solo SYMBOL."""
		self.assertEqual([PasswordRequirement.SYMBOL], PasswordUtils.check_requirements("Abcdefg1"));

	def test_check_requirements_space_counts_as_symbol(self) -> None:
		"""El espacio no es alfanumérico, así que cuenta como símbolo."""
		self.assertEqual([], PasswordUtils.check_requirements("Abcdef 1"));

	def test_check_requirements_empty_password_fails_everything_in_order(self) -> None:
		"""Una contraseña vacía incumple los cinco requisitos, en el orden de comprobación."""
		expected = [
			PasswordRequirement.MIN_LENGTH,
			PasswordRequirement.UPPERCASE,
			PasswordRequirement.LOWERCASE,
			PasswordRequirement.DIGIT,
			PasswordRequirement.SYMBOL,
		];
		self.assertEqual(expected, PasswordUtils.check_requirements(""));

	def test_check_requirements_reports_several_failures(self) -> None:
		"""Una contraseña solo de minúsculas cortas incumple varios requisitos a la vez."""
		expected = [
			PasswordRequirement.MIN_LENGTH,
			PasswordRequirement.UPPERCASE,
			PasswordRequirement.DIGIT,
			PasswordRequirement.SYMBOL,
		];
		self.assertEqual(expected, PasswordUtils.check_requirements("abc"));

	def test_check_requirements_non_ascii_letters_count(self) -> None:
		"""Las mayúsculas y minúsculas con acento o eñe también cuentan como letras."""
		self.assertEqual([], PasswordUtils.check_requirements("Ñandú123!"));

	# endregion check_requirements

import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { UserRole } from 'src/app/shared/definitions/user.definitions';
import { User } from 'src/app/shared/models/user/user.models';

describe('User', () => {
	it('guarda cada dato en su propiedad', () => {
		const user: User = new User(3, 'ana', 'Ana', 'Pérez', UserRole.OPERATOR, true);

		expect(user.Id).toBe(3);
		expect(user.Nick).toBe('ana');
		expect(user.Name).toBe('Ana');
		expect(user.Surname).toBe('Pérez');
		expect(user.Role).toBe(UserRole.OPERATOR);
		expect(user.Active).toBeTrue();
	});

	it('admite un usuario sin guardar (identificador sin definir) e inactivo', () => {
		const user: User = new User(ID_NUMERIC_UNDEFINED, 'luis', 'Luis', 'Gómez', UserRole.VIEWER, false);

		expect(user.Id).toBe(ID_NUMERIC_UNDEFINED);
		expect(user.Active).toBeFalse();
	});
});

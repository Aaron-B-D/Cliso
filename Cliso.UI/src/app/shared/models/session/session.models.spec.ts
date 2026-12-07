import { Permission, UserRole } from 'src/app/shared/definitions/user.definitions';
import { Session } from 'src/app/shared/models/session/session.models';

describe('Session', () => {
	it('guarda cada dato en su propiedad', () => {
		const permissions: Permission[] = [Permission.BIM_MODELS_READ, Permission.USERS_MANAGE];
		const session: Session = new Session(7, 'admin', UserRole.ADMIN, permissions);

		expect(session.UserId).toBe(7);
		expect(session.Nick).toBe('admin');
		expect(session.Role).toBe(UserRole.ADMIN);
		expect(session.Permissions).toEqual(permissions);
	});

	it('admite una sesión sin permisos', () => {
		const session: Session = new Session(1, 'invitado', UserRole.VIEWER, []);

		expect(session.Permissions.length).toBe(0);
	});
});

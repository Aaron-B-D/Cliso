import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { Permission, UserRole } from 'src/app/shared/definitions/user.definitions';
import { Session } from 'src/app/shared/models/session/session.models';
import { LoggedUserManager } from 'src/app/shared/utils/session/loggedUserManager.utils';
import { SessionManager } from 'src/app/shared/utils/session/sessionManager.utils';

// Los managers son estáticos: cada prueba deja el estado limpio para no afectar a las demás.
describe('SessionManager', () => {
	beforeEach(() => {
		SessionManager.SetCurrentSession(null);
		SessionManager.TakeExpirationNotice();
	});

	afterEach(() => {
		SessionManager.SetCurrentSession(null);
		SessionManager.TakeExpirationNotice();
	});

	it('no tiene sesión al empezar', () => {
		expect(SessionManager.GetCurrentSession()).toBeNull();
	});

	it('guarda y devuelve la sesión actual', () => {
		const session: Session = new Session(1, 'ana', UserRole.ADMIN, []);

		SessionManager.SetCurrentSession(session);

		expect(SessionManager.GetCurrentSession()).toBe(session);
	});

	it('SetCurrentSession(null) cierra la sesión sin marcar una caducidad', () => {
		SessionManager.SetCurrentSession(new Session(1, 'ana', UserRole.ADMIN, []));

		SessionManager.SetCurrentSession(null);

		expect(SessionManager.GetCurrentSession()).toBeNull();
		expect(SessionManager.TakeExpirationNotice()).toBeFalse();
	});

	it('ExpireSession borra la sesión y deja un aviso de caducidad', () => {
		SessionManager.SetCurrentSession(new Session(1, 'ana', UserRole.ADMIN, []));

		SessionManager.ExpireSession();

		expect(SessionManager.GetCurrentSession()).toBeNull();
		expect(SessionManager.TakeExpirationNotice()).toBeTrue();
	});

	it('el aviso de caducidad solo se entrega una vez', () => {
		SessionManager.ExpireSession();

		expect(SessionManager.TakeExpirationNotice()).toBeTrue();
		expect(SessionManager.TakeExpirationNotice()).toBeFalse();
	});

	it('ExpireSession sin sesión previa también deja el aviso', () => {
		SessionManager.ExpireSession();

		expect(SessionManager.TakeExpirationNotice()).toBeTrue();
	});

	it('abrir una sesión nueva no borra un aviso pendiente', () => {
		SessionManager.ExpireSession();

		SessionManager.SetCurrentSession(new Session(2, 'luis', UserRole.VIEWER, []));

		expect(SessionManager.TakeExpirationNotice()).toBeTrue();
	});
});

describe('LoggedUserManager', () => {
	beforeEach(() => {
		SessionManager.SetCurrentSession(null);
	});

	afterEach(() => {
		SessionManager.SetCurrentSession(null);
	});

	describe('sin sesión', () => {
		it('devuelve el nick y el identificador sin definir', () => {
			expect(LoggedUserManager.GetNick()).toBe(STRING_UNDEFINED);
			expect(LoggedUserManager.GetUserId()).toBe(ID_NUMERIC_UNDEFINED);
		});

		it('no tiene ningún permiso', () => {
			expect(LoggedUserManager.HasPermission(Permission.BIM_MODELS_READ)).toBeFalse();
		});
	});

	describe('con sesión', () => {
		beforeEach(() => {
			SessionManager.SetCurrentSession(
				new Session(5, 'ana', UserRole.OPERATOR, [Permission.BIM_MODELS_READ, Permission.BIM_MODELS_EDIT])
			);
		});

		it('devuelve el nick y el identificador de la sesión', () => {
			expect(LoggedUserManager.GetNick()).toBe('ana');
			expect(LoggedUserManager.GetUserId()).toBe(5);
		});

		it('HasPermission es true solo para los permisos de la sesión', () => {
			expect(LoggedUserManager.HasPermission(Permission.BIM_MODELS_EDIT)).toBeTrue();
			expect(LoggedUserManager.HasPermission(Permission.USERS_MANAGE)).toBeFalse();
		});

		it('refleja el cambio al caducar la sesión', () => {
			SessionManager.ExpireSession();
			SessionManager.TakeExpirationNotice();

			expect(LoggedUserManager.GetNick()).toBe(STRING_UNDEFINED);
			expect(LoggedUserManager.HasPermission(Permission.BIM_MODELS_READ)).toBeFalse();
		});
	});

	it('una sesión sin permisos no autoriza nada', () => {
		SessionManager.SetCurrentSession(new Session(1, 'x', UserRole.VIEWER, []));

		expect(LoggedUserManager.HasPermission(Permission.BIM_MODELS_READ)).toBeFalse();
	});
});

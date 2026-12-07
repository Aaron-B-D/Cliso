import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';

import { AuthGuard } from 'src/app/core/guards/authGuard.guard';
import { UserRole } from 'src/app/shared/definitions/user.definitions';
import { Session } from 'src/app/shared/models/session/session.models';
import { SessionManager } from 'src/app/shared/utils/session/sessionManager.utils';

describe('AuthGuard', () => {
	function runGuard(): boolean | UrlTree {
		return TestBed.runInInjectionContext(
			(): boolean | UrlTree => AuthGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as boolean | UrlTree
		);
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
		SessionManager.SetCurrentSession(null);
	});

	afterEach(() => {
		SessionManager.SetCurrentSession(null);
	});

	it('con sesión abierta deja pasar', () => {
		SessionManager.SetCurrentSession(new Session(1, 'ana', UserRole.VIEWER, []));

		expect(runGuard()).toBeTrue();
	});

	it('sin sesión redirige al inicio de sesión', () => {
		const result: boolean | UrlTree = runGuard();

		expect(result instanceof UrlTree).toBeTrue();
		expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/login');
	});
});

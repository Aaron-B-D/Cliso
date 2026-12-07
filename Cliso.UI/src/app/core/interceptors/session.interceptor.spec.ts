import {
	HTTP_INTERCEPTORS,
	HttpClient,
	HttpErrorResponse,
	HttpStatusCode,
	provideHttpClient,
	withInterceptorsFromDi
} from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';

import { SessionInterceptor } from 'src/app/core/interceptors/session.interceptor';
import { UserRole } from 'src/app/shared/definitions/user.definitions';
import { Session } from 'src/app/shared/models/session/session.models';
import { SessionManager } from 'src/app/shared/utils/session/sessionManager.utils';
import { Environment } from 'src/environments/environment';

describe('SessionInterceptor', () => {
	// Los espías se crean una vez y se reinician en cada prueba; el cliente y el controlador se piden al TestBed ya configurado
	const dialog: jasmine.SpyObj<MatDialog> = jasmine.createSpyObj<MatDialog>('MatDialog', ['closeAll']);
	const router: jasmine.SpyObj<Router> = jasmine.createSpyObj<Router>('Router', ['navigateByUrl']);

	function getController(): HttpTestingController {
		return TestBed.inject(HttpTestingController);
	}

	function getHttp(): HttpClient {
		return TestBed.inject(HttpClient);
	}

	function sendAndFail(url: string, status: number): HttpErrorResponse | null {
		let failure: HttpErrorResponse | null = null;

		getHttp()
			.get(url)
			.subscribe({
				error: (error: HttpErrorResponse): void => {
					failure = error;
				}
			});
		getController().expectOne(url).flush(null, { status: status, statusText: 'x' });

		return failure;
	}

	beforeEach(() => {
		dialog.closeAll.calls.reset();
		router.navigateByUrl.calls.reset();
		router.navigateByUrl.and.returnValue(Promise.resolve(true));
		SessionManager.SetCurrentSession(null);
		SessionManager.TakeExpirationNotice();

		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(withInterceptorsFromDi()),
				provideHttpClientTesting(),
				{ provide: HTTP_INTERCEPTORS, useClass: SessionInterceptor, multi: true },
				{ provide: MatDialog, useValue: dialog },
				{ provide: Router, useValue: router }
			]
		});
	});

	afterEach(() => {
		getController().verify();
		SessionManager.SetCurrentSession(null);
		SessionManager.TakeExpirationNotice();
	});

	it('envía la cookie (withCredentials) solo en las llamadas al API', () => {
		getHttp().get(`${Environment.API_URL}/users`).subscribe();
		getHttp().get('https://otro.example/dato').subscribe();

		const apiRequest: TestRequest = getController().expectOne(`${Environment.API_URL}/users`);
		const otherRequest: TestRequest = getController().expectOne('https://otro.example/dato');

		expect(apiRequest.request.withCredentials).toBeTrue();
		expect(otherRequest.request.withCredentials).toBeFalse();

		apiRequest.flush(null);
		otherRequest.flush(null);
	});

	it('un 401 del API con sesión abierta la caduca, cierra los diálogos, va al inicio de sesión y relanza el error', () => {
		SessionManager.SetCurrentSession(new Session(1, 'ana', UserRole.ADMIN, []));

		const failure: HttpErrorResponse | null = sendAndFail(`${Environment.API_URL}/users`, HttpStatusCode.Unauthorized);

		expect(failure?.status).toBe(HttpStatusCode.Unauthorized);
		expect(SessionManager.GetCurrentSession()).toBeNull();
		expect(SessionManager.TakeExpirationNotice()).toBeTrue();
		expect(dialog.closeAll).toHaveBeenCalled();
		expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
	});

	it('un 401 sin sesión abierta no hace nada salvo relanzar el error', () => {
		const failure: HttpErrorResponse | null = sendAndFail(`${Environment.API_URL}/auth/login`, HttpStatusCode.Unauthorized);

		expect(failure?.status).toBe(HttpStatusCode.Unauthorized);
		expect(SessionManager.TakeExpirationNotice()).toBeFalse();
		expect(dialog.closeAll).not.toHaveBeenCalled();
		expect(router.navigateByUrl).not.toHaveBeenCalled();
	});

	it('otros errores del API no caducan la sesión', () => {
		SessionManager.SetCurrentSession(new Session(1, 'ana', UserRole.ADMIN, []));

		const failure: HttpErrorResponse | null = sendAndFail(`${Environment.API_URL}/users`, HttpStatusCode.Forbidden);

		expect(failure?.status).toBe(HttpStatusCode.Forbidden);
		expect(SessionManager.GetCurrentSession()).not.toBeNull();
		expect(router.navigateByUrl).not.toHaveBeenCalled();
	});

	it('un 401 de otra dirección no caduca la sesión', () => {
		SessionManager.SetCurrentSession(new Session(1, 'ana', UserRole.ADMIN, []));

		sendAndFail('https://otro.example/dato', HttpStatusCode.Unauthorized);

		expect(SessionManager.GetCurrentSession()).not.toBeNull();
		expect(router.navigateByUrl).not.toHaveBeenCalled();
	});
});

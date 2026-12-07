import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { LoginDto, SessionDto } from 'src/app/shared/definitions/dtos.definitions';
import { Permission, UserRole } from 'src/app/shared/definitions/user.definitions';
import { Session } from 'src/app/shared/models/session/session.models';
import { AuthDataAccessService } from 'src/app/shared/services/authDataAccess.service';

const API_URL: string = '/api';

function createDto(): SessionDto {
	return { user_id: 3, nick: 'ana', role: 'ADMIN', permissions: [Permission.BIM_MODELS_READ] };
}

describe('AuthDataAccessService', () => {
	// El servicio y el controlador se piden al TestBed ya configurado en beforeEach
	function createService(): AuthDataAccessService {
		return new AuthDataAccessService(TestBed.inject(HttpClient), API_URL);
	}

	function getHttp(): HttpTestingController {
		return TestBed.inject(HttpTestingController);
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
	});

	afterEach(() => {
		getHttp().verify();
	});

	it('GetSession hace GET a /auth/me y devuelve la sesión como modelo', () => {
		const service: AuthDataAccessService = createService();
		let received: Session | null = null as Session | null;

		service.GetSession().subscribe((session: Session): void => {
			received = session;
		});

		const request: TestRequest = getHttp().expectOne(`${API_URL}/auth/me`);

		expect(request.request.method).toBe('GET');

		request.flush(createDto());

		expect(received instanceof Session).toBeTrue();
		expect(received?.UserId).toBe(3);
		expect(received?.Role).toBe(UserRole.ADMIN);
		expect(received?.Permissions).toEqual([Permission.BIM_MODELS_READ]);
	});

	it('Login hace POST a /auth/login con el DTO de acceso y devuelve la sesión como modelo', () => {
		const service: AuthDataAccessService = createService();
		let received: Session | null = null as Session | null;

		service.Login('ana', 'secreto').subscribe((session: Session): void => {
			received = session;
		});

		const request: TestRequest = getHttp().expectOne(`${API_URL}/auth/login`);

		expect(request.request.method).toBe('POST');
		expect(request.request.body as LoginDto).toEqual({ nick: 'ana', password: 'secreto' });

		request.flush(createDto());

		expect(received instanceof Session).toBeTrue();
	});

	it('Logout hace POST a /auth/logout sin cuerpo', () => {
		createService().Logout().subscribe();

		const request: TestRequest = getHttp().expectOne(`${API_URL}/auth/logout`);

		expect(request.request.method).toBe('POST');
		expect(request.request.body).toBeNull();

		request.flush(null);
	});
});

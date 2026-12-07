import { HttpClient, HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { UserCreationDto, UserDto, UserModificationDto } from 'src/app/shared/definitions/dtos.definitions';
import { PasswordRequirement, UserRole } from 'src/app/shared/definitions/user.definitions';
import { User } from 'src/app/shared/models/user/user.models';
import { UserDataAccessService } from 'src/app/shared/services/userDataAccess.service';

const API_URL: string = '/api';

function createDto(id: number): UserDto {
	return { id: id, nick: 'ana', name: 'Ana', surname: 'Pérez', role: 'OPERATOR', active: true };
}

describe('UserDataAccessService', () => {
	// El servicio y el controlador se piden al TestBed ya configurado en beforeEach
	function createService(): UserDataAccessService {
		return new UserDataAccessService(TestBed.inject(HttpClient), API_URL);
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

	it('Add hace POST a /users con el DTO de creación (sin id, con contraseña) y devuelve el usuario', () => {
		const service: UserDataAccessService = createService();
		let received: User | null = null as User | null;

		service.Add(new User(-1, 'ana', 'Ana', 'Pérez', UserRole.OPERATOR, true), 'secreto').subscribe((user: User): void => {
			received = user;
		});

		const request: TestRequest = getHttp().expectOne(`${API_URL}/users`);
		const body: UserCreationDto = request.request.body as UserCreationDto;

		expect(request.request.method).toBe('POST');
		expect(body).toEqual({ nick: 'ana', name: 'Ana', surname: 'Pérez', role: 'OPERATOR', password: 'secreto' });

		request.flush(createDto(4));

		expect(received instanceof User).toBeTrue();
		expect(received?.Role).toBe(UserRole.OPERATOR);
	});

	it('Delete hace DELETE con el parámetro force', () => {
		createService().Delete(2, false).subscribe();

		const request: TestRequest = getHttp().expectOne(`${API_URL}/users/2?force=false`);

		expect(request.request.method).toBe('DELETE');

		request.flush(null);
	});

	it('GetAll hace GET a /users y devuelve usuarios', () => {
		const service: UserDataAccessService = createService();
		let received: User[] = [];

		service.GetAll().subscribe((users: User[]): void => {
			received = users;
		});

		const request: TestRequest = getHttp().expectOne(`${API_URL}/users`);

		expect(request.request.method).toBe('GET');

		request.flush([createDto(1), createDto(2)]);

		expect(received.length).toBe(2);
		expect(received[0] instanceof User).toBeTrue();
	});

	it('Update hace PUT a /users/{id} con el DTO de modificación y devuelve el usuario', () => {
		const service: UserDataAccessService = createService();
		let received: User | null = null as User | null;

		service.Update(6, new User(6, 'ana', 'Ana', 'Pérez', UserRole.ADMIN, true), null).subscribe((user: User): void => {
			received = user;
		});

		const request: TestRequest = getHttp().expectOne(`${API_URL}/users/6`);
		const body: UserModificationDto = request.request.body as UserModificationDto;

		expect(request.request.method).toBe('PUT');
		expect(body).toEqual({ nick: 'ana', name: 'Ana', surname: 'Pérez', role: 'ADMIN', password: null });

		request.flush(createDto(6));

		expect(received instanceof User).toBeTrue();
	});

	it('GetPasswordRequirements devuelve los requisitos de un 400 con requirements', () => {
		const service: UserDataAccessService = createService();
		const error: HttpErrorResponse = new HttpErrorResponse({ status: 400, error: { requirements: ['DIGIT', 'SYMBOL'] } });

		expect(service.GetPasswordRequirements(error).Unmet).toEqual([PasswordRequirement.DIGIT, PasswordRequirement.SYMBOL]);
	});

	it('GetPasswordRequirements devuelve vacío si no es un 400 o no es un HttpErrorResponse', () => {
		const service: UserDataAccessService = createService();
		const conflict: HttpErrorResponse = new HttpErrorResponse({ status: 409, error: { requirements: ['DIGIT'] } });

		expect(service.GetPasswordRequirements(conflict).Unmet).toEqual([]);
		expect(service.GetPasswordRequirements(new Error('fallo')).Unmet).toEqual([]);
	});
});

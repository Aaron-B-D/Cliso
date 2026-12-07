import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ServerHealthCode, ServerHealthStatus } from 'src/app/shared/definitions/serverHealth.definitions';
import { ServerHealth } from 'src/app/shared/models/serverHealth/serverHealth.models';
import { ServerHealthDataAccessService } from 'src/app/shared/services/serverHealthDataAccess.service';

const API_URL: string = '/api';

describe('ServerHealthDataAccessService', () => {
	function createService(): ServerHealthDataAccessService {
		return new ServerHealthDataAccessService(TestBed.inject(HttpClient), API_URL);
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

	it('GetHealth hace GET a /health y devuelve el resultado como modelo saludable con el código OK', () => {
		let received: ServerHealth | null = null as ServerHealth | null;

		createService()
			.GetHealth()
			.subscribe((health: ServerHealth): void => {
				received = health;
			});

		const request: TestRequest = getHttp().expectOne(`${API_URL}/health`);

		expect(request.request.method).toBe('GET');

		request.flush({ code: 'OK' });

		expect(received instanceof ServerHealth).toBeTrue();
		expect(received?.Code).toBe(ServerHealthCode.OK);
		expect(received?.Status).toBe(ServerHealthStatus.HEALTHY);
	});

	it('GetHealth devuelve el estado con problemas con cualquier código que no sea OK', () => {
		let received: ServerHealth | null = null as ServerHealth | null;

		createService()
			.GetHealth()
			.subscribe((health: ServerHealth): void => {
				received = health;
			});

		getHttp().expectOne(`${API_URL}/health`).flush({ code: 'DATABASE_SLOW' });

		expect(received?.Code).toBe(ServerHealthCode.DATABASE_SLOW);
		expect(received?.Status).toBe(ServerHealthStatus.UNHEALTHY);
	});

	it('GetHealth falla si el código no es de uno conocido', () => {
		let failed: boolean = false;

		createService()
			.GetHealth()
			.subscribe({
				error: (): void => {
					failed = true;
				}
			});

		getHttp().expectOne(`${API_URL}/health`).flush({ code: 'INVENTADO' });

		expect(failed).toBeTrue();
	});
});

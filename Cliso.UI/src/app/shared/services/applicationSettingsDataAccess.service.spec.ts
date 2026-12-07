import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ApplicationSettingsParameter } from 'src/app/shared/definitions/applicationSettings.definitions';
import { ApplicationParameterDto, ApplicationParameterModificationDto } from 'src/app/shared/definitions/dtos.definitions';
import { ApplicationSettingsParameterBase } from 'src/app/shared/models/applicationSettings/applicationSettingsParameterBase.models';
import { LanguageSettingsParameter } from 'src/app/shared/models/applicationSettings/languageSettingsParameter.models';
import { ApplicationSettingsDataAccessService } from 'src/app/shared/services/applicationSettingsDataAccess.service';

const API_URL: string = '/api';

function createDto(type: string): ApplicationParameterDto {
	return { type: type, default_value: 'es-ES', value: 'gl-ES' };
}

describe('ApplicationSettingsDataAccessService', () => {
	// El servicio y el controlador se piden al TestBed ya configurado en beforeEach
	function createService(): ApplicationSettingsDataAccessService {
		return new ApplicationSettingsDataAccessService(TestBed.inject(HttpClient), API_URL);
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

	it('GetAll hace GET a /application-parameters y devuelve modelos de parámetro', () => {
		const service: ApplicationSettingsDataAccessService = createService();
		let received: ApplicationSettingsParameterBase[] = [];

		service.GetAll().subscribe((parameters: ApplicationSettingsParameterBase[]): void => {
			received = parameters;
		});

		const request: TestRequest = getHttp().expectOne(`${API_URL}/application-parameters`);

		expect(request.request.method).toBe('GET');

		request.flush({ parameters: [createDto('LANGUAGE')] });

		expect(received.length).toBe(1);
		expect(received[0] instanceof LanguageSettingsParameter).toBeTrue();
		expect(received[0].Value).toBe('gl-ES');
	});

	it('Update hace PUT a /application-parameters/{parámetro} con el DTO de modificación y devuelve el modelo', () => {
		const service: ApplicationSettingsDataAccessService = createService();
		let received: ApplicationSettingsParameterBase | null = null as ApplicationSettingsParameterBase | null;

		service
			.Update(ApplicationSettingsParameter.LANGUAGE, 'gl-ES')
			.subscribe((parameter: ApplicationSettingsParameterBase): void => {
				received = parameter;
			});

		const request: TestRequest = getHttp().expectOne(`${API_URL}/application-parameters/LANGUAGE`);

		expect(request.request.method).toBe('PUT');
		expect(request.request.body as ApplicationParameterModificationDto).toEqual({ value: 'gl-ES' });

		request.flush(createDto('LANGUAGE'));

		expect(received instanceof LanguageSettingsParameter).toBeTrue();
	});

	it('Update falla si el API devuelve un parámetro desconocido', () => {
		spyOn(console, 'warn');

		const service: ApplicationSettingsDataAccessService = createService();
		let failure: Error | null = null as Error | null;

		service.Update(ApplicationSettingsParameter.LANGUAGE, 'x').subscribe({
			error: (error: Error): void => {
				failure = error;
			}
		});

		getHttp().expectOne(`${API_URL}/application-parameters/LANGUAGE`).flush(createDto('NO_EXISTE'));

		expect(failure).not.toBeNull();
	});
});

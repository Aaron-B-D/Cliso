import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { VisualizationDto } from 'src/app/shared/definitions/dtos.definitions';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { VisualizationDataAccessService } from 'src/app/shared/services/visualizationDataAccess.service';

const API_URL: string = '/api';

function createDto(id: number | null): VisualizationDto {
	return {
		id: id,
		user_id: 2,
		bim_model_id: 5,
		name: 'Vista',
		description: 'D',
		observations: 'O',
		is_public: true,
		pieces: []
	};
}

describe('VisualizationDataAccessService', () => {
	// El servicio y el controlador se piden al TestBed ya configurado en beforeEach
	function createService(): VisualizationDataAccessService {
		return new VisualizationDataAccessService(TestBed.inject(HttpClient), API_URL);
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

	it('Add hace POST a /visualizations con el DTO del mapper y devuelve la visualización', () => {
		const service: VisualizationDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		let received: Visualization | null = null as Visualization | null;

		service.Add(new Visualization(-1, -1, 5, 'Vista', 'D', 'O', true, [])).subscribe((visualization: Visualization): void => {
			received = visualization;
		});

		const request: TestRequest = http.expectOne(`${API_URL}/visualizations`);
		const body: VisualizationDto = request.request.body as VisualizationDto;

		expect(request.request.method).toBe('POST');
		expect(body.id).toBeNull();
		expect(body.bim_model_id).toBe(5);
		expect(body.is_public).toBeTrue();
		expect(body.pieces).toEqual([]);

		request.flush(createDto(8));

		expect(received instanceof Visualization).toBeTrue();
		expect(received?.Id).toBe(8);
	});

	it('Delete hace DELETE con el parámetro force', () => {
		const service: VisualizationDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		service.Delete(4, true).subscribe();

		const request: TestRequest = http.expectOne(`${API_URL}/visualizations/4?force=true`);

		expect(request.request.method).toBe('DELETE');

		request.flush(null);
	});

	it('Get hace GET a /visualizations/{id} con depth y devuelve la visualización', () => {
		const service: VisualizationDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		let received: Visualization | null = null as Visualization | null;

		service.Get(4, 1).subscribe((visualization: Visualization): void => {
			received = visualization;
		});

		const request: TestRequest = http.expectOne(`${API_URL}/visualizations/4?depth=1`);

		expect(request.request.method).toBe('GET');

		request.flush(createDto(4));

		expect(received instanceof Visualization).toBeTrue();
	});

	it('GetAll hace GET a /visualizations con depth y devuelve visualizaciones', () => {
		const service: VisualizationDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		let received: Visualization[] = [];

		service.GetAll(0).subscribe((visualizations: Visualization[]): void => {
			received = visualizations;
		});

		const request: TestRequest = http.expectOne(`${API_URL}/visualizations?depth=0`);

		expect(request.request.method).toBe('GET');

		request.flush([createDto(1), createDto(2)]);

		expect(received.length).toBe(2);
		expect(received[0] instanceof Visualization).toBeTrue();
	});

	it('Update hace PUT a /visualizations/{id} con el DTO del mapper y devuelve la visualización', () => {
		const service: VisualizationDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		let received: Visualization | null = null as Visualization | null;

		service
			.Update(3, new Visualization(3, 2, 5, 'Vista', 'D', 'O', false, null))
			.subscribe((visualization: Visualization): void => {
				received = visualization;
			});

		const request: TestRequest = http.expectOne(`${API_URL}/visualizations/3`);
		const body: VisualizationDto = request.request.body as VisualizationDto;

		expect(request.request.method).toBe('PUT');
		expect(body.id).toBe(3);
		expect(body.is_public).toBeFalse();
		expect(body.pieces).toBeNull();

		request.flush(createDto(3));

		expect(received instanceof Visualization).toBeTrue();
	});
});

import { HttpClient, HttpEvent, HttpEventType, HttpResponse } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';

import { BimModelDto } from 'src/app/shared/definitions/dtos.definitions';
import { BimModel } from 'src/app/shared/models/bimModel/bimModel.models';
import { BimModelDataAccessService } from 'src/app/shared/services/bimModelDataAccess.service';

const API_URL: string = '/api';

function createDto(id: number | null): BimModelDto {
	return {
		id: id,
		name: 'Edificio',
		description: 'Descripción',
		observations: 'Obs',
		file_name: 'edificio.ifc',
		creation_date: null,
		file_size: 10
	};
}

describe('BimModelDataAccessService', () => {
	// El servicio y el controlador se piden al TestBed ya configurado en beforeEach
	function createService(): BimModelDataAccessService {
		return new BimModelDataAccessService(TestBed.inject(HttpClient), API_URL);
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

	it('Add hace POST a /bim-models con el DTO del mapper y devuelve el modelo', () => {
		const service: BimModelDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		let received: BimModel | null = null as BimModel | null;

		service.Add(new BimModel(-1, 'Edificio', 'Descripción', 'Obs', '', 0)).subscribe((model: BimModel): void => {
			received = model;
		});

		const request: TestRequest = http.expectOne(`${API_URL}/bim-models`);

		expect(request.request.method).toBe('POST');
		expect((request.request.body as BimModelDto).id).toBeNull();
		expect((request.request.body as BimModelDto).file_name).toBeNull();
		expect((request.request.body as BimModelDto).name).toBe('Edificio');

		request.flush(createDto(5));

		expect(received instanceof BimModel).toBeTrue();
		expect(received?.Id).toBe(5);
		expect(received?.FileName).toBe('edificio.ifc');
	});

	it('Delete hace DELETE con el parámetro force', () => {
		const service: BimModelDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		service.Delete(3, true).subscribe();

		const request: TestRequest = http.expectOne(`${API_URL}/bim-models/3?force=true`);

		expect(request.request.method).toBe('DELETE');

		request.flush(null);
	});

	it('Get hace GET a /bim-models/{id} y devuelve el modelo', () => {
		const service: BimModelDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		let received: BimModel | null = null as BimModel | null;

		service.Get(7).subscribe((model: BimModel): void => {
			received = model;
		});

		const request: TestRequest = http.expectOne(`${API_URL}/bim-models/7`);

		expect(request.request.method).toBe('GET');

		request.flush(createDto(7));

		expect(received instanceof BimModel).toBeTrue();
	});

	it('GetAll hace GET a /bim-models y devuelve modelos', () => {
		const service: BimModelDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		let received: BimModel[] = [];

		service.GetAll().subscribe((models: BimModel[]): void => {
			received = models;
		});

		const request: TestRequest = http.expectOne(`${API_URL}/bim-models`);

		expect(request.request.method).toBe('GET');

		request.flush([createDto(1), createDto(2)]);

		expect(received.length).toBe(2);
		expect(received[0] instanceof BimModel).toBeTrue();
		expect(received[1].Id).toBe(2);
	});

	it('GetContent hace GET a /bim-models/{id}/content como blob con progreso', () => {
		const service: BimModelDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		service.GetContent(4).subscribe();

		const request: TestRequest = http.expectOne(`${API_URL}/bim-models/4/content`);

		expect(request.request.method).toBe('GET');
		expect(request.request.responseType).toBe('blob');
		expect(request.request.reportProgress).toBeTrue();

		request.flush(new Blob(['x']));
	});

	it('SetContent hace PUT con el fichero y file_name, y convierte solo la respuesta final en modelo', () => {
		const service: BimModelDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		const file: File = new File(['ifc'], 'a b.ifc');
		const events: HttpEvent<BimModel>[] = [];

		service.SetContent(9, file).subscribe((event: HttpEvent<BimModel>): void => {
			events.push(event);
		});

		const request: TestRequest = http.expectOne(`${API_URL}/bim-models/9/content?file_name=a%20b.ifc`);

		expect(request.request.method).toBe('PUT');
		expect(request.request.body).toBe(file);
		expect(request.request.headers.get('Content-Type')).toBe('application/octet-stream');

		request.event({ type: HttpEventType.UploadProgress, loaded: 1, total: 3 });
		request.flush(createDto(9));

		const response: HttpResponse<BimModel> = events[events.length - 1] as HttpResponse<BimModel>;

		expect(events.some((event: HttpEvent<BimModel>): boolean => event.type === HttpEventType.UploadProgress)).toBeTrue();
		expect(response.body instanceof BimModel).toBeTrue();
	});

	it('Update hace PUT a /bim-models/{id} con el DTO del mapper y devuelve el modelo', () => {
		const service: BimModelDataAccessService = createService();
		const http: HttpTestingController = getHttp();
		let received: BimModel | null = null as BimModel | null;

		service.Update(2, new BimModel(2, 'N', 'D', 'O', 'f.ifc', 5)).subscribe((model: BimModel): void => {
			received = model;
		});

		const request: TestRequest = http.expectOne(`${API_URL}/bim-models/2`);

		expect(request.request.method).toBe('PUT');
		expect((request.request.body as BimModelDto).file_name).toBe('f.ifc');
		expect((request.request.body as BimModelDto).file_size).toBe(5);

		request.flush(createDto(2));

		expect(received instanceof BimModel).toBeTrue();
	});
});

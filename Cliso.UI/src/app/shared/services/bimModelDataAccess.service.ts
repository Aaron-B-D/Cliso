import { HttpClient, HttpEvent, HttpEventType, HttpHeaders, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';

import { BimModelDto } from 'src/app/shared/definitions/dtos.definitions';
import { BimModel } from 'src/app/shared/models/bimModel/bimModel.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { BimModelMapper } from 'src/app/shared/utils/mappers/bimModelMapper.utils';

/**
 * Llamadas al API de los modelos BIM. Cada llamada devuelve el `Observable` de `HttpClient`, con lo que responde el API ya
 * convertido a `BimModel` en cuanto llega: el JSON del API no sale de esta clase.
 */
export class BimModelDataAccessService {
	//#region PRIVATE PROPERTIES

	/** URL base de los endpoints de los modelos BIM. */
	private readonly _BaseUrl: string;

	/** Cliente HTTP de Angular. */
	private readonly _Http: HttpClient;

	//#endregion PRIVATE PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param http Cliente HTTP de Angular.
	 * @param apiUrl URL base del API.
	 */
	constructor(http: HttpClient, apiUrl: string) {
		this._BaseUrl = `${apiUrl}/bim-models`;
		this._Http = http;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	/**
	 * Añade un modelo BIM con sus datos básicos. El fichero IFC se sube después con `SetContent`.
	 * @param model Datos del modelo.
	 * @returns El modelo creado, con su identificador.
	 */
	public Add(model: BimModel): Observable<BimModel> {
		return this._Http
			.post<BimModelDto>(this._BaseUrl, BimModelMapper.ToDto(model))
			.pipe(map((dto: BimModelDto): BimModel => BimModelMapper.ToModel(dto)));
	}

	/**
	 * Elimina un modelo BIM.
	 * @param id Identificador del modelo.
	 * @param force Con `false` el borrado es lógico (se conservan sus datos y su fichero); con `true` se borra todo de verdad.
	 * @returns Una respuesta vacía al terminar.
	 */
	public Delete(id: number, force: boolean): Observable<void> {
		const params: HttpParams = new HttpParams().set('force', force);

		return this._Http.delete<void>(`${this._BaseUrl}/${id}`, { params: params });
	}

	/**
	 * Obtiene un modelo BIM.
	 * @param id Identificador del modelo.
	 * @returns El modelo.
	 */
	public Get(id: number): Observable<BimModel> {
		return this._Http
			.get<BimModelDto>(`${this._BaseUrl}/${id}`)
			.pipe(map((dto: BimModelDto): BimModel => BimModelMapper.ToModel(dto)));
	}

	/**
	 * Obtiene todos los modelos BIM activos.
	 * @returns Los modelos.
	 */
	public GetAll(): Observable<BimModel[]> {
		return this._Http
			.get<BimModelDto[]>(this._BaseUrl)
			.pipe(map((dtos: BimModelDto[]): BimModel[] => dtos.map((dto: BimModelDto): BimModel => BimModelMapper.ToModel(dto))));
	}

	/**
	 * Descarga el fichero IFC de un modelo BIM, informando del progreso.
	 * @param id Identificador del modelo.
	 * @returns Los eventos de la descarga; el último trae el fichero.
	 */
	public GetContent(id: number): Observable<HttpEvent<Blob>> {
		return this._Http.get(`${this._BaseUrl}/${id}/content`, {
			observe: 'events',
			reportProgress: true,
			responseType: 'blob'
		});
	}

	/**
	 * Sube el fichero IFC de un modelo BIM, informando del progreso. Si el modelo ya tenía fichero, lo sustituye.
	 * @param id Identificador del modelo.
	 * @param file Fichero IFC.
	 * @returns Los eventos de la subida; el último trae el modelo con el nombre del fichero ya actualizado.
	 */
	public SetContent(id: number, file: File): Observable<HttpEvent<BimModel>> {
		const params: HttpParams = new HttpParams().set('file_name', file.name);
		const headers: HttpHeaders = new HttpHeaders().set('Content-Type', 'application/octet-stream');

		return this._Http
			.put<BimModelDto>(`${this._BaseUrl}/${id}/content`, file, {
				headers: headers,
				observe: 'events',
				params: params,
				reportProgress: true
			})
			.pipe(map((event: HttpEvent<BimModelDto>): HttpEvent<BimModel> => BimModelDataAccessService.toModelEvent(event)));
	}

	/**
	 * Modifica el nombre y la descripción de un modelo BIM.
	 * @param id Identificador del modelo.
	 * @param model Nuevos datos del modelo.
	 * @returns El modelo modificado.
	 */
	public Update(id: number, model: BimModel): Observable<BimModel> {
		return this._Http
			.put<BimModelDto>(`${this._BaseUrl}/${id}`, BimModelMapper.ToDto(model))
			.pipe(map((dto: BimModelDto): BimModel => BimModelMapper.ToModel(dto)));
	}

	//#endregion PUBLIC METHODS

	//#region PRIVATE STATIC METHODS

	/**
	 * Convierte un evento de la subida: la respuesta final lleva el modelo ya convertido; los de progreso pasan como están.
	 * @param event Evento recibido del API.
	 * @returns El mismo evento, con el modelo del front si era la respuesta.
	 */
	private static toModelEvent(event: HttpEvent<BimModelDto>): HttpEvent<BimModel> {
		// Un evento de progreso no lleva modelo: pasa como llegó
		let result: HttpEvent<BimModel> = event as HttpEvent<BimModel>;

		if (event.type === HttpEventType.Response) {
			result = event.clone({ body: CheckUtils.IsNull(event.body) ? null : BimModelMapper.ToModel(event.body) });
		} else {
			// No es la respuesta final: no hay nada que convertir
		}

		return result;
	}

	//#endregion PRIVATE STATIC METHODS
}

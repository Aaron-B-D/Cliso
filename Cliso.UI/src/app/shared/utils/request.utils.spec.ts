import { HttpEvent, HttpEventType, HttpResponse } from '@angular/common/http';
import { Observable, of, Subject, throwError } from 'rxjs';

import { TryGetResult } from 'src/app/shared/models/common/tryGetResult.models';
import { HttpRequestCanceller } from 'src/app/shared/utils/httpRequestCanceller.utils';
import { RequestUtils } from 'src/app/shared/utils/request.utils';

describe('RequestUtils.AwaitRequest', () => {
	let canceller: HttpRequestCanceller = new HttpRequestCanceller();

	beforeEach(() => {
		canceller = new HttpRequestCanceller();
	});

	it('devuelve un resultado correcto con la respuesta', async () => {
		const result: TryGetResult<string> = await RequestUtils.AwaitRequest(of('hola'), canceller);

		expect(result.Success).toBeTrue();
		expect(result.Result).toBe('hola');
	});

	it('con varias emisiones se queda con la primera', async () => {
		const result: TryGetResult<number> = await RequestUtils.AwaitRequest(of(1, 2, 3), canceller);

		expect(result.Result).toBe(1);
	});

	it('si la petición falla, lanza el error', async () => {
		const error: Error = new Error('500');
		let caught: unknown = null;

		try {
			await RequestUtils.AwaitRequest(
				throwError((): Error => error),
				canceller
			);
		} catch (e) {
			caught = e;
		}

		expect(caught).toBe(error);
	});

	it('si se cancela antes de que llegue la respuesta, devuelve un resultado fallido', async () => {
		const request$: Subject<string> = new Subject<string>();
		const promise: Promise<TryGetResult<string>> = RequestUtils.AwaitRequest(request$, canceller);

		canceller.Cancel();
		const result: TryGetResult<string> = await promise;

		expect(result.Success).toBeFalse();
		expect(result.Result).toBeNull();
	});

	it('si se destruye el canceller, también devuelve un resultado fallido', async () => {
		const promise: Promise<TryGetResult<string>> = RequestUtils.AwaitRequest(new Subject<string>(), canceller);

		canceller.Destroy();

		expect((await promise).Success).toBeFalse();
	});

	it('una petición que termina sin respuesta da un resultado fallido', async () => {
		const result: TryGetResult<string> = await RequestUtils.AwaitRequest(new Observable<string>((s) => s.complete()), canceller);

		expect(result.Success).toBeFalse();
	});

	it('una respuesta ya recibida no se pierde por cancelar después', async () => {
		const result: TryGetResult<string> = await RequestUtils.AwaitRequest(of('ok'), canceller);

		canceller.Cancel();

		expect(result.Result).toBe('ok');
	});
});

describe('RequestUtils.AwaitRequestWithProgress', () => {
	let canceller: HttpRequestCanceller = new HttpRequestCanceller();

	beforeEach(() => {
		canceller = new HttpRequestCanceller();
	});

	it('devuelve el cuerpo de la respuesta y avisa siempre del 100%', async () => {
		const percents: number[] = [];
		const events$: Observable<HttpEvent<string>> = of(
			{ type: HttpEventType.UploadProgress, loaded: 100, total: 100 } as HttpEvent<string>,
			new HttpResponse<string>({ body: 'fin' })
		);

		const result: TryGetResult<string> = await RequestUtils.AwaitRequestWithProgress(events$, canceller, (p: number): void => {
			percents.push(p);
		});

		expect(result.Success).toBeTrue();
		expect(result.Result).toBe('fin');
		expect(percents).toEqual([100]);
	});

	it('no avisa si no se conoce el tamaño total', async () => {
		const percents: number[] = [];
		const events$: Observable<HttpEvent<string>> = of(
			{ type: HttpEventType.UploadProgress, loaded: 50 } as HttpEvent<string>,
			new HttpResponse<string>({ body: 'fin' })
		);

		await RequestUtils.AwaitRequestWithProgress(events$, canceller, (p: number): void => {
			percents.push(p);
		});

		expect(percents).toEqual([]);
	});

	it('agrupa los avisos que llegan casi a la vez, pero no el 100%', async () => {
		const percents: number[] = [];
		const events$: Observable<HttpEvent<string>> = of(
			{ type: HttpEventType.DownloadProgress, loaded: 10, total: 100 } as HttpEvent<string>,
			{ type: HttpEventType.DownloadProgress, loaded: 20, total: 100 } as HttpEvent<string>,
			{ type: HttpEventType.DownloadProgress, loaded: 100, total: 100 } as HttpEvent<string>,
			new HttpResponse<string>({ body: 'fin' })
		);

		await RequestUtils.AwaitRequestWithProgress(events$, canceller, (p: number): void => {
			percents.push(p);
		});

		// El primero se avisa (pasó más tiempo que el mínimo desde el inicio); el segundo se salta; el 100% siempre se avisa
		expect(percents).toEqual([10, 100]);
	});

	it('si la respuesta no trae contenido, lanza un error', async () => {
		const events$: Observable<HttpEvent<string>> = of(new HttpResponse<string>({ body: null }));
		let caught: unknown = null;

		try {
			await RequestUtils.AwaitRequestWithProgress(events$, canceller, (): void => undefined);
		} catch (e) {
			caught = e;
		}

		expect(caught).toBeInstanceOf(Error);
	});

	it('si se cancela, devuelve un resultado fallido', async () => {
		const events$: Subject<HttpEvent<string>> = new Subject<HttpEvent<string>>();
		const promise: Promise<TryGetResult<string>> = RequestUtils.AwaitRequestWithProgress(
			events$,
			canceller,
			(): void => undefined
		);

		canceller.Cancel();

		expect((await promise).Success).toBeFalse();
	});
});

import { HttpRequestCanceller } from 'src/app/shared/utils/httpRequestCanceller.utils';

describe('HttpRequestCanceller', () => {
	it('Cancel avisa a quien escucha el aviso', () => {
		const canceller: HttpRequestCanceller = new HttpRequestCanceller();
		let notifications: number = 0;

		canceller.GetToken().subscribe((): void => {
			notifications++;
		});
		canceller.Cancel();

		expect(notifications).toBe(1);
	});

	it('Cancel completa el aviso que había', () => {
		const canceller: HttpRequestCanceller = new HttpRequestCanceller();
		let completed: boolean = false;

		canceller.GetToken().subscribe({
			complete: (): void => {
				completed = true;
			}
		});
		canceller.Cancel();

		expect(completed).toBeTrue();
	});

	it('tras Cancel, el canceller sigue siendo utilizable', () => {
		const canceller: HttpRequestCanceller = new HttpRequestCanceller();
		let notifications: number = 0;

		canceller.Cancel();
		canceller.GetToken().subscribe((): void => {
			notifications++;
		});
		canceller.Cancel();

		expect(notifications).toBe(1);
	});

	it('Cancel no avisa a quien se suscribió antes de una cancelación anterior', () => {
		const canceller: HttpRequestCanceller = new HttpRequestCanceller();
		let notifications: number = 0;

		canceller.GetToken().subscribe((): void => {
			notifications++;
		});
		canceller.Cancel();
		canceller.Cancel();

		expect(notifications).toBe(1);
	});

	it('Destroy avisa y completa el aviso', () => {
		const canceller: HttpRequestCanceller = new HttpRequestCanceller();
		let notifications: number = 0;
		let completed: boolean = false;

		canceller.GetToken().subscribe({
			complete: (): void => {
				completed = true;
			},
			next: (): void => {
				notifications++;
			}
		});
		canceller.Destroy();

		expect(notifications).toBe(1);
		expect(completed).toBeTrue();
	});

	it('Cancel sin nadie suscrito no falla', () => {
		const canceller: HttpRequestCanceller = new HttpRequestCanceller();

		expect(() => canceller.Cancel()).not.toThrow();
		expect(() => canceller.Destroy()).not.toThrow();
	});
});

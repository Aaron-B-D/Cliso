import { Observable, of, throwError } from 'rxjs';

import { ServerHealthCode, ServerHealthStatus } from 'src/app/shared/definitions/serverHealth.definitions';
import { ServerHealth } from 'src/app/shared/models/serverHealth/serverHealth.models';
import { DataAccessService } from 'src/app/shared/services/dataAccess.service';
import { ServerHealthMonitor } from 'src/app/shared/utils/serverHealth/serverHealthMonitor.utils';

/** Acceso al API de pega: cada pregunta de salud la responde `answer` y se cuentan en `Calls`. */
class FakeDataAccess {
	public Calls: number = 0;
	public ServerHealth: { GetHealth: () => Observable<ServerHealth> };

	constructor(answer: () => Observable<ServerHealth>) {
		this.ServerHealth = {
			GetHealth: (): Observable<ServerHealth> => {
				this.Calls++;

				return answer();
			}
		};
	}

	public AsDataAccess(): DataAccessService {
		return this as unknown as DataAccessService;
	}
}

describe('ServerHealthMonitor', () => {
	/** Deja pasar las tareas pendientes para que termine la comprobación en segundo plano. */
	async function flush(): Promise<void> {
		await new Promise<void>((resolve: () => void): void => {
			window.setTimeout(resolve, 0);
		});
	}

	async function startWith(fake: FakeDataAccess): Promise<void> {
		ServerHealthMonitor.Start(fake.AsDataAccess());
		await flush();
	}

	afterEach(() => {
		ServerHealthMonitor.Stop();
	});

	describe('IsServerFailure', () => {
		it('los códigos de falta de comunicación son del servidor', () => {
			for (const status of [0, 408, 502, 503, 504]) {
				expect(ServerHealthMonitor.IsServerFailure(status)).withContext(`estado ${status}`).toBeTrue();
			}
		});

		it('un error de la propia llamada (4xx) no es del servidor', () => {
			for (const status of [400, 401, 404, 409, 413, 429]) {
				expect(ServerHealthMonitor.IsServerFailure(status)).withContext(`estado ${status}`).toBeFalse();
			}
		});

		it('un 500 es del servidor si este está con problemas', async () => {
			await startWith(new FakeDataAccess((): Observable<ServerHealth> => of(new ServerHealth(ServerHealthCode.DATABASE_SLOW))));

			expect(ServerHealthMonitor.IsServerFailure(500)).toBeTrue();
		});

		it('un 500 no es del servidor si este está sano', async () => {
			await startWith(new FakeDataAccess((): Observable<ServerHealth> => of(new ServerHealth(ServerHealthCode.OK))));

			expect(ServerHealthMonitor.IsServerFailure(500)).toBeFalse();
		});
	});

	describe('comprobaciones', () => {
		it('al arrancar comprueba el servidor y guarda su estado y su código', async () => {
			await startWith(new FakeDataAccess((): Observable<ServerHealth> => of(new ServerHealth(ServerHealthCode.LOW_DISK_SPACE))));

			expect(ServerHealthMonitor.GetStatus()).toBe(ServerHealthStatus.UNHEALTHY);
			expect(ServerHealthMonitor.GetCode()).toBe(ServerHealthCode.LOW_DISK_SPACE);
			expect(ServerHealthMonitor.GetLastCheck()).not.toBeNull();
		});

		it('si el servidor no responde queda sin conexión y sin código', async () => {
			spyOn(console, 'warn');

			await startWith(new FakeDataAccess((): Observable<ServerHealth> => throwError((): Error => new Error('sin respuesta'))));

			expect(ServerHealthMonitor.GetStatus()).toBe(ServerHealthStatus.DISCONNECTED);
			expect(ServerHealthMonitor.GetCode()).toBeNull();
		});

		it('avisa a quien escucha en cada comprobación y deja de avisar al quitarlo', async () => {
			const fake: FakeDataAccess = new FakeDataAccess((): Observable<ServerHealth> => of(new ServerHealth(ServerHealthCode.OK)));
			const listener: jasmine.Spy = jasmine.createSpy('listener');

			ServerHealthMonitor.AddListener(listener);
			await startWith(fake);

			expect(listener).toHaveBeenCalledTimes(1);

			ServerHealthMonitor.RemoveListener(listener);
			for (let i: number = 0; i < 5; i++) {
				ServerHealthMonitor.NotifyHttpError(503);
			}
			await flush();

			expect(listener).toHaveBeenCalledTimes(1);
		});

		it('avisar dos veces del arranque no pone en marcha dos monitores', async () => {
			const fake: FakeDataAccess = new FakeDataAccess((): Observable<ServerHealth> => of(new ServerHealth(ServerHealthCode.OK)));

			spyOn(console, 'warn');
			await startWith(fake);
			ServerHealthMonitor.Start(fake.AsDataAccess());
			await flush();

			expect(fake.Calls).toBe(1);
			expect(console.warn).toHaveBeenCalledTimes(1);
		});
	});

	describe('NotifyHttpError', () => {
		it('con cinco fallos de comunicación seguidos adelanta la comprobación', async () => {
			const fake: FakeDataAccess = new FakeDataAccess((): Observable<ServerHealth> => of(new ServerHealth(ServerHealthCode.OK)));

			await startWith(fake);
			for (let i: number = 0; i < 5; i++) {
				ServerHealthMonitor.NotifyHttpError(503);
			}
			await flush();

			expect(fake.Calls).toBe(2);
		});

		it('con menos de cinco no comprueba', async () => {
			const fake: FakeDataAccess = new FakeDataAccess((): Observable<ServerHealth> => of(new ServerHealth(ServerHealthCode.OK)));

			await startWith(fake);
			for (let i: number = 0; i < 4; i++) {
				ServerHealthMonitor.NotifyHttpError(0);
			}
			await flush();

			expect(fake.Calls).toBe(1);
		});

		it('los errores que el servidor ha respondido (4xx) no cuentan', async () => {
			const fake: FakeDataAccess = new FakeDataAccess((): Observable<ServerHealth> => of(new ServerHealth(ServerHealthCode.OK)));

			await startWith(fake);
			for (let i: number = 0; i < 10; i++) {
				ServerHealthMonitor.NotifyHttpError(400);
			}
			await flush();

			expect(fake.Calls).toBe(1);
		});

		it('con el monitor parado no hace nada', () => {
			expect(() => ServerHealthMonitor.NotifyHttpError(503)).not.toThrow();
		});
	});
});

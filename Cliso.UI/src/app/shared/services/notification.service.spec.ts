import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';

import { Observable, of, throwError } from 'rxjs';

import { NotificationLevel } from 'src/app/shared/definitions/notifications.definitions';
import { ServerHealthCode } from 'src/app/shared/definitions/serverHealth.definitions';
import { ServerHealth } from 'src/app/shared/models/serverHealth/serverHealth.models';
import { DataAccessService } from 'src/app/shared/services/dataAccess.service';
import { NotificationService } from 'src/app/shared/services/notification.service';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { ServerHealthMonitor } from 'src/app/shared/utils/serverHealth/serverHealthMonitor.utils';

describe('NotificationService', () => {
	let snackBar: jasmine.SpyObj<MatSnackBar> = jasmine.createSpyObj<MatSnackBar>('MatSnackBar', ['open']);
	let service: NotificationService = new NotificationService(snackBar);

	function getOpenedMessages(): string[] {
		return snackBar.open.calls.allArgs().map((args: unknown[]): string => args[0] as string);
	}

	beforeEach(() => {
		snackBar = jasmine.createSpyObj<MatSnackBar>('MatSnackBar', ['open']);
		service = new NotificationService(snackBar);
	});

	describe('Send', () => {
		it('sin identificador muestra todos los avisos', () => {
			service.Send('A', NotificationLevel.INFO);
			service.Send('A', NotificationLevel.INFO);

			expect(snackBar.open).toHaveBeenCalledTimes(2);
		});

		it('con el mismo identificador no repite el aviso que sigue en pantalla', () => {
			service.Send('A', NotificationLevel.INFO, 'id');
			service.Send('A', NotificationLevel.INFO, 'id');

			expect(snackBar.open).toHaveBeenCalledTimes(1);
		});

		it('con identificadores distintos muestra los dos', () => {
			service.Send('A', NotificationLevel.INFO, 'id-1');
			service.Send('B', NotificationLevel.INFO, 'id-2');

			expect(snackBar.open).toHaveBeenCalledTimes(2);
		});

		it('si otro aviso ocupó la pantalla, el del identificador anterior vuelve a mostrarse', () => {
			service.Send('A', NotificationLevel.INFO, 'id');
			service.Send('B', NotificationLevel.INFO);
			service.Send('A', NotificationLevel.INFO, 'id');

			expect(snackBar.open).toHaveBeenCalledTimes(3);
		});
	});

	describe('WatchServer y UnwatchServer', () => {
		/** Deja pasar las tareas pendientes para que termine la comprobación en segundo plano. */
		async function flush(): Promise<void> {
			await new Promise<void>((resolve: () => void): void => {
				window.setTimeout(resolve, 0);
			});
		}

		/** Pone en marcha el monitor con un servidor que siempre responde con ese código. */
		async function startMonitor(code: ServerHealthCode): Promise<void> {
			const fake: unknown = { ServerHealth: { GetHealth: (): Observable<ServerHealth> => of(new ServerHealth(code)) } };

			ServerHealthMonitor.Start(fake as DataAccessService);
			await flush();
		}

		/** Provoca otra comprobación: cinco fallos de comunicación seguidos. */
		async function forceCheck(): Promise<void> {
			for (let i: number = 0; i < 5; i++) {
				ServerHealthMonitor.NotifyHttpError(503);
			}
			await flush();
		}

		afterEach(() => {
			// Si un test falla a medias, no dejar escuchas colgadas en el monitor
			service.UnwatchServer();
			service.UnwatchServer();
			ServerHealthMonitor.Stop();
		});

		it('avisa al momento si el servidor ya está con problemas cuando se empieza a escuchar', async () => {
			await startMonitor(ServerHealthCode.DATABASE_SLOW);

			service.WatchServer();

			expect(getOpenedMessages()).toEqual([LanguageManager.GetText('WEB_SERVER_UNHEALTHY_ALERT')]);
		});

		it('no avisa si el servidor está sano', async () => {
			await startMonitor(ServerHealthCode.OK);

			service.WatchServer();
			await forceCheck();

			expect(snackBar.open).not.toHaveBeenCalled();
		});

		it('avisa una sola vez del mismo problema aunque se repita la comprobación', async () => {
			await startMonitor(ServerHealthCode.DATABASE_SLOW);

			service.WatchServer();
			await forceCheck();
			await forceCheck();

			expect(snackBar.open).toHaveBeenCalledTimes(1);
		});

		it('con dos pantallas, al irse una sigue escuchando; al irse la última deja de escuchar', async () => {
			await startMonitor(ServerHealthCode.OK);

			service.WatchServer();
			service.WatchServer();
			service.UnwatchServer();

			await startMonitorChange();

			expect(snackBar.open).toHaveBeenCalledTimes(1);

			service.UnwatchServer();
			snackBar.open.calls.reset();
			await startMonitorChange();

			expect(snackBar.open).not.toHaveBeenCalled();
		});

		/** Reinicia el monitor con un servidor ya caído, que avisa a quien esté escuchando. */
		async function startMonitorChange(): Promise<void> {
			ServerHealthMonitor.Stop();
			await startMonitor(ServerHealthCode.LOW_DISK_SPACE);
		}
	});

	describe('SendApiError', () => {
		beforeEach(async () => {
			// El monitor es estático y otros specs lo dejan en cualquier estado: se parte de uno conocido (sin respuesta)
			const fake: unknown = {
				ServerHealth: { GetHealth: (): Observable<ServerHealth> => throwError((): Error => new Error('sin respuesta')) }
			};

			spyOn(console, 'warn');
			ServerHealthMonitor.Start(fake as DataAccessService);
			await new Promise<void>((resolve: () => void): void => {
				window.setTimeout(resolve, 0);
			});
		});

		afterEach(() => {
			ServerHealthMonitor.Stop();
		});

		it('si no se pudo contactar con el servidor, avisa del servidor y no del error de la llamada', () => {
			service.SendApiError(new HttpErrorResponse({ status: 0 }), 'No se pudo guardar', NotificationLevel.DANGER);

			expect(getOpenedMessages()).toEqual([LanguageManager.GetText('WEB_SERVER_DISCONNECTED_ALERT')]);
		});

		it('si el error es de la llamada (no del servidor), avisa con su mensaje', () => {
			service.SendApiError(new HttpErrorResponse({ status: 400 }), 'No se pudo guardar', NotificationLevel.DANGER);

			expect(getOpenedMessages()).toEqual(['No se pudo guardar']);
		});

		it('si el error no viene del API, avisa con el mensaje de la llamada', () => {
			service.SendApiError(new Error('fallo'), 'No se pudo guardar', NotificationLevel.DANGER);

			expect(getOpenedMessages()).toEqual(['No se pudo guardar']);
		});

		it('varios fallos seguidos del servidor no apilan avisos', () => {
			service.SendApiError(new HttpErrorResponse({ status: 503 }), 'A', NotificationLevel.DANGER);
			service.SendApiError(new HttpErrorResponse({ status: 0 }), 'B', NotificationLevel.DANGER);
			service.SendApiError(new HttpErrorResponse({ status: 504 }), 'C', NotificationLevel.DANGER);

			expect(snackBar.open).toHaveBeenCalledTimes(1);
		});
	});
});

import { MatDialog, MatDialogRef } from '@angular/material/dialog';

import { of, Subject } from 'rxjs';

import { BimModelEditorComponent } from 'src/app/modules/bimModelEditor/components/bimModelEditor.component';
import { VisualizationEditorComponent } from 'src/app/modules/visualizationEditor/components/visualizationEditor.component';
import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import {
	BimModelEditorArgs,
	BimModelEditorResult,
	EditorCloseAction,
	VisualizationEditorResult
} from 'src/app/shared/definitions/dialogs.definitions';
import { IHomeAccess } from 'src/app/shared/definitions/quickAccess.definitions';
import { NotificationService } from 'src/app/shared/services/notification.service';
import { QuickAccessService } from 'src/app/shared/services/quickAccess.service';

describe('QuickAccessService', () => {
	let dialog: jasmine.SpyObj<MatDialog> = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
	let home: jasmine.SpyObj<IHomeAccess> = jasmine.createSpyObj<IHomeAccess>('IHomeAccess', [
		'Refresh',
		'ShowModel',
		'ShowVisualization'
	]);
	let notification: jasmine.SpyObj<NotificationService> = jasmine.createSpyObj<NotificationService>('NotificationService', [
		'Send'
	]);
	let service: QuickAccessService = new QuickAccessService(dialog, notification);

	/** Deja el diálogo falso listo para que, al abrir un editor, se cierre devolviendo el resultado indicado. */
	function closeEditorWith(result: BimModelEditorResult | VisualizationEditorResult | undefined): void {
		const modelRef: jasmine.SpyObj<MatDialogRef<BimModelEditorComponent, BimModelEditorResult>> = jasmine.createSpyObj<
			MatDialogRef<BimModelEditorComponent, BimModelEditorResult>
		>('MatDialogRef', ['afterClosed']);

		modelRef.afterClosed.and.returnValue(of(result));
		dialog.open.and.returnValue(modelRef as unknown as MatDialogRef<VisualizationEditorComponent, VisualizationEditorResult>);
	}

	/** Devuelve los argumentos con los que el servicio ha abierto el último editor. */
	function getLastEditorArgs(): BimModelEditorArgs {
		return dialog.open.calls.mostRecent().args[1]?.data as BimModelEditorArgs;
	}

	beforeEach(() => {
		dialog = jasmine.createSpyObj<MatDialog>('MatDialog', ['open']);
		home = jasmine.createSpyObj<IHomeAccess>('IHomeAccess', ['Refresh', 'ShowModel', 'ShowVisualization']);
		home.Refresh.and.resolveTo();
		notification = jasmine.createSpyObj<NotificationService>('NotificationService', ['Send']);
		service = new QuickAccessService(dialog, notification);
		spyOn(console, 'warn');
	});

	describe('ShowModelInHome y ShowVisualizationInHome', () => {
		it('con Inicio registrado, le piden mostrar el modelo o la visualización', () => {
			service.RegisterHome(home);

			service.ShowModelInHome(3);
			service.ShowVisualizationInHome(7);

			expect(home.ShowModel).toHaveBeenCalledOnceWith(3);
			expect(home.ShowVisualization).toHaveBeenCalledOnceWith(7);
		});

		it('si Inicio falla al mostrarlos, avisan al usuario y no propagan el fallo', () => {
			home.ShowModel.and.throwError('fallo');
			home.ShowVisualization.and.throwError('fallo');
			service.RegisterHome(home);

			service.ShowModelInHome(3);
			service.ShowVisualizationInHome(7);

			expect(notification.Send).toHaveBeenCalledTimes(2);
		});

		it('sin Inicio registrado, avisan por consola y no fallan', () => {
			service.ShowModelInHome(3);
			service.ShowVisualizationInHome(7);

			expect(console.warn).toHaveBeenCalledTimes(2);
		});
	});

	describe('UnregisterHome', () => {
		it('olvida las acciones registradas', () => {
			service.RegisterHome(home);
			service.UnregisterHome(home);
			service.ShowModelInHome(3);

			expect(home.ShowModel).not.toHaveBeenCalled();
		});

		it('si ya hay otras registradas, no las olvida', () => {
			const other: jasmine.SpyObj<IHomeAccess> = jasmine.createSpyObj<IHomeAccess>('IHomeAccess', [
				'Refresh',
				'ShowModel',
				'ShowVisualization'
			]);

			service.RegisterHome(other);
			service.UnregisterHome(home);
			service.ShowModelInHome(3);

			expect(other.ShowModel).toHaveBeenCalledOnceWith(3);
		});
	});

	describe('OpenModelInEditor', () => {
		it('da el identificador al editor', async () => {
			closeEditorWith(undefined);

			await service.OpenModelInEditor(5);

			expect(getLastEditorArgs().Id).toBe(5);
		});

		it('al cerrarse el editor sin pedir nada, actualiza Inicio y no muestra nada', async () => {
			closeEditorWith(undefined);
			service.RegisterHome(home);

			await service.OpenModelInEditor(ID_NUMERIC_UNDEFINED);

			expect(home.Refresh).toHaveBeenCalledOnceWith(true);
			expect(home.ShowModel).not.toHaveBeenCalled();
		});

		it('si el editor pide ver en Inicio, actualiza Inicio y muestra el modelo', async () => {
			closeEditorWith({ Action: EditorCloseAction.SHOW_IN_HOME, Id: 5 });
			service.RegisterHome(home);

			await service.OpenModelInEditor(5);

			// Inicio se actualiza sin reabrir el modelo que tuviera, porque se va a mostrar otro
			expect(home.Refresh).toHaveBeenCalledOnceWith(false);
			expect(home.ShowModel).toHaveBeenCalledOnceWith(5);
		});

		it('sin Inicio en pantalla, no falla al cerrarse el editor', async () => {
			closeEditorWith(undefined);

			await service.OpenModelInEditor(5);

			expect(dialog.open).toHaveBeenCalledTimes(1);
		});

		it('sin Inicio en pantalla, si el editor pide ver en Inicio, solo avisa por consola', async () => {
			closeEditorWith({ Action: EditorCloseAction.SHOW_IN_HOME, Id: 5 });

			await service.OpenModelInEditor(5);

			expect(console.warn).toHaveBeenCalledTimes(1);
		});

		it('si Inicio no se puede actualizar, avisa al usuario y sigue mostrando lo que pidió el editor', async () => {
			closeEditorWith({ Action: EditorCloseAction.SHOW_IN_HOME, Id: 5 });
			home.Refresh.and.rejectWith(new Error('fallo'));
			service.RegisterHome(home);

			await service.OpenModelInEditor(5);

			expect(notification.Send).toHaveBeenCalledTimes(1);
			expect(home.ShowModel).toHaveBeenCalledOnceWith(5);
		});

		it('con un editor ya abierto, ignora otra petición de abrir y avisa por consola', async () => {
			const closed: Subject<BimModelEditorResult | undefined> = new Subject<BimModelEditorResult | undefined>();
			const modelRef: jasmine.SpyObj<MatDialogRef<BimModelEditorComponent, BimModelEditorResult>> = jasmine.createSpyObj<
				MatDialogRef<BimModelEditorComponent, BimModelEditorResult>
			>('MatDialogRef', ['afterClosed']);

			modelRef.afterClosed.and.returnValue(closed);
			dialog.open.and.returnValue(modelRef as unknown as MatDialogRef<VisualizationEditorComponent, VisualizationEditorResult>);

			const first: Promise<void> = service.OpenModelInEditor(5);

			await service.OpenModelInEditor(6);
			closed.next(undefined);
			await first;

			expect(dialog.open).toHaveBeenCalledTimes(1);
			expect(console.warn).toHaveBeenCalledTimes(1);
		});

		it('si el diálogo no se puede abrir, libera la guarda y deja abrir otro después', async () => {
			dialog.open.and.throwError('fallo');

			await expectAsync(service.OpenModelInEditor(5)).toBeRejected();

			closeEditorWith(undefined);
			await service.OpenModelInEditor(6);

			expect(dialog.open).toHaveBeenCalledTimes(2);
		});

		it('al cerrarse el editor, devuelve el foco al elemento que lo tenía', async () => {
			const button: HTMLButtonElement = document.createElement('button');

			document.body.appendChild(button);
			button.focus();
			closeEditorWith(undefined);

			await service.OpenModelInEditor(5);

			expect(document.activeElement).toBe(button);
			button.remove();
		});

		it('tras cerrarse un editor, deja abrir otro', async () => {
			closeEditorWith(undefined);

			await service.OpenModelInEditor(5);
			await service.OpenModelInEditor(6);

			expect(dialog.open).toHaveBeenCalledTimes(2);
		});
	});

	describe('OpenVisualizationInEditor', () => {
		it('si el editor pide ver en Inicio, actualiza Inicio y muestra la visualización', async () => {
			closeEditorWith({ Action: EditorCloseAction.SHOW_IN_HOME, Id: 9 });
			service.RegisterHome(home);

			await service.OpenVisualizationInEditor(9);

			expect(home.Refresh).toHaveBeenCalledOnceWith(false);
			expect(home.ShowVisualization).toHaveBeenCalledOnceWith(9);
			expect(home.ShowModel).not.toHaveBeenCalled();
		});

		it('al cerrarse el editor sin pedir nada, actualiza Inicio y no muestra nada', async () => {
			closeEditorWith(undefined);
			service.RegisterHome(home);

			await service.OpenVisualizationInEditor(ID_NUMERIC_UNDEFINED);

			expect(home.Refresh).toHaveBeenCalledOnceWith(true);
			expect(home.ShowVisualization).not.toHaveBeenCalled();
		});

		it('si Inicio no se puede actualizar, avisa al usuario y sigue mostrando la visualización', async () => {
			closeEditorWith({ Action: EditorCloseAction.SHOW_IN_HOME, Id: 9 });
			home.Refresh.and.rejectWith(new Error('fallo'));
			service.RegisterHome(home);

			await service.OpenVisualizationInEditor(9);

			expect(notification.Send).toHaveBeenCalledTimes(1);
			expect(home.ShowVisualization).toHaveBeenCalledOnceWith(9);
		});

		it('da el identificador al editor', async () => {
			closeEditorWith(undefined);

			await service.OpenVisualizationInEditor(9);

			expect(getLastEditorArgs().Id).toBe(9);
		});
	});
});

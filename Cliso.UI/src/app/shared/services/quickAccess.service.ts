import { ComponentType } from '@angular/cdk/portal';
import { Injectable } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

import { BimModelEditorComponent } from 'src/app/modules/bimModelEditor/components/bimModelEditor.component';
import { VisualizationEditorComponent } from 'src/app/modules/visualizationEditor/components/visualizationEditor.component';
import {
	BimModelEditorArgs,
	BimModelEditorResult,
	EDITOR_MAX_HEIGHT,
	EDITOR_MAX_WIDTH,
	EditorCloseAction,
	VisualizationEditorArgs,
	VisualizationEditorResult
} from 'src/app/shared/definitions/dialogs.definitions';
import { NotificationLevel } from 'src/app/shared/definitions/notifications.definitions';
import { IHomeAccess } from 'src/app/shared/definitions/quickAccess.definitions';
import { NotificationService } from 'src/app/shared/services/notification.service';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';

/**
 * Concentra las acciones rápidas de la aplicación: abrir un modelo o una visualización en su editor y ver en Inicio lo que se
 * estaba editando. Al cerrarse un editor, Inicio se actualiza.
 */
@Injectable({ providedIn: 'root' })
export class QuickAccessService {
	//#region PRIVATE CONSTANTS

	//#region LANGUAGE TEXTS

	/** Aviso de que Inicio no se ha podido actualizar al cerrarse un editor. */
	private readonly _HOME_REFRESH_ERROR_TEXT: string = LanguageManager.GetText('WEB_HOME_REFRESH_ERROR');

	/** Nombre accesible del editor de modelos. */
	private readonly _MODELS_TEXT: string = LanguageManager.GetText('WEB_MODELS');

	/** Nombre accesible del editor de visualizaciones. */
	private readonly _VISUALIZATIONS_TEXT: string = LanguageManager.GetText('WEB_VISUALIZATIONS');

	//#endregion LANGUAGE TEXTS

	//#endregion PRIVATE CONSTANTS

	//#region PRIVATE PROPERTIES

	/** Servicio de diálogos de Angular Material. */
	private readonly _Dialog: MatDialog;

	/** Acciones de la pantalla de inicio. Es `null` mientras no está en pantalla. */
	private _HomeAccess: IHomeAccess | null = null;

	/** `true` mientras hay un editor abierto desde este servicio: evita abrir un segundo con un doble clic. */
	private _IsEditorOpen: boolean = false;

	/** Servicio de avisos al usuario. */
	private readonly _Notification: NotificationService;

	//#endregion PRIVATE PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param dialog Servicio de diálogos de Angular Material.
	 * @param notification Servicio de avisos al usuario.
	 */
	constructor(dialog: MatDialog, notification: NotificationService) {
		this._Dialog = dialog;
		this._Notification = notification;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	/**
	 * Abre el editor de modelos y espera a que se cierre; después actualiza Inicio y, si el editor lo pide, muestra allí el modelo.
	 * @param modelId Modelo que se abre al cargar el editor. Con `ID_NUMERIC_UNDEFINED`, ninguno.
	 */
	public async OpenModelInEditor(modelId: number): Promise<void> {
		const args: BimModelEditorArgs = { Id: modelId };

		await this.openEditor<BimModelEditorComponent, BimModelEditorArgs, BimModelEditorResult>(
			BimModelEditorComponent,
			args,
			this._MODELS_TEXT,
			'OpenModelInEditor',
			(id: number): void => this.ShowModelInHome(id)
		);
	}

	/**
	 * Abre el editor de visualizaciones y espera a que se cierre; después actualiza Inicio y, si el editor lo pide, muestra allí la visualización.
	 * @param visualizationId Visualización que se abre al cargar el editor. Con `ID_NUMERIC_UNDEFINED`, ninguna.
	 */
	public async OpenVisualizationInEditor(visualizationId: number): Promise<void> {
		const args: VisualizationEditorArgs = { Id: visualizationId };

		await this.openEditor<VisualizationEditorComponent, VisualizationEditorArgs, VisualizationEditorResult>(
			VisualizationEditorComponent,
			args,
			this._VISUALIZATIONS_TEXT,
			'OpenVisualizationInEditor',
			(id: number): void => this.ShowVisualizationInHome(id)
		);
	}

	/**
	 * Registra las acciones de la pantalla de inicio, que acaba de ponerse en pantalla.
	 * @param access Acciones de la pantalla de inicio.
	 */
	public RegisterHome(access: IHomeAccess): void {
		this._HomeAccess = access;
	}

	/**
	 * Muestra un modelo en Inicio, con todas sus visualizaciones.
	 * @param modelId Identificador del modelo.
	 */
	public ShowModelInHome(modelId: number): void {
		if (CheckUtils.IsNull(this._HomeAccess)) {
			console.warn('QuickAccessService.ShowModelInHome() => la pantalla de inicio no está disponible');
		} else {
			try {
				this._HomeAccess.ShowModel(modelId);
			} catch (error: unknown) {
				// Un fallo al mostrar en Inicio no debe pasar por un fallo al abrir el editor, que ya se abrió y se cerró
				this.reportHomeFailure('ShowModelInHome', error);
			}
		}
	}

	/**
	 * Muestra una visualización en Inicio, sola sobre su modelo.
	 * @param visualizationId Identificador de la visualización.
	 */
	public ShowVisualizationInHome(visualizationId: number): void {
		if (CheckUtils.IsNull(this._HomeAccess)) {
			console.warn('QuickAccessService.ShowVisualizationInHome() => la pantalla de inicio no está disponible');
		} else {
			try {
				this._HomeAccess.ShowVisualization(visualizationId);
			} catch (error: unknown) {
				// Un fallo al mostrar en Inicio no debe pasar por un fallo al abrir el editor, que ya se abrió y se cerró
				this.reportHomeFailure('ShowVisualizationInHome', error);
			}
		}
	}

	/**
	 * Olvida las acciones de la pantalla de inicio, que se va a destruir. Si ya hay otras registradas, no hace nada.
	 * @param access Acciones que se registraron.
	 */
	public UnregisterHome(access: IHomeAccess): void {
		if (this._HomeAccess === access) {
			this._HomeAccess = null;
		} else {
			// Otra pantalla de inicio ya ha tomado el relevo
		}
	}

	//#endregion PUBLIC METHODS

	//#region PRIVATE METHODS

	/**
	 * Abre un editor y espera a que se cierre; después actualiza Inicio y, si el editor lo pide, muestra allí lo que tenía seleccionado.
	 * @param component Componente del editor.
	 * @param args Argumentos con los que se abre.
	 * @param ariaLabel Nombre accesible del editor.
	 * @param method Nombre del método público que lo abre, para el registro.
	 * @param showInHome Muestra en Inicio el elemento con el identificador indicado.
	 */
	private async openEditor<C, A, R extends { Action: EditorCloseAction; Id: number }>(
		component: ComponentType<C>,
		args: A,
		ariaLabel: string,
		method: string,
		showInHome: (id: number) => void
	): Promise<void> {
		if (this._IsEditorOpen) {
			console.warn(`QuickAccessService.${method}() => ya hay un editor abierto`);
		} else {
			let opener: HTMLElement | null = null;
			let result: R | undefined = undefined;

			this._IsEditorOpen = true;

			try {
				opener = this.releaseFocus();
				// Los tipos explícitos hacen que el compilador compruebe los argumentos y el resultado contra los que declara el editor
				const dialogRef: MatDialogRef<C, R> = this._Dialog.open<C, A, R>(component, {
					ariaLabel: ariaLabel,
					data: args,
					maxHeight: EDITOR_MAX_HEIGHT,
					maxWidth: EDITOR_MAX_WIDTH
				});

				result = await firstValueFrom(dialogRef.afterClosed(), { defaultValue: undefined });
			} finally {
				// Se libera en cuanto se cierra el editor, sin esperar a la red de la actualización de Inicio; y el foco vuelve aunque el diálogo no llegara a abrirse
				this._IsEditorOpen = false;
				this.restoreFocus(opener);
			}

			await this.refreshHome(result);

			if (!CheckUtils.IsUndefined(result) && result.Action === EditorCloseAction.SHOW_IN_HOME) {
				showInHome(result.Id);
			} else {
				// El editor se ha cerrado sin pedir nada más
			}
		}
	}

	/**
	 * Pide a Inicio que se actualice, si está en pantalla.
	 * @param result Lo que ha devuelto el editor al cerrarse. Si pide ver algo en Inicio, este no reabre el modelo que tuviera, porque va a mostrar otro.
	 */
	private async refreshHome(result: BimModelEditorResult | VisualizationEditorResult | undefined): Promise<void> {
		if (CheckUtils.IsNull(this._HomeAccess)) {
			// Inicio no está en pantalla: nada que actualizar
		} else {
			const willShowSomething: boolean = !CheckUtils.IsUndefined(result) && result.Action === EditorCloseAction.SHOW_IN_HOME;

			try {
				await this._HomeAccess.Refresh(!willShowSomething);
			} catch (error: unknown) {
				// Medida de prevención: un fallo al actualizar Inicio no debe pasar por un fallo del editor, que sí se abrió
				this.reportHomeFailure('refreshHome', error);
			}
		}
	}

	/**
	 * Quita el foco al elemento que lo tiene, para que pase al diálogo que se va a abrir.
	 * @returns El elemento que lo tenía, para devolvérselo al cerrarse el diálogo. Es `null` si ninguno lo tenía.
	 */
	private releaseFocus(): HTMLElement | null {
		let opener: HTMLElement | null = null;

		// El botón que abre el editor conserva el foco mientras el diálogo oculta la página a los lectores de pantalla
		if (document.activeElement instanceof HTMLElement) {
			opener = document.activeElement;
			opener.blur();
		} else {
			// Ningún elemento tiene el foco: no hay nada que quitar
		}

		return opener;
	}

	/**
	 * Deja constancia de un fallo al actualizar o mostrar algo en Inicio y avisa al usuario.
	 * @param method Nombre del método donde falló.
	 * @param error Error capturado.
	 */
	private reportHomeFailure(method: string, error: unknown): void {
		console.warn(`QuickAccessService.${method}() => Inicio no se ha podido actualizar o mostrar`, error);
		this._Notification.Send(this._HOME_REFRESH_ERROR_TEXT, NotificationLevel.WARNING);
	}

	/**
	 * Devuelve el foco al elemento que lo tenía antes de abrir el diálogo, si sigue en la página.
	 * @param opener Elemento que tenía el foco.
	 */
	private restoreFocus(opener: HTMLElement | null): void {
		if (!CheckUtils.IsNull(opener) && document.body.contains(opener)) {
			opener.focus();
		} else {
			// No había elemento o ya no está en la página: el foco se queda donde lo deje el diálogo
		}
	}

	//#endregion PRIVATE METHODS
}

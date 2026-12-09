import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTabsModule } from '@angular/material/tabs';

import {
	BimModelWorkspaceCompiledEvent,
	BimModelWorkspaceComponent
} from 'src/app/shared/components/bimModelWorkspace/bimModelWorkspace.component';
import { IBimModelWorkspaceAccess } from 'src/app/shared/definitions/bimModelViewer.definitions';
import { BimModelViewerConfiguration } from 'src/app/shared/models/bimModelViewer/bimModelViewerConfiguration.models';
import { EditorCardComponent } from 'src/app/shared/components/editorCard/editorCard.component';
import { EditorShellComponent } from 'src/app/shared/components/editorShell/editorShell.component';
import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import {
	BimModelEditorArgs,
	BimModelEditorResult,
	ConfirmDialogType,
	EditorCloseAction
} from 'src/app/shared/definitions/dialogs.definitions';
import { InvalidDirective } from 'src/app/shared/directives/invalid.directive';
import { ReadOnlyDirective } from 'src/app/shared/directives/readOnly.directive';
import { IconName } from 'src/app/shared/definitions/icons.definitions';
import { NotificationLevel } from 'src/app/shared/definitions/notifications.definitions';
import { Permission } from 'src/app/shared/definitions/user.definitions';
import { BimModel } from 'src/app/shared/models/bimModel/bimModel.models';
import { ConfirmDialogService } from 'src/app/shared/services/confirmDialog.service';
import { DataAccessService } from 'src/app/shared/services/dataAccess.service';
import { NotificationService } from 'src/app/shared/services/notification.service';
import { ApplicationSettingsManager } from 'src/app/shared/utils/applicationSettings/applicationSettingsManager.utils';
import { BimModelUtils } from 'src/app/shared/utils/bimModel/bimModelUtils.utils';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { ErrorUtils } from 'src/app/shared/utils/error.utils';
import { HttpRequestCanceller } from 'src/app/shared/utils/httpRequestCanceller.utils';
import { IconsUtils } from 'src/app/shared/utils/icons.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { RequestUtils } from 'src/app/shared/utils/request.utils';
import { StringUtils } from 'src/app/shared/utils/string.utils';
import { LoggedUserManager } from 'src/app/shared/utils/session/loggedUserManager.utils';
import { TryGetResult } from 'src/app/shared/models/common/tryGetResult.models';
import { BimModelValidator } from 'src/app/validators/bimModel/bimModel.validator';
import { ValidationResult } from 'src/app/validators/common/validationResult/validationResult.models';

/** Ficha de un modelo en la lista del editor, con lo que la plantilla necesita ya calculado. */
type BimModelListItem = {
	FileText: string;
	IsSelected: boolean;
	Model: BimModel;
};

/** Pestañas del detalle del editor. */
enum BimModelEditorTab {
	GENERAL = 'GENERAL',
	PREVIEW = 'PREVIEW'
}

/** Pestaña del detalle con lo que la plantilla necesita ya calculado. */
type BimModelEditorTabItem = {
	Id: BimModelEditorTab;
	IsSelected: boolean;
	Text: string;
};

/** Editor de los modelos BIM: lista de modelos, sus datos generales con la carga del fichero IFC y su previsualización 3D. */
@Component({
	selector: 'app-bim-model-editor',
	imports: [
		BimModelWorkspaceComponent,
		EditorCardComponent,
		EditorShellComponent,
		FormsModule,
		InvalidDirective,
		MatFormFieldModule,
		MatInputModule,
		MatProgressBarModule,
		MatTabsModule,
		ReadOnlyDirective
	],
	templateUrl: './bimModelEditor.component.html',
	styleUrl: './bimModelEditor.component.scss'
})
export class BimModelEditorComponent implements OnDestroy, OnInit {
	//#region PUBLIC CONSTANTS

	/** Extensión que debe tener el fichero del modelo. */
	public readonly FILE_EXTENSION: string = '.ifc';

	//#region LANGUAGE TEXTS

	/** Etiqueta de la descripción. */
	public readonly DESCRIPTION_TEXT: string = LanguageManager.GetText('WEB_DESCRIPTION');

	/** Texto de la zona donde se suelta o se elige el fichero IFC. */
	public readonly DROP_FILE_TEXT: string = LanguageManager.GetText('BME_DROP_FILE');

	/** Título de la pestaña de datos generales. */
	public readonly GENERAL_TEXT: string = LanguageManager.GetText('WEB_GENERAL');

	/** Etiqueta del nombre. */
	public readonly NAME_TEXT: string = LanguageManager.GetText('WEB_NAME');

	/** Texto mientras se carga la lista o el visor. */
	public readonly LOADING_TEXT: string = LanguageManager.GetText('WEB_LOADING');

	/** Texto cuando no hay ningún modelo en la lista. */
	public readonly NO_MODELS_TEXT: string = LanguageManager.GetText('WEB_NO_MODELS');

	/** Texto cuando no hay ningún modelo seleccionado. */
	public readonly NO_SELECTION_TEXT: string = LanguageManager.GetText('BME_NO_SELECTION');

	/** Etiqueta de las observaciones. */
	public readonly OBSERVATIONS_TEXT: string = LanguageManager.GetText('WEB_OBSERVATIONS');

	/** Título de la pestaña de previsualización. */
	public readonly PREVIEW_TEXT: string = LanguageManager.GetText('WEB_PREVIEW');

	/** Texto de ayuda del buscador. */
	public readonly SEARCH_TEXT: string = LanguageManager.GetText('BME_SEARCH');

	/** Título del editor. */
	public readonly TITLE_TEXT: string = LanguageManager.GetText('WEB_MODELS');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	//#region LANGUAGE TEXTS

	/** Aviso de que el modelo se ha añadido. */
	private readonly _ADDED_TEXT: string = LanguageManager.GetText('BME_ADDED');

	/** Aviso de que el modelo se ha eliminado. */
	private readonly _DELETED_TEXT: string = LanguageManager.GetText('BME_DELETED');

	/** Aviso de que el modelo se ha modificado. */
	private readonly _UPDATED_TEXT: string = LanguageManager.GetText('BME_UPDATED');

	/** Pregunta de confirmación del borrado, con el nombre del modelo en `{0}`. */
	private readonly _DELETE_CONFIRM_TEXT: string = LanguageManager.GetText('BME_DELETE_CONFIRM');

	/** Aviso de que no se ha podido borrar el modelo. */
	private readonly _DELETE_ERROR_TEXT: string = LanguageManager.GetText('BME_DELETE_ERROR');

	/** Pregunta de confirmación para descartar los cambios sin guardar. */
	private readonly _DISCARD_CONFIRM_TEXT: string = LanguageManager.GetText('WEB_DISCARD_CONFIRM');

	/** Aviso de que no se han podido cargar los modelos. */
	private readonly _LOAD_ERROR_TEXT: string = LanguageManager.GetText('WEB_BIM_MODELS_LOAD_ERROR');

	/** Texto del fichero pendiente de subir, con su nombre en `{0}`. */
	private readonly _PENDING_FILE_TEXT: string = LanguageManager.GetText('BME_PENDING_FILE');

	/** Aviso de que no se ha podido guardar el modelo. */
	private readonly _SAVE_ERROR_TEXT: string = LanguageManager.GetText('BME_SAVE_ERROR');

	/** Pregunta de confirmación antes de cerrar el editor para ver el modelo en Inicio, con su nombre en `{0}`. */
	private readonly _SHOW_IN_HOME_CONFIRM_TEXT: string = LanguageManager.GetText('BME_SHOW_IN_HOME_CONFIRM');

	/** Aviso de que el modelo se ha guardado pero no se ha podido subir su fichero. */
	private readonly _UPLOAD_ERROR_TEXT: string = LanguageManager.GetText('BME_UPLOAD_ERROR');

	/** Aviso de que el modelo se ha guardado pero el API ha rechazado su fichero por demasiado grande. */
	private readonly _UPLOAD_TOO_LARGE_TEXT: string = LanguageManager.GetText('BME_UPLOAD_TOO_LARGE');

	/** Mensaje de la subida del fichero, con el porcentaje en `{0}`. */
	private readonly _UPLOADING_TEXT: string = LanguageManager.GetText('BME_UPLOADING');

	/** Texto de un modelo sin fichero IFC. */
	private readonly _NO_FILE_TEXT: string = LanguageManager.GetText('BME_NO_FILE');

	//#endregion LANGUAGE TEXTS

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** `true` si el usuario puede borrar modelos: si no, el editor no muestra el botón de borrar. */
	public CanDelete: boolean = LoggedUserManager.HasPermission(Permission.BIM_MODELS_DELETE);

	/** `true` si el modelo seleccionado tiene fichero IFC: sin él, Inicio no puede mostrarlo. */
	public CanShowSelectionInHome: boolean = false;

	/** Datos del modelo abierto: son los que se editan, y solo se guardan al pulsar guardar. */
	public Draft: BimModel = this.createEmptyModel();

	/** Mensajes de las reglas rotas en la última validación. Una lista nueva abre el panel de errores. */
	public ErrorMessages: string[] = [];

	/** `true` una vez abierta la pestaña de previsualización: desde entonces su visor existe y solo se oculta. */
	public HasOpenedPreview: boolean = false;

	/** `true` si hay un modelo seleccionado en la lista. */
	public HasSelection: boolean = false;

	/** `true` si hay un modelo abierto (seleccionado o nuevo): se muestra su detalle. */
	public HasDetail: boolean = false;

	/** `true` si hay algún modelo que mostrar en la lista. */
	public HasItems: boolean = false;

	/** `true` mientras se guarda o se borra: se bloquean los botones. */
	public IsBusy: boolean = false;

	/** `true` mientras se carga la lista de modelos: se muestra una barra de carga y el resto sigue disponible. */
	public IsLoadingList: boolean = true;

	/** `true` mientras se edita (o se añade) un modelo. */
	public IsEditing: boolean = false;

	/** `true` si la pestaña de datos generales no es la que se ve. */
	public IsGeneralHidden: boolean = false;

	/** `true` si la pestaña de previsualización no es la que se ve. */
	public IsPreviewHidden: boolean = true;

	/** `true` si el detalle solo se puede leer. */
	public IsReadOnly: boolean = true;

	/** Fichas de la lista, ya filtradas por el buscador. */
	public ListItems: BimModelListItem[] = [];

	/** Icono de las fichas de la lista. */
	public ModelIcon: string = IconsUtils.GetUrl(IconName.DEPLOYED_CODE);

	/** `true` si el nombre tiene una regla rota y debe verse en rojo. */
	public NameInvalid: boolean = false;

	/** Texto del fichero elegido que se subirá al guardar. Vacío si no hay ninguno. */
	public PendingFileText: string = STRING_UNDEFINED;

	/** `true` mientras se sube el fichero IFC. */
	public ShowUpload: boolean = false;

	/** Pestañas del detalle, con cuál está abierta. */
	public Tabs: BimModelEditorTabItem[] = [];

	/** Porcentaje de la subida del fichero IFC. */
	public UploadPercent: number = 0;

	/** Mensaje de la subida con su porcentaje. */
	public UploadText: string = STRING_UNDEFINED;

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Llamadas al API. */
	private readonly _DataAccess: DataAccessService;

	/** Diálogo que contiene el editor, para cerrarlo. */
	private readonly _DialogRef: MatDialogRef<BimModelEditorComponent, BimModelEditorResult>;

	/** Hace las preguntas de confirmación. */
	private readonly _Confirm: ConfirmDialogService;

	/** Identificador del modelo que se abre al cargar la lista. Es `ID_NUMERIC_UNDEFINED` si no hay que abrir ninguno. */
	private _InitialId: number;

	/** `true` si hay cambios sin guardar en el detalle. */
	private _IsDirty: boolean = false;

	/** `true` si, en el guardado en curso, los datos del modelo ya se han guardado (solo falta, si lo hay, el fichero). */
	private _IsDataSaved: boolean = false;

	/** `true` si el modelo abierto es nuevo y aún no se ha guardado. */
	private _IsNew: boolean = false;

	/** Avisa al usuario de los fallos. */
	private readonly _Notification: NotificationService;

	/** Todos los modelos, sin filtrar. */
	private _Models: BimModel[] = [];

	/** Fichero elegido que se subirá al guardar. Es `null` si no hay ninguno. */
	private _PendingFile: File | null = null;

	/** Acceso para operar el visor de la previsualización. Es `null` mientras la pestaña de previsualización no está abierta. */
	private _PreviewAccess: IBimModelWorkspaceAccess | null = null;

	/** Indica si cambió lo que debe mostrar la previsualización mientras estaba oculta. */
	private _PreviewIsOutdated: boolean = false;

	/** Corta las peticiones pendientes al cambiar de modelo y al cerrar el editor. */
	private readonly _Canceller: HttpRequestCanceller = new HttpRequestCanceller();

	/** Texto del buscador, en minúsculas. */
	private _SearchText: string = STRING_UNDEFINED;

	/** Modelo seleccionado en la lista. Es `null` si no hay ninguno, o si se está añadiendo uno nuevo. */
	private _Selected: BimModel | null = null;

	/** Valida los datos del modelo y el fichero que se elige. */
	private readonly _Validator: BimModelValidator = new BimModelValidator();

	//#endregion PRIVATE PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param dataAccess Llamadas al API.
	 * @param dialogRef Diálogo que contiene el editor.
	 * @param confirm Hace las preguntas de confirmación.
	 * @param notification Avisa al usuario de los fallos.
	 * @param data Datos con los que se abre el editor.
	 */
	constructor(
		dataAccess: DataAccessService,
		dialogRef: MatDialogRef<BimModelEditorComponent, BimModelEditorResult>,
		confirm: ConfirmDialogService,
		notification: NotificationService,
		@Inject(MAT_DIALOG_DATA) data: BimModelEditorArgs
	) {
		this._Confirm = confirm;
		this._DataAccess = dataAccess;
		this._DialogRef = dialogRef;
		this._InitialId = data.Id;
		this._Notification = notification;
		this.setTab(BimModelEditorTab.GENERAL);
	}

	//#endregion CONSTRUCTOR

	//#region ANGULAR LIFECYCLE

	public ngOnDestroy(): void {
		this._Canceller.Destroy();
		this._PreviewAccess = null;
	}

	public ngOnInit(): void {
		this.loadModels();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public async OnAddClicked(): Promise<void> {
		if (await this.confirmDiscard()) {
			this.setTab(BimModelEditorTab.GENERAL);
			this.openModel(null);
			this._IsNew = true;
			this.setEditing(true);
			this.refreshDetail();
		} else {
			// El usuario prefiere seguir con lo que estaba editando
		}
	}

	public async OnBackClicked(): Promise<void> {
		if (!this.IsBusy && (await this.confirmDiscard())) {
			this.openModel(null);
		} else {
			// Hay una operación en curso o el usuario prefiere seguir con lo que estaba editando
		}
	}

	public async OnCloseRequested(): Promise<void> {
		if (!this.IsBusy && (await this.confirmDiscard())) {
			this._DialogRef.close();
		} else {
			// Hay una operación en curso o el usuario prefiere seguir con lo que estaba editando
		}
	}

	public OnDescriptionChanged(description: string): void {
		this.Draft.Description = description;
		this._IsDirty = true;
	}

	public async OnDeleteClicked(): Promise<void> {
		if (!CheckUtils.IsNull(this._Selected)) {
			const model: BimModel = this._Selected;

			if (await this._Confirm.Show(StringUtils.Format(this._DELETE_CONFIRM_TEXT, [model.Name]), ConfirmDialogType.DANGER)) {
				await this.deleteModel(model);
			} else {
				// El usuario cancela el borrado
			}
		} else {
			// No hay nada que borrar
		}
	}

	public async OnDiscardClicked(): Promise<void> {
		if (await this.confirmDiscard()) {
			this.openModel(this._Selected);
		} else {
			// El usuario prefiere seguir con lo que estaba editando
		}
	}

	public OnEditClicked(): void {
		this.setEditing(true);
	}

	public OnFileDragOver(event: DragEvent): void {
		// Sin esto el navegador no permite soltar el fichero
		event.preventDefault();
	}

	public OnFileDropped(event: DragEvent): void {
		event.preventDefault();

		const file: File | undefined = event.dataTransfer?.files[0];

		if (!CheckUtils.IsNullOrUndefined(file)) {
			this.selectFile(file);
		} else {
			// No se ha soltado ningún fichero
		}
	}

	public OnFileSelected(event: Event): void {
		const input: HTMLInputElement = event.target as HTMLInputElement;
		const file: File | undefined = input.files?.[0];

		if (!CheckUtils.IsNullOrUndefined(file)) {
			this.selectFile(file);
		} else {
			// No se ha elegido ningún fichero
		}

		// Así se puede volver a elegir el mismo fichero
		input.value = STRING_UNDEFINED;
	}

	public OnNameChanged(name: string): void {
		this.Draft.Name = name;
		this.NameInvalid = false;
		this._IsDirty = true;
	}

	public OnObservationsChanged(observations: string): void {
		this.Draft.Observations = observations;
		this._IsDirty = true;
	}

	public async OnModelSelected(model: BimModel): Promise<void> {
		if (!this.IsBusy && (await this.confirmDiscard())) {
			this.openModel(model);
		} else {
			// Hay una operación en curso o el usuario prefiere seguir con lo que estaba editando
		}
	}

	public OnPreviewCompiled(event: BimModelWorkspaceCompiledEvent): void {
		this._PreviewAccess = event.Access;
		this.showPreview();
	}

	public async OnSaveClicked(): Promise<void> {
		const validation: ValidationResult = this._Validator.Validate(this.Draft);

		this.ErrorMessages = validation.GetMessages();
		this.NameInvalid = validation.HasField(BimModelValidator.NAME);

		if (validation.IsValid()) {
			await this.saveModel();
		} else {
			// Hay reglas rotas: se muestran en el panel de errores y no se guarda
		}
	}

	public OnSearchChanged(text: string): void {
		this._SearchText = text.trim().toLowerCase();
		this.refreshList();
	}

	public async OnShowInHomeClicked(): Promise<void> {
		if (!this.IsBusy && !CheckUtils.IsNull(this._Selected)) {
			const model: BimModel = this._Selected;

			// Se pregunta primero para que un clic sin querer no cierre el editor; si hay cambios sin guardar, después se pregunta por ellos
			if (
				(await this._Confirm.Show(
					StringUtils.Format(this._SHOW_IN_HOME_CONFIRM_TEXT, [model.Name]),
					ConfirmDialogType.QUESTION
				)) &&
				(await this.confirmDiscard())
			) {
				this._DialogRef.close({ Action: EditorCloseAction.SHOW_IN_HOME, Id: model.Id });
			} else {
				// El usuario prefiere seguir en el editor
			}
		} else {
			// Hay una operación en curso o no hay ningún modelo seleccionado
		}
	}

	public OnTabSelected(tab: BimModelEditorTab): void {
		this.setTab(tab);
	}

	//#endregion SUBSCRIBERS

	//#region PRIVATE METHODS

	/**
	 * Si hay cambios sin guardar, pregunta si se descartan.
	 * @returns `true` si se puede seguir (no había cambios o el usuario acepta descartarlos).
	 */
	private async confirmDiscard(): Promise<boolean> {
		let result: boolean = true;

		if (this.IsEditing && this._IsDirty) {
			result = await this._Confirm.Show(this._DISCARD_CONFIRM_TEXT, ConfirmDialogType.QUESTION);
		} else {
			// No hay cambios que perder
		}

		return result;
	}

	/** Crea un modelo en blanco, para el detalle cuando no hay ninguno abierto o se está añadiendo uno. */
	private createEmptyModel(): BimModel {
		return BimModelUtils.CreateEmpty();
	}

	/**
	 * Borra un modelo y lo quita de la lista.
	 * @param model Modelo a borrar.
	 */
	private async deleteModel(model: BimModel): Promise<void> {
		this.setBusy(true);

		try {
			const result: TryGetResult<void> = await RequestUtils.AwaitRequest(
				this._DataAccess.BimModels.Delete(model.Id, false),
				this._Canceller
			);

			if (result.Success) {
				this._Models = this._Models.filter((item: BimModel): boolean => item.Id !== model.Id);
				this.openModel(null);
				this._Notification.Send(this._DELETED_TEXT, NotificationLevel.SUCCESS);
			} else {
				// Petición cancelada: no hay nada que hacer
			}
		} catch (error) {
			this._Notification.SendApiError(error, this._DELETE_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`BimModelEditorComponent.deleteModel() => ${ErrorUtils.GetMessage(error)}`);
		} finally {
			this.setBusy(false);
		}
	}

	/** Carga la lista de modelos. */
	private async loadModels(): Promise<void> {
		try {
			const result: TryGetResult<BimModel[]> = await RequestUtils.AwaitRequest(
				this._DataAccess.BimModels.GetAll(),
				this._Canceller
			);

			if (result.Success) {
				this._Models = result.Result as BimModel[];
				this.refreshList();
				this.openInitialModel();
			} else {
				// Petición cancelada: no hay nada que hacer
			}
		} catch (error) {
			this._Notification.SendApiError(error, this._LOAD_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`BimModelEditorComponent.loadModels() => ${ErrorUtils.GetMessage(error)}`);
		} finally {
			// Si no se ha podido cargar, la lista se queda vacía: el editor sigue siendo usable
			this.IsLoadingList = false;
		}
	}

	/** Abre el modelo con el que se abrió el editor, si existe y el usuario aún no ha empezado a editar, y no vuelve a hacerlo. */
	private openInitialModel(): void {
		const model: BimModel | undefined = this._Models.find((item: BimModel): boolean => item.Id === this._InitialId);

		this._InitialId = ID_NUMERIC_UNDEFINED;

		if (CheckUtils.IsUndefined(model)) {
			// No había ninguno que abrir o ya no existe
		} else if (this.IsEditing || this._IsNew || this._IsDirty) {
			// La lista llegó cuando el usuario ya había empezado a añadir o editar: abrir otro modelo le haría perder sus cambios
		} else {
			this.openModel(model);
		}
	}

	/**
	 * Abre un modelo en el detalle, sin edición y sin cambios pendientes.
	 * @param model Modelo a abrir. Con `null`, el detalle queda cerrado.
	 */
	private openModel(model: BimModel | null): void {
		// Lo que estuviera descargándose del modelo anterior ya no hace falta
		this._Canceller.Cancel();

		this._IsDirty = false;
		this._IsNew = false;
		this._PendingFile = null;
		this._Selected = model;
		this.Draft = CheckUtils.IsNull(model) ? this.createEmptyModel() : this.cloneModel(model);
		this.ErrorMessages = [];
		this.NameInvalid = false;
		this.PendingFileText = STRING_UNDEFINED;
		this.setEditing(false);
		this.refreshDetail();
		this.refreshList();
		this.showPreview();
	}

	/**
	 * Hace una copia de un modelo, para editarla sin tocar el original hasta guardar.
	 * @param model Modelo a copiar.
	 */
	private cloneModel(model: BimModel): BimModel {
		return new BimModel(model.Id, model.Name, model.Description, model.Observations, model.FileName, model.FileSize);
	}

	/** Deja calculado lo que la plantilla necesita del modelo abierto. */
	private refreshDetail(): void {
		this.HasDetail = !CheckUtils.IsNull(this._Selected) || this._IsNew;
		this.HasSelection = !CheckUtils.IsNull(this._Selected);
		this.CanShowSelectionInHome = !CheckUtils.IsNull(this._Selected) && this._Selected.FileName !== STRING_UNDEFINED;
	}

	/** Deja calculadas las fichas de la lista: ordenadas por nombre y filtradas por el buscador. */
	private refreshList(): void {
		const selectedId: number = CheckUtils.IsNull(this._Selected) ? ID_NUMERIC_UNDEFINED : this._Selected.Id;

		this.ListItems = this._Models
			.filter(
				(model: BimModel): boolean =>
					model.Name.toLowerCase().includes(this._SearchText) ||
					model.Description.toLowerCase().includes(this._SearchText) ||
					model.FileName.toLowerCase().includes(this._SearchText)
			)
			.sort((a: BimModel, b: BimModel): number => a.Name.localeCompare(b.Name))
			.map((model: BimModel): BimModelListItem => ({
				FileText: model.FileName === STRING_UNDEFINED ? this._NO_FILE_TEXT : model.FileName,
				IsSelected: model.Id === selectedId,
				Model: model
			}));
		this.HasItems = this.ListItems.length > 0;
	}

	/** Guarda los datos del modelo abierto y, si se ha elegido, sube su fichero IFC. */
	private async saveModel(): Promise<void> {
		const wasNew: boolean = this._IsNew;

		this.setBusy(true);
		this._IsDataSaved = false;

		try {
			let saved: BimModel | null = await this.saveModelData();

			// A partir de aquí el modelo ya existe en el API (y la lista lo muestra): si falla la subida del fichero, no se ha perdido
			this._IsDataSaved = !CheckUtils.IsNull(saved);

			if (!CheckUtils.IsNull(saved) && !CheckUtils.IsNull(this._PendingFile)) {
				saved = await this.uploadFile(saved.Id, this._PendingFile);
			} else {
				// No hay fichero que subir
			}

			if (!CheckUtils.IsNull(saved)) {
				this.upsertModel(saved);
				this.openModel(saved);
				this._Notification.Send(wasNew ? this._ADDED_TEXT : this._UPDATED_TEXT, NotificationLevel.SUCCESS);
			} else {
				// Petición cancelada: no hay nada que hacer
			}
		} catch (error) {
			if (this._IsDataSaved) {
				// El modelo ya está creado o modificado: solo ha fallado el fichero, y se puede reintentar al guardar de nuevo
				const isTooLarge: boolean = error instanceof HttpErrorResponse && error.status === HttpStatusCode.PayloadTooLarge;

				this._Notification.SendApiError(
					error,
					isTooLarge ? this._UPLOAD_TOO_LARGE_TEXT : this._UPLOAD_ERROR_TEXT,
					NotificationLevel.DANGER
				);
				this.refreshDetail();
			} else {
				this._Notification.SendApiError(error, this._SAVE_ERROR_TEXT, NotificationLevel.DANGER);
			}

			console.warn(`BimModelEditorComponent.saveModel() => ${ErrorUtils.GetMessage(error)}`);
		} finally {
			this.setBusy(false);
			this.ShowUpload = false;
		}
	}

	/**
	 * Crea o modifica el modelo con los datos del detalle. El modelo guardado queda como el seleccionado, para que un fallo
	 * posterior (la subida del fichero) no lo duplique al volver a guardar ni descarte hasta los datos antiguos.
	 * @returns El modelo guardado, o `null` si la petición se canceló.
	 */
	private async saveModelData(): Promise<BimModel | null> {
		let result: BimModel | null = null;
		const response: TryGetResult<BimModel> = this._IsNew
			? await RequestUtils.AwaitRequest(this._DataAccess.BimModels.Add(this.Draft), this._Canceller)
			: await RequestUtils.AwaitRequest(this._DataAccess.BimModels.Update(this.Draft.Id, this.Draft), this._Canceller);

		if (response.Success) {
			result = response.Result as BimModel;

			if (this._IsNew) {
				this._IsNew = false;
				this.Draft.Id = result.Id;
			} else {
				// Ya existía: solo se actualiza el seleccionado
			}

			// Si después falla la subida del fichero, descartar debe volver a lo ya guardado
			this._Selected = result;
			this.upsertModel(result);
		} else {
			// Petición cancelada: no hay nada que hacer
		}

		return result;
	}

	/**
	 * Valida el fichero elegido y lo deja pendiente de subir. Si no es válido, lo descarta y avisa al usuario.
	 * @param file Fichero elegido o soltado.
	 */
	private selectFile(file: File): void {
		const validation: ValidationResult = this._Validator.ValidateFile(
			file.name,
			this.FILE_EXTENSION,
			file.size,
			ApplicationSettingsManager.GetBimModelMaxFileSizeMegabytes()
		);

		if (validation.IsValid()) {
			this._PendingFile = file;
			this._IsDirty = true;
			this.PendingFileText = StringUtils.Format(this._PENDING_FILE_TEXT, [file.name]);
		} else {
			this._Notification.Send(validation.GetMessages().join(' '), NotificationLevel.WARNING);
		}
	}

	/**
	 * Marca si hay un guardado o un borrado en curso. Mientras lo hay, el diálogo no se puede cerrar (ni con Escape ni
	 * pulsando fuera), porque al cerrarse se cancelarían las peticiones y el modelo podría quedar a medias.
	 * @param isBusy `true` si hay una operación en curso.
	 */
	private setBusy(isBusy: boolean): void {
		this.IsBusy = isBusy;
		this._DialogRef.disableClose = isBusy;
	}

	/**
	 * Cambia la pestaña que se ve.
	 * @param tab Pestaña que pasa a verse.
	 */
	private setTab(tab: BimModelEditorTab): void {
		this.IsGeneralHidden = tab !== BimModelEditorTab.GENERAL;
		this.IsPreviewHidden = tab !== BimModelEditorTab.PREVIEW;
		// El visor de la previsualización se crea al abrirla por primera vez y desde entonces solo se oculta
		this.HasOpenedPreview = this.HasOpenedPreview || tab === BimModelEditorTab.PREVIEW;
		this.Tabs = [
			{ Id: BimModelEditorTab.GENERAL, IsSelected: tab === BimModelEditorTab.GENERAL, Text: this.GENERAL_TEXT },
			{ Id: BimModelEditorTab.PREVIEW, IsSelected: tab === BimModelEditorTab.PREVIEW, Text: this.PREVIEW_TEXT }
		];

		if (tab === BimModelEditorTab.PREVIEW && this._PreviewIsOutdated) {
			// Mientras estaba oculta cambió lo que debe mostrar
			this.showPreview();
		} else {
			// La previsualización está al día o sigue oculta
		}
	}

	/**
	 * Entra o sale del modo edición.
	 * @param isEditing `true` para editar.
	 */
	private setEditing(isEditing: boolean): void {
		this.IsEditing = isEditing;
		this.IsReadOnly = !isEditing;
	}

	/** Pide al visor de la previsualización, si está abierto, que muestre el fichero elegido o, si no hay, el del modelo abierto. */
	private showPreview(): void {
		const model: BimModel | null = this._Selected;

		this._PreviewIsOutdated = false;

		if (CheckUtils.IsNull(this._PreviewAccess)) {
			// La pestaña de previsualización no está abierta: se mostrará al abrirla
		} else if (this.IsPreviewHidden) {
			// Está oculta: no se carga nada hasta que se vea de nuevo
			this._PreviewIsOutdated = true;
		} else if (!CheckUtils.IsNull(this._PendingFile)) {
			// Aún no está subido: se previsualiza el fichero local, y al guardar o descartar se vuelve a pedir el del modelo
			this._PreviewAccess.SetContent(this._PendingFile, new BimModelViewerConfiguration(ID_NUMERIC_UNDEFINED));
		} else if (!CheckUtils.IsNull(model) && model.FileName !== STRING_UNDEFINED) {
			this._PreviewAccess.SetModel(model, new BimModelViewerConfiguration(model.Id));
		} else {
			// No hay modelo con fichero que previsualizar
			this._PreviewAccess.ClearModel();
		}
	}

	/**
	 * Sube el fichero IFC de un modelo, mostrando el progreso.
	 * @param id Identificador del modelo.
	 * @param file Fichero IFC.
	 * @returns El modelo con su fichero ya actualizado, o `null` si la petición se canceló.
	 */
	private async uploadFile(id: number, file: File): Promise<BimModel | null> {
		let result: BimModel | null = null;

		this.ShowUpload = true;
		this.UploadPercent = 0;
		this.UploadText = StringUtils.Format(this._UPLOADING_TEXT, ['0']);

		const response: TryGetResult<BimModel> = await RequestUtils.AwaitRequestWithProgress(
			this._DataAccess.BimModels.SetContent(id, file),
			this._Canceller,
			(percent: number): void => {
				this.UploadPercent = percent;
				this.UploadText = StringUtils.Format(this._UPLOADING_TEXT, [String(percent)]);
			}
		);

		if (response.Success) {
			result = response.Result as BimModel;
		} else {
			// Petición cancelada: no hay nada que hacer
		}

		return result;
	}

	/**
	 * Añade el modelo a la lista o, si ya estaba, lo sustituye.
	 * @param model Modelo guardado.
	 */
	private upsertModel(model: BimModel): void {
		const index: number = this._Models.findIndex((item: BimModel): boolean => item.Id === model.Id);

		if (index >= 0) {
			this._Models[index] = model;
		} else {
			this._Models.push(model);
		}

		this.refreshList();
	}

	//#endregion PRIVATE METHODS
}

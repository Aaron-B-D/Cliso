import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { HomeModelCardComponent, HomeModelItem } from 'src/app/modules/home/components/modelCard/modelCard.component';
import {
	HomeVisualizationCardComponent,
	HomeVisualizationItem
} from 'src/app/modules/home/components/visualizationCard/visualizationCard.component';
import {
	BimModelWorkspaceCompiledEvent,
	BimModelWorkspaceComponent
} from 'src/app/shared/components/bimModelWorkspace/bimModelWorkspace.component';
import { IBimModelWorkspaceAccess } from 'src/app/shared/definitions/bimModelViewer.definitions';
import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { ConfirmDialogType } from 'src/app/shared/definitions/dialogs.definitions';
import { IconName } from 'src/app/shared/definitions/icons.definitions';
import { NotificationLevel } from 'src/app/shared/definitions/notifications.definitions';
import { IHomeAccess } from 'src/app/shared/definitions/quickAccess.definitions';
import { Permission } from 'src/app/shared/definitions/user.definitions';
import {
	VISUALIZATION_DEPTH_WITH_PIECES,
	VISUALIZATION_DEPTH_WITHOUT_PIECES,
	VisualizationListItem
} from 'src/app/shared/definitions/visualization.definitions';
import { BimModel } from 'src/app/shared/models/bimModel/bimModel.models';
import { BimModelViewerConfiguration } from 'src/app/shared/models/bimModelViewer/bimModelViewerConfiguration.models';
import { BimModelViewerStyle } from 'src/app/shared/models/bimModelViewer/bimModelViewerStyle.models';
import { TryGetResult } from 'src/app/shared/models/common/tryGetResult.models';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { OverflowDirective } from 'src/app/shared/directives/overflow.directive';
import { ConfirmDialogService } from 'src/app/shared/services/confirmDialog.service';
import { DataAccessService } from 'src/app/shared/services/dataAccess.service';
import { NotificationService } from 'src/app/shared/services/notification.service';
import { QuickAccessService } from 'src/app/shared/services/quickAccess.service';
import { ApplicationSettingsManager } from 'src/app/shared/utils/applicationSettings/applicationSettingsManager.utils';
import { BimModelUtils } from 'src/app/shared/utils/bimModel/bimModelUtils.utils';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { ErrorUtils } from 'src/app/shared/utils/error.utils';
import { HttpRequestCanceller } from 'src/app/shared/utils/httpRequestCanceller.utils';
import { IconsUtils } from 'src/app/shared/utils/icons.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { LocalStorageManager } from 'src/app/shared/utils/localStorage/localStorageManager.utils';
import { RequestUtils } from 'src/app/shared/utils/request.utils';
import { LoggedUserManager } from 'src/app/shared/utils/session/loggedUserManager.utils';
import { StringUtils } from 'src/app/shared/utils/string.utils';
import { VisualizationListUtils } from 'src/app/shared/utils/visualization/visualizationList.utils';

/** Pantalla principal de la aplicación: el buscador de modelos y visualizaciones. */
@Component({
	selector: 'app-home',
	imports: [
		BimModelWorkspaceComponent,
		FormsModule,
		HomeModelCardComponent,
		HomeVisualizationCardComponent,
		MatButtonModule,
		MatFormFieldModule,
		MatInputModule,
		MatProgressBarModule,
		MatTooltipModule,
		OverflowDirective
	],
	templateUrl: './home.component.html',
	styleUrl: './home.component.scss'
})
export class HomeComponent implements OnDestroy, OnInit {
	//#region PUBLIC CONSTANTS

	//#region LANGUAGE TEXTS

	/** Botón para volver del modelo abierto a la lista. */
	public readonly BACK_TEXT: string = LanguageManager.GetText('WEB_BACK_TO_LIST');

	/** Texto mientras se cargan los modelos. */
	public readonly LOADING_TEXT: string = LanguageManager.GetText('WEB_LOADING');

	/** Texto de ayuda del buscador. */
	public readonly SEARCH_PLACEHOLDER: string = LanguageManager.GetText('HOME_SEARCH_PLACEHOLDER');

	/** Botón que pasa de ver una sola visualización a ver el modelo con todas las suyas. */
	public readonly SHOW_ALL_TEXT: string = LanguageManager.GetText('HOME_SHOW_ALL');

	/** Título de la pantalla, oculto visualmente. */
	public readonly TITLE: string = LanguageManager.GetText('WEB_HOME');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	/** Cada cuántos milisegundos se comprueba si hay modelos nuevos. */
	private readonly _REFRESH_INTERVAL: number = ApplicationSettingsManager.GetBimModelsRefreshInterval();

	//#region LANGUAGE TEXTS

	/** Pregunta de confirmación antes de abrir el modelo en su editor, con su nombre en `{0}`. */
	private readonly _EDIT_MODEL_CONFIRM_TEXT: string = LanguageManager.GetText('HOME_EDIT_MODEL_CONFIRM');

	/** Tooltip del botón que abre el modelo en su editor, con su nombre en `{0}`. */
	private readonly _EDIT_MODEL_TOOLTIP_TEXT: string = LanguageManager.GetText('HOME_EDIT_MODEL_TOOLTIP');

	/** Pregunta de confirmación antes de abrir la visualización en su editor, con su nombre en `{0}`. */
	private readonly _EDIT_VISUALIZATION_CONFIRM_TEXT: string = LanguageManager.GetText('HOME_EDIT_VISUALIZATION_CONFIRM');

	/** Tooltip del botón que abre la visualización en su editor, con su nombre en `{0}`. */
	private readonly _EDIT_VISUALIZATION_TOOLTIP_TEXT: string = LanguageManager.GetText('HOME_EDIT_VISUALIZATION_TOOLTIP');

	/** Aviso de que no se ha podido abrir el editor. */
	private readonly _EDITOR_ERROR_TEXT: string = LanguageManager.GetText('WEB_EDITOR_ERROR');

	/** Botón que vuelve un grupo del catálogo a una sola fila. */
	private readonly _GROUP_COLLAPSE_TEXT: string = LanguageManager.GetText('HOME_GROUP_COLLAPSE');

	/** Botón que muestra todas las fichas de un grupo del catálogo en rejilla. */
	private readonly _GROUP_EXPAND_TEXT: string = LanguageManager.GetText('HOME_GROUP_EXPAND');

	/** Título de un grupo del catálogo, con su nombre en `{0}` y cuántas fichas tiene en `{1}`. */
	private readonly _GROUP_TITLE_TEXT: string = LanguageManager.GetText('HOME_GROUP_TITLE');

	/** Aviso de que no se han podido cargar los modelos. */
	private readonly _LOAD_ERROR_TEXT: string = LanguageManager.GetText('WEB_BIM_MODELS_LOAD_ERROR');

	/** Nombre del grupo de modelos. */
	private readonly _MODELS_TEXT: string = LanguageManager.GetText('WEB_MODELS');

	/** Modelo de una visualización, con su nombre en `{0}`. */
	private readonly _MODEL_OF_TEXT: string = LanguageManager.GetText('HOME_MODEL_OF');

	/** Tooltip de la ficha de un modelo: qué abre y su fichero, con el nombre del fichero en `{0}`. */
	private readonly _MODEL_TOOLTIP_TEXT: string = LanguageManager.GetText('HOME_MODEL_TOOLTIP');

	/** Botón de la ficha de un modelo que abre sus visualizaciones, con cuántas tiene en `{0}`. */
	private readonly _MODEL_VISUALIZATIONS_TEXT: string = LanguageManager.GetText('HOME_MODEL_VISUALIZATIONS');

	/** Aviso de que el modelo elegido no tiene fichero IFC. */
	private readonly _NO_FILE_TEXT: string = LanguageManager.GetText('HOME_NO_FILE');

	/** Mensaje cuando no hay ningún modelo. */
	private readonly _NO_MODELS_TEXT: string = LanguageManager.GetText('WEB_NO_MODELS');

	/** Mensaje cuando el buscador no encuentra ningún modelo. */
	private readonly _NO_RESULTS_TEXT: string = LanguageManager.GetText('HOME_NO_RESULTS');

	/** Pregunta de confirmación antes de abrir un modelo, con su nombre en `{0}`. */
	private readonly _OPEN_CONFIRM_TEXT: string = LanguageManager.GetText('HOME_OPEN_CONFIRM');

	/** Pregunta de confirmación antes de abrir una visualización, con su nombre en `{0}`. */
	private readonly _OPEN_VISUALIZATION_CONFIRM_TEXT: string = LanguageManager.GetText('HOME_OPEN_VISUALIZATION_CONFIRM');

	/** Aviso de que no se han podido cargar las piezas de la visualización elegida. */
	private readonly _PIECES_LOAD_ERROR_TEXT: string = LanguageManager.GetText('WEB_PIECES_LOAD_ERROR');

	/** Aviso de que la lista no tiene lo que se pide mostrar porque no se ha podido actualizar. */
	private readonly _REFRESH_ERROR_TEXT: string = LanguageManager.GetText('WEB_HOME_REFRESH_ERROR');

	/** Aviso de que algunas piezas de la visualización no se han cargado por ser de un tipo desconocido, con su número en `{0}`. */
	private readonly _PIECES_SKIPPED_TEXT: string = LanguageManager.GetText('WEB_PIECES_SKIPPED_WARNING');

	/** Pregunta de si se recupera la sesión anterior (modelo abierto, visualización elegida y aspecto del visor). */
	private readonly _RESTORE_CONFIRM_TEXT: string = LanguageManager.GetText('HOME_RESTORE_CONFIRM');

	/** Aviso de que la visualización que se estaba viendo ya no existe y se muestra el modelo general. */
	private readonly _VISUALIZATION_REMOVED_TEXT: string = LanguageManager.GetText('HOME_VISUALIZATION_REMOVED');

	/** Aviso de que no se han podido cargar las visualizaciones del modelo. */
	private readonly _VISUALIZATIONS_LOAD_ERROR_TEXT: string = LanguageManager.GetText('WEB_VISUALIZATIONS_LOAD_ERROR');

	/** Nombre del grupo de visualizaciones. */
	private readonly _VISUALIZATIONS_TEXT: string = LanguageManager.GetText('WEB_VISUALIZATIONS');

	//#endregion LANGUAGE TEXTS

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Icono del botón de volver. */
	public BackIcon: string = IconsUtils.GetUrl(IconName.ARROW_BACK);

	/** `true` si el panel del visor deja elegir otra visualización: no cuando se abrió una sola desde el catálogo. */
	public CanChooseVisualization: boolean = true;

	/** `true` si el usuario puede abrir en su editor lo que se ve en el visor: si no, el visor no muestra el botón. */
	public CanOpenEditor: boolean = false;

	/** Icono del botón que abre en su editor lo que se ve en el visor. */
	public EditorIcon: string = IconsUtils.GetUrl(IconName.PICTURE_IN_PICTURE);

	/** Tooltip del botón que abre en su editor lo que se ve en el visor: dice qué se abre. */
	public EditorTooltip: string = STRING_UNDEFINED;

	/** Mensaje que se muestra cuando no hay fichas que enseñar. */
	public EmptyText: string = STRING_UNDEFINED;

	/** `true` si se ve una sola visualización, abierta desde el catálogo, y no el modelo con todas las suyas. */
	public IsFocused: boolean = false;

	/** `true` mientras se cargan los modelos. */
	public IsLoading: boolean = true;

	/** `true` mientras se cargan las visualizaciones del modelo abierto. */
	public IsLoadingVisualizations: boolean = false;

	/** `true` si el grupo de modelos se muestra entero, en rejilla, y no en una sola fila. */
	public IsModelsExpanded: boolean = false;

	/** `true` si el grupo de visualizaciones se muestra entero, en rejilla, y no en una sola fila. */
	public IsVisualizationsExpanded: boolean = false;

	/** Identificador de la visualización cuyas piezas se están cargando. Sin definir si no se carga ninguna. */
	public LoadingVisualizationId: number = ID_NUMERIC_UNDEFINED;

	/** Fichas de las visualizaciones del usuario conectado para el modelo abierto. */
	public MineVisualizations: VisualizationListItem[] = [];

	/** Título del grupo de modelos, con cuántos coinciden con el buscador. */
	public ModelsTitle: string = STRING_UNDEFINED;

	/** Texto del botón que cambia el grupo de modelos entre una fila y la rejilla entera. */
	public ModelsToggleText: string = STRING_UNDEFINED;

	/** Icono del buscador. */
	public SearchIcon: string = IconsUtils.GetUrl(IconName.SEARCH);

	/** Fichas de las visualizaciones que otros usuarios han compartido para el modelo abierto. */
	public SharedVisualizations: VisualizationListItem[] = [];

	/** `true` si hay que avisar de que no hay fichas que enseñar. */
	public ShowEmpty: boolean = false;

	/** `true` si el catálogo enseña la sección de modelos. */
	public ShowModelsSection: boolean = false;

	/** `true` si el botón del grupo de modelos tiene algo que hacer: hay modelos fuera de la fila o el grupo está en rejilla. */
	public ShowModelsToggle: boolean = false;

	/** `true` si se muestra el modelo abierto en lugar de la lista. */
	public ShowViewer: boolean = false;

	/** `true` si el catálogo enseña la sección de visualizaciones. */
	public ShowVisualizationsSection: boolean = false;

	/** `true` si el botón del grupo de visualizaciones tiene algo que hacer: hay visualizaciones fuera de la fila o el grupo está en rejilla. */
	public ShowVisualizationsToggle: boolean = false;

	/** Subtítulo del visor: el modelo al que pertenece la visualización que se ve. */
	public ViewerSubtitle: string = STRING_UNDEFINED;

	/** Título del visor: la visualización que se ve o, si se ve el modelo entero, el modelo. */
	public ViewerTitle: string = STRING_UNDEFINED;

	/** Modelos BIM que coinciden con el buscador, con sus visualizaciones. */
	public VisibleModels: HomeModelItem[] = [];

	/** Visualizaciones que coinciden con el buscador. */
	public VisibleVisualizations: HomeVisualizationItem[] = [];

	/** Título del grupo de visualizaciones, con cuántas coinciden con el buscador. */
	public VisualizationsTitle: string = STRING_UNDEFINED;

	/** Texto del botón que cambia el grupo de visualizaciones entre una fila y la rejilla entera. */
	public VisualizationsToggleText: string = STRING_UNDEFINED;

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	// Las funciones llaman a métodos privados que se declaran más abajo: se ejecutan cuando alguien las usa, no al crear el objeto
	/** Acciones que la pantalla deja hacer desde fuera. */
	private readonly _Access: IHomeAccess = {
		Refresh: (reopen: boolean): Promise<void> => this.reload(reopen),
		ShowModel: (modelId: number): void => this.showModel(modelId),
		ShowVisualization: (visualizationId: number): void => this.showVisualization(visualizationId)
	};

	/** `true` si las visualizaciones se han recuperado del API (y por tanto se sabe cuáles existen). */
	private _AreVisualizationsLoaded: boolean = false;

	/** Corta las peticiones pendientes al cerrar la pantalla. */
	private readonly _Canceller: HttpRequestCanceller = new HttpRequestCanceller();

	/** Última configuración que ha comunicado el visor, la que se guarda. La visualización elegida se lleva aquí. */
	private _Configuration: BimModelViewerConfiguration = new BimModelViewerConfiguration(ID_NUMERIC_UNDEFINED);

	/** Hace preguntas al usuario. */
	private readonly _Confirm: ConfirmDialogService;

	/** Acceso al API. */
	private readonly _DataAccess: DataAccessService;

	/** `true` si el grupo de modelos, en una fila, tiene fichas fuera de la vista. */
	private _IsModelsOverflowing: boolean = false;

	/** `true` mientras se confirma o se tiene abierto un editor desde el visor: evita apilar dos confirmaciones con un doble clic. */
	private _IsOpeningEditor: boolean = false;

	/** `true` mientras hay una comprobación de modelos nuevos en curso. */
	private _IsRefreshing: boolean = false;

	/** `true` si el grupo de visualizaciones, en una fila, tiene fichas fuera de la vista. */
	private _IsVisualizationsOverflowing: boolean = false;

	/** Todos los modelos BIM disponibles. */
	private _Models: BimModel[] = [];

	/** Avisa al usuario de los fallos. */
	private readonly _Notification: NotificationService;

	/** Piezas de la visualización elegida. Es `null` si no hay ninguna elegida o aún no han llegado. */
	private _Pieces: VisualizationPiece[] | null = null;

	/** Corta la carga de las piezas al elegir otra visualización, al volver a la lista y al cerrar la pantalla. */
	private readonly _PiecesCanceller: HttpRequestCanceller = new HttpRequestCanceller();

	/** Abre los editores y deja que se actúe sobre esta pantalla desde ellos. */
	private readonly _QuickAccess: QuickAccessService;

	/** Temporizador de la comprobación periódica de modelos nuevos. Es `null` si no está en marcha. */
	private _RefreshTimer: number | null = null;

	/** Texto del buscador, en minúsculas. */
	private _SearchText: string = STRING_UNDEFINED;

	/** Modelo abierto en el visor. */
	private _SelectedModel: BimModel = BimModelUtils.CreateEmpty();

	/** Visualización elegida del modelo abierto. Es `null` en el modelo general. */
	private _SelectedVisualization: Visualization | null = null;

	/** Visualizaciones que el usuario puede ver, de todos los modelos. */
	private _Visualizations: Visualization[] = [];

	/** Cómo estaba el grupo de modelos (en rejilla o no) antes de empezar a buscar, para devolverlo así al vaciar el buscador. */
	private _WereModelsExpanded: boolean = false;

	/** Cómo estaba el grupo de visualizaciones (en rejilla o no) antes de empezar a buscar. */
	private _WereVisualizationsExpanded: boolean = false;

	/** Acceso para operar el espacio de trabajo. Es `null` mientras no está abierto el visor. */
	private _WorkspaceAccess: IBimModelWorkspaceAccess | null = null;

	//#endregion PRIVATE PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param confirm Hace preguntas al usuario.
	 * @param dataAccess Acceso al API.
	 * @param notification Avisa al usuario de los fallos.
	 * @param quickAccess Abre los editores y deja que se actúe sobre esta pantalla desde ellos.
	 */
	constructor(
		confirm: ConfirmDialogService,
		dataAccess: DataAccessService,
		notification: NotificationService,
		quickAccess: QuickAccessService
	) {
		this._Confirm = confirm;
		this._DataAccess = dataAccess;
		this._Notification = notification;
		this._QuickAccess = quickAccess;
	}

	//#endregion CONSTRUCTOR

	//#region ANGULAR LIFECYCLE

	public ngOnDestroy(): void {
		if (!CheckUtils.IsNull(this._RefreshTimer)) {
			window.clearInterval(this._RefreshTimer);
			this._RefreshTimer = null;
		} else {
			// El temporizador no llegó a ponerse en marcha
		}

		// Salir de Home por la aplicación no es recargar la página: la sesión solo se recupera tras una recarga
		LocalStorageManager.ClearLastBimModelConfiguration();
		this._QuickAccess.UnregisterHome(this._Access);
		this._Canceller.Destroy();
		this._PiecesCanceller.Destroy();
		this._Pieces = null;
		this._WorkspaceAccess = null;
	}

	public ngOnInit(): void {
		this._QuickAccess.RegisterHome(this._Access);
		this.start();
		this._RefreshTimer = window.setInterval((): void => {
			this.refreshModels();
		}, this._REFRESH_INTERVAL);
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnBackClicked(): void {
		this.ShowViewer = false;
		// Al volver a la lista el espacio de trabajo se destruye y su acceso deja de valer
		this._WorkspaceAccess = null;
		this.resetSelection();
		LocalStorageManager.ClearLastBimModelConfiguration();
		// El refresco estuvo en pausa mientras el visor estaba abierto: se actualiza la lista al volver
		this.refreshModels();
	}

	public async OnCatalogModelRequested(visualization: Visualization): Promise<void> {
		const model: BimModel | null = this.findOpenableModel(visualization.BimModelId);

		if (CheckUtils.IsNull(model)) {
			this._Notification.Send(this._NO_FILE_TEXT, NotificationLevel.WARNING);
		} else {
			// Es lo mismo que pulsar la ficha del modelo: se abre con todas sus visualizaciones
			await this.OnModelSelected(model);
		}
	}

	public async OnCatalogVisualizationSelected(visualization: Visualization): Promise<void> {
		const model: BimModel | null = this.findOpenableModel(visualization.BimModelId);

		if (CheckUtils.IsNull(model)) {
			this._Notification.Send(this._NO_FILE_TEXT, NotificationLevel.WARNING);
		} else if (
			await this._Confirm.Show(
				StringUtils.Format(this._OPEN_VISUALIZATION_CONFIRM_TEXT, [visualization.Name]),
				ConfirmDialogType.QUESTION
			)
		) {
			const configuration: BimModelViewerConfiguration = this.createOpeningConfiguration(model.Id);

			configuration.VisualizationId = visualization.Id;
			this.openModel(model, configuration, true);
		} else {
			// El usuario cancela: no hay nada que hacer
		}
	}

	public OnConfigurationChanged(configuration: BimModelViewerConfiguration): void {
		// El visor no conoce la visualización elegida: se conserva la que ya había
		configuration.VisualizationId = this._Configuration.VisualizationId;
		this._Configuration = configuration;
		LocalStorageManager.SetLastBimModelConfiguration(this._Configuration);
	}

	public async OnEditorClicked(): Promise<void> {
		// Es lo mismo que enseña la cabecera del visor: la visualización si se ve una sola y, si no, el modelo
		const visualization: Visualization | null = this.IsFocused ? this._SelectedVisualization : null;

		if (this._IsOpeningEditor) {
			// Ya hay una confirmación o un editor abierto desde aquí: un segundo clic no apila otra
		} else {
			this._IsOpeningEditor = true;

			try {
				if (!CheckUtils.IsNull(visualization)) {
					if (
						await this._Confirm.Show(
							StringUtils.Format(this._EDIT_VISUALIZATION_CONFIRM_TEXT, [visualization.Name]),
							ConfirmDialogType.QUESTION
						)
					) {
						await this._QuickAccess.OpenVisualizationInEditor(visualization.Id);
					} else {
						// El usuario cancela: no hay nada que hacer
					}
				} else if (
					await this._Confirm.Show(
						StringUtils.Format(this._EDIT_MODEL_CONFIRM_TEXT, [this._SelectedModel.Name]),
						ConfirmDialogType.QUESTION
					)
				) {
					await this._QuickAccess.OpenModelInEditor(this._SelectedModel.Id);
				} else {
					// El usuario cancela: no hay nada que hacer
				}
			} catch (error) {
				this._Notification.Send(this._EDITOR_ERROR_TEXT, NotificationLevel.DANGER);
				console.warn(`HomeComponent.OnEditorClicked() => ${ErrorUtils.GetMessage(error)}`);
			} finally {
				this._IsOpeningEditor = false;
			}
		}
	}

	public async OnModelSelected(model: BimModel): Promise<void> {
		if (model.FileName === STRING_UNDEFINED) {
			this._Notification.Send(this._NO_FILE_TEXT, NotificationLevel.WARNING);
		} else if (await this._Confirm.Show(StringUtils.Format(this._OPEN_CONFIRM_TEXT, [model.Name]), ConfirmDialogType.QUESTION)) {
			this.openModel(model, this.createOpeningConfiguration(model.Id), false);
		} else {
			// El usuario cancela: no hay nada que hacer
		}
	}

	public OnModelsOverflowChanged(isOverflowing: boolean): void {
		// En rejilla nada se sale por los lados: solo cuenta lo que pasa con el grupo en una fila
		if (!this.IsModelsExpanded) {
			this._IsModelsOverflowing = isOverflowing;
			this.refreshToggles();
		} else {
			// El grupo está en rejilla: se conserva lo que se midió en la fila
		}
	}

	public OnModelsToggled(): void {
		this.IsModelsExpanded = !this.IsModelsExpanded;
		this.refreshToggles();
	}

	public OnSearchChanged(text: string): void {
		const wasSearching: boolean = this._SearchText !== STRING_UNDEFINED;

		this._SearchText = text.trim().toLowerCase();
		this.refreshList();

		const isSearching: boolean = this._SearchText !== STRING_UNDEFINED;

		if (isSearching && !wasSearching) {
			// Al empezar a buscar se muestran todos los resultados en rejilla, para verlos sin tener que deslizar la fila; se
			// recuerda cómo estaban los grupos para devolverlos así al vaciar el buscador
			this._WereModelsExpanded = this.IsModelsExpanded;
			this._WereVisualizationsExpanded = this.IsVisualizationsExpanded;
			this.IsModelsExpanded = true;
			this.IsVisualizationsExpanded = true;
		} else if (!isSearching && wasSearching) {
			this.IsModelsExpanded = this._WereModelsExpanded;
			this.IsVisualizationsExpanded = this._WereVisualizationsExpanded;
		} else {
			// Sigue la búsqueda (o sigue sin haberla): los grupos se quedan como están
		}

		this.refreshToggles();
	}

	public OnShowAllClicked(): void {
		// Se sigue en el mismo modelo y con la misma visualización elegida, pero ya con la lista de todas
		this.setFocus(false);
	}

	public async OnVisualizationSelected(visualization: Visualization): Promise<void> {
		// Un clic en la visualización elegida la quita y vuelve al modelo general. Se compara por identificador: la lista de
		// visualizaciones puede haberse recargado y ser otros objetos
		await this.chooseVisualization(this._SelectedVisualization?.Id === visualization.Id ? null : visualization);
	}

	public OnVisualizationsOverflowChanged(isOverflowing: boolean): void {
		// En rejilla nada se sale por los lados: solo cuenta lo que pasa con el grupo en una fila
		if (!this.IsVisualizationsExpanded) {
			this._IsVisualizationsOverflowing = isOverflowing;
			this.refreshToggles();
		} else {
			// El grupo está en rejilla: se conserva lo que se midió en la fila
		}
	}

	public OnVisualizationsToggled(): void {
		this.IsVisualizationsExpanded = !this.IsVisualizationsExpanded;
		this.refreshToggles();
	}

	public OnWorkspaceCompiled(event: BimModelWorkspaceCompiledEvent): void {
		// El espacio de trabajo acaba de crearse: se le pasa el modelo abierto, con su configuración, y las piezas elegidas
		this._WorkspaceAccess = event.Access;
		this._WorkspaceAccess.SetModel(this._SelectedModel, this._Configuration);
		this._WorkspaceAccess.SetPieces(this._Pieces);
	}

	//#endregion SUBSCRIBERS

	//#region PRIVATE METHODS

	/**
	 * Elige la visualización que se ve sobre el modelo, o vuelve al modelo general. Si sus piezas no están, las pide.
	 * @param visualization Visualización elegida. Con `null`, ninguna.
	 */
	private async chooseVisualization(visualization: Visualization | null): Promise<void> {
		// Las piezas que estuvieran pidiéndose de la visualización anterior ya no hacen falta
		this._PiecesCanceller.Cancel();

		this._SelectedVisualization = visualization;
		this.LoadingVisualizationId = ID_NUMERIC_UNDEFINED;
		this.setPieces(null);
		this._Configuration.VisualizationId = CheckUtils.IsNull(visualization) ? ID_NUMERIC_UNDEFINED : visualization.Id;
		LocalStorageManager.SetLastBimModelConfiguration(this._Configuration);
		this.refreshVisualizationLists();
		this.refreshViewerHeader();

		if (CheckUtils.IsNull(visualization)) {
			// Modelo general: no hay piezas que mostrar ni una visualización sola que enfocar
			this.setFocus(false);
		} else if (CheckUtils.IsNull(visualization.Pieces)) {
			await this.loadPieces(visualization);
		} else {
			this.setPieces(visualization.Pieces);
		}
	}

	/**
	 * Crea la ficha de una visualización para el catálogo.
	 * @param visualization Visualización de la ficha.
	 */
	private createCatalogItem(visualization: Visualization): HomeVisualizationItem {
		const model: BimModel | undefined = this._Models.find((item: BimModel): boolean => item.Id === visualization.BimModelId);
		const listItem: VisualizationListItem = VisualizationListUtils.CreateItem(visualization, ID_NUMERIC_UNDEFINED);

		return {
			IconText: listItem.IconText,
			IconUrl: listItem.IconUrl,
			ModelText: StringUtils.Format(this._MODEL_OF_TEXT, [CheckUtils.IsUndefined(model) ? STRING_UNDEFINED : model.Name]),
			Visualization: visualization
		};
	}

	/**
	 * Crea la ficha de un modelo para el catálogo, con todas sus visualizaciones por nombre.
	 * @param model Modelo de la ficha.
	 */
	private createModelItem(model: BimModel): HomeModelItem {
		const visualizations: Visualization[] = this._Visualizations
			.filter((item: Visualization): boolean => item.BimModelId === model.Id)
			.sort((a: Visualization, b: Visualization): number => a.Name.localeCompare(b.Name));

		return {
			HasVisualizations: visualizations.length > 0,
			Model: model,
			Tooltip: StringUtils.Format(this._MODEL_TOOLTIP_TEXT, [model.FileName]),
			Visualizations: visualizations,
			VisualizationsText: StringUtils.Format(this._MODEL_VISUALIZATIONS_TEXT, [String(visualizations.length)])
		};
	}

	/**
	 * Crea la configuración con la que arranca un modelo que se abre desde el catálogo: con el resaltado de elementos activado,
	 * a diferencia del aspecto por defecto.
	 * @param modelId Identificador del modelo.
	 */
	private createOpeningConfiguration(modelId: number): BimModelViewerConfiguration {
		const style: BimModelViewerStyle = new BimModelViewerStyle();

		style.HighlightEnabled = true;

		return new BimModelViewerConfiguration(modelId, style);
	}

	/**
	 * Crea la configuración con la que se muestra un modelo que viene de fuera de Home (un editor). Si ese modelo ya está en el visor,
	 * se conserva su aspecto actual: el visor no lo vuelve a cargar, y una configuración nueva no coincidiría con lo que se ve.
	 * @param modelId Identificador del modelo.
	 * @param visualizationId Visualización elegida, o `ID_NUMERIC_UNDEFINED` para ver el modelo con todas ellas.
	 * @returns La configuración de apertura.
	 */
	private createShowConfiguration(modelId: number, visualizationId: number): BimModelViewerConfiguration {
		const configuration: BimModelViewerConfiguration =
			this.ShowViewer && this._SelectedModel.Id === modelId
				? this._Configuration.Clone()
				: this.createOpeningConfiguration(modelId);

		configuration.VisualizationId = visualizationId;

		return configuration;
	}

	/**
	 * Busca un modelo que se pueda abrir en el visor.
	 * @param modelId Identificador del modelo.
	 * @returns El modelo, o `null` si ya no existe o no tiene fichero.
	 */
	private findOpenableModel(modelId: number): BimModel | null {
		const model: BimModel | undefined = this._Models.find((item: BimModel): boolean => item.Id === modelId);

		return CheckUtils.IsUndefined(model) || model.FileName === STRING_UNDEFINED ? null : model;
	}

	/**
	 * Busca una visualización del modelo abierto.
	 * @param visualizationId Identificador de la visualización.
	 * @returns La visualización, o `undefined` si no hay ninguna con ese identificador entre las del modelo.
	 */
	private getModelVisualization(visualizationId: number): Visualization | undefined {
		return this._Visualizations.find(
			(item: Visualization): boolean => item.Id === visualizationId && item.BimModelId === this._SelectedModel.Id
		);
	}

	/**
	 * Indica si los modelos recuperados difieren de los que ya se tienen.
	 * @param models Modelos recién recuperados del API.
	 * @returns `true` si hay modelos añadidos, quitados o modificados (sin importar el orden en que lleguen).
	 */
	private hasChanged(models: BimModel[]): boolean {
		let result: boolean = models.length !== this._Models.length;

		for (let index: number = 0; !result && index < models.length; index++) {
			const known: BimModel | undefined = this._Models.find((item: BimModel): boolean => item.Id === models[index].Id);

			result = CheckUtils.IsUndefined(known) || !known.Equals(models[index]);
		}

		return result;
	}

	/**
	 * Indica si las visualizaciones recuperadas difieren de las que ya se tienen.
	 * @param visualizations Visualizaciones recién recuperadas del API.
	 * @returns `true` si hay visualizaciones añadidas, quitadas o con algún dato distinto.
	 */
	private hasVisualizationsChanged(visualizations: Visualization[]): boolean {
		let result: boolean = visualizations.length !== this._Visualizations.length;

		for (let index: number = 0; !result && index < visualizations.length; index++) {
			const item: Visualization = visualizations[index];
			const known: Visualization | undefined = this._Visualizations.find((other: Visualization): boolean => other.Id === item.Id);

			result =
				CheckUtils.IsUndefined(known) ||
				known.BimModelId !== item.BimModelId ||
				known.Description !== item.Description ||
				known.IsPublic !== item.IsPublic ||
				known.Name !== item.Name ||
				known.UserId !== item.UserId;
		}

		return result;
	}

	/**
	 * Recupera los modelos BIM disponibles.
	 * @returns `true` si se han recuperado.
	 */
	private async loadModels(): Promise<boolean> {
		let isLoaded: boolean = false;

		try {
			const result: TryGetResult<BimModel[]> = await RequestUtils.AwaitRequest(
				this._DataAccess.BimModels.GetAll(),
				this._Canceller
			);

			if (result.Success) {
				this._Models = result.Result as BimModel[];
				isLoaded = true;
			} else {
				// Petición cancelada: no hay nada que hacer
			}
		} catch (error) {
			this._Notification.SendApiError(error, this._LOAD_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`HomeComponent.loadModels() => ${ErrorUtils.GetMessage(error)}`);
		} finally {
			this.IsLoading = false;
			this.refreshList();
		}

		return isLoaded;
	}

	/**
	 * Pide las piezas de una visualización y, si sigue siendo la elegida, las deja listas para el visor. Si fallan, vuelve al modelo general.
	 * @param visualization Visualización cuyas piezas se piden.
	 */
	private async loadPieces(visualization: Visualization): Promise<void> {
		this.LoadingVisualizationId = visualization.Id;
		this.refreshVisualizationLists();

		try {
			const result: TryGetResult<Visualization> = await RequestUtils.AwaitRequest(
				this._DataAccess.Visualizations.Get(visualization.Id, VISUALIZATION_DEPTH_WITH_PIECES),
				this._PiecesCanceller
			);

			if (result.Success) {
				// Las piezas quedan guardadas en la visualización de la lista, para no pedirlas otra vez si se vuelve a elegir
				const loaded: Visualization = result.Result as Visualization;

				visualization.Pieces = loaded.Pieces;

				if (loaded.SkippedPiecesCount > 0) {
					this._Notification.Send(
						StringUtils.Format(this._PIECES_SKIPPED_TEXT, [loaded.SkippedPiecesCount.toString()]),
						NotificationLevel.WARNING
					);
				} else {
					// Todas las piezas se han cargado
				}

				if (this._SelectedVisualization?.Id === visualization.Id) {
					this.setPieces(visualization.Pieces);
				} else {
					// Ya se eligió otra visualización: estas piezas quedan guardadas para cuando se vuelva a elegir esta
				}
			} else {
				// Petición cancelada: no hay nada que hacer
			}
		} catch (error) {
			this._Notification.SendApiError(error, this._PIECES_LOAD_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`HomeComponent.loadPieces() => ${ErrorUtils.GetMessage(error)}`);

			if (this._SelectedVisualization?.Id === visualization.Id) {
				await this.chooseVisualization(null);
			} else {
				// Ya se eligió otra visualización: el fallo no le importa
			}
		} finally {
			if (this._SelectedVisualization?.Id === visualization.Id) {
				this.LoadingVisualizationId = ID_NUMERIC_UNDEFINED;
				this.refreshVisualizationLists();
			} else {
				// Sigue en curso la carga de la otra
			}
		}
	}

	/** Pide las visualizaciones que el usuario puede ver, de todos los modelos, para el catálogo y para el panel del visor. */
	private async loadVisualizations(): Promise<void> {
		this.IsLoadingVisualizations = true;
		this.refreshList();

		try {
			const result: TryGetResult<Visualization[]> = await RequestUtils.AwaitRequest(
				this._DataAccess.Visualizations.GetAll(VISUALIZATION_DEPTH_WITHOUT_PIECES),
				this._Canceller
			);

			if (result.Success) {
				this._Visualizations = result.Result as Visualization[];
				this._AreVisualizationsLoaded = true;
			} else {
				// Petición cancelada: no hay nada que hacer
			}
		} catch (error) {
			this._Notification.SendApiError(error, this._VISUALIZATIONS_LOAD_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`HomeComponent.loadVisualizations() => ${ErrorUtils.GetMessage(error)}`);
		} finally {
			this.IsLoadingVisualizations = false;
			this.refreshList();

			if (this.ShowViewer) {
				// El modelo se abrió antes de que llegaran las visualizaciones: se actualizan las listas del panel
				this.refreshVisualizationLists();
			} else {
				// No hay modelo abierto: las listas se calcularán al abrirlo
			}
		}
	}

	/**
	 * Abre un modelo en el visor y guarda su configuración por si se recarga la página. Si la configuración lleva una visualización
	 * elegida que existe en el modelo, la recupera.
	 * @param model Modelo que se abre.
	 * @param configuration Configuración con la que arranca el visor.
	 * @param isFocused `true` para ver solo la visualización elegida, sin la lista de las demás.
	 */
	private openModel(model: BimModel, configuration: BimModelViewerConfiguration, isFocused: boolean): void {
		this._SelectedModel = model;
		this._Configuration = configuration.Clone();
		this.ShowViewer = true;
		this.resetSelection();
		LocalStorageManager.SetLastBimModelConfiguration(configuration);
		// Con el visor ya abierto no se crea otro espacio de trabajo que reciba el modelo: se le pasa aquí
		this._WorkspaceAccess?.SetModel(model, this._Configuration);
		this.refreshVisualizationLists();

		const chosen: Visualization | undefined = this.getModelVisualization(this._Configuration.VisualizationId);

		if (CheckUtils.IsUndefined(chosen)) {
			// No había ninguna elegida o ya no existe: se muestra el modelo general. Solo se olvida la que había si se pudieron
			// cargar las visualizaciones; si no, se conserva para recuperarla en otra ocasión
			if (this._AreVisualizationsLoaded) {
				this._Configuration.VisualizationId = ID_NUMERIC_UNDEFINED;
				LocalStorageManager.SetLastBimModelConfiguration(this._Configuration);
			} else {
				// Las visualizaciones no llegaron: no se sabe si la guardada sigue existiendo
			}

			this.refreshViewerHeader();
		} else {
			this.setFocus(isFocused);
			this.chooseVisualization(chosen);
		}
	}

	/** Deja calculado lo que la plantilla necesita: las fichas que coinciden con el buscador y el mensaje si no hay ninguna. */
	private refreshList(): void {
		this.VisibleModels = this._Models
			.filter(
				(model: BimModel): boolean =>
					model.Name.toLowerCase().includes(this._SearchText) || model.Description.toLowerCase().includes(this._SearchText)
			)
			.map((model: BimModel): HomeModelItem => this.createModelItem(model));
		this.VisibleVisualizations = this._Visualizations
			.map((visualization: Visualization): HomeVisualizationItem => this.createCatalogItem(visualization))
			.filter(
				(item: HomeVisualizationItem): boolean =>
					item.Visualization.Name.toLowerCase().includes(this._SearchText) ||
					item.Visualization.Description.toLowerCase().includes(this._SearchText) ||
					item.ModelText.toLowerCase().includes(this._SearchText)
			)
			.sort((a: HomeVisualizationItem, b: HomeVisualizationItem): number =>
				a.Visualization.Name.localeCompare(b.Visualization.Name)
			);
		this.ModelsTitle = StringUtils.Format(this._GROUP_TITLE_TEXT, [this._MODELS_TEXT, String(this.VisibleModels.length)]);
		this.VisualizationsTitle = StringUtils.Format(this._GROUP_TITLE_TEXT, [
			this._VISUALIZATIONS_TEXT,
			String(this.VisibleVisualizations.length)
		]);
		this.refreshToggles();
		this.ShowModelsSection = this.VisibleModels.length > 0;
		this.ShowVisualizationsSection = this.VisibleVisualizations.length > 0 || this.IsLoadingVisualizations;
		this.ShowEmpty = !this.IsLoading && !this.ShowModelsSection && !this.ShowVisualizationsSection;
		this.EmptyText =
			this._Models.length === 0 && this._Visualizations.length === 0 ? this._NO_MODELS_TEXT : this._NO_RESULTS_TEXT;
	}

	/** Comprueba si hay modelos o visualizaciones nuevos o cambiados (por ejemplo, de otro usuario u otra sesión) y, si es así, actualiza las listas. */
	private async refreshModels(): Promise<void> {
		if (!this.IsLoading && !this._IsRefreshing && !this.ShowViewer) {
			this._IsRefreshing = true;

			try {
				const result: TryGetResult<BimModel[]> = await RequestUtils.AwaitRequest(
					this._DataAccess.BimModels.GetAll(),
					this._Canceller
				);

				// Si mientras tanto se abrió un modelo, las listas ya no se tocan: el visor trabaja con las que tiene
				if (result.Success && !this.ShowViewer) {
					const models: BimModel[] = result.Result as BimModel[];

					if (this.hasChanged(models)) {
						this._Models = models;
						this.refreshList();
					} else {
						// No hay cambios: la lista se queda como está
					}
				} else {
					// Petición cancelada: no hay nada que hacer
				}

				const visualizationsResult: TryGetResult<Visualization[]> = await RequestUtils.AwaitRequest(
					this._DataAccess.Visualizations.GetAll(VISUALIZATION_DEPTH_WITHOUT_PIECES),
					this._Canceller
				);

				if (
					visualizationsResult.Success &&
					!this.ShowViewer &&
					this.hasVisualizationsChanged(visualizationsResult.Result as Visualization[])
				) {
					this._Visualizations = visualizationsResult.Result as Visualization[];
					this.refreshList();
				} else {
					// Petición cancelada o sin cambios: las fichas se quedan como están
				}
			} catch (error) {
				// Sin aviso al usuario: un fallo puntual se repetiría en cada comprobación
				console.warn(`HomeComponent.refreshModels() => ${ErrorUtils.GetMessage(error)}`);
			} finally {
				this._IsRefreshing = false;
			}
		} else {
			// Aún está en curso la carga o la comprobación anterior, o el visor está abierto (en pausa)
		}
	}

	/** Deja calculado el texto de los botones que cambian cada grupo del catálogo entre una fila y la rejilla entera y si se muestran. */
	private refreshToggles(): void {
		// Un grupo en rejilla conserva su botón aunque ya todo quepa, para poder volver a la fila
		this.ShowModelsToggle = this.IsModelsExpanded || this._IsModelsOverflowing;
		this.ShowVisualizationsToggle = this.IsVisualizationsExpanded || this._IsVisualizationsOverflowing;
		this.ModelsToggleText = this.IsModelsExpanded ? this._GROUP_COLLAPSE_TEXT : this._GROUP_EXPAND_TEXT;
		this.VisualizationsToggleText = this.IsVisualizationsExpanded ? this._GROUP_COLLAPSE_TEXT : this._GROUP_EXPAND_TEXT;
	}

	/** Deja calculado lo que el encabezado del visor muestra: la visualización que se ve o, si se ve el modelo entero, el modelo. */
	private refreshViewerHeader(): void {
		if (this.IsFocused && !CheckUtils.IsNull(this._SelectedVisualization)) {
			this.ViewerTitle = this._SelectedVisualization.Name;
			this.ViewerSubtitle = StringUtils.Format(this._MODEL_OF_TEXT, [this._SelectedModel.Name]);
			this.CanOpenEditor = LoggedUserManager.HasPermission(Permission.VISUALIZATIONS_CREATE);
			this.EditorTooltip = StringUtils.Format(this._EDIT_VISUALIZATION_TOOLTIP_TEXT, [this._SelectedVisualization.Name]);
		} else {
			this.ViewerTitle = this._SelectedModel.Name;
			this.ViewerSubtitle = STRING_UNDEFINED;
			this.CanOpenEditor = LoggedUserManager.HasPermission(Permission.BIM_MODELS_EDIT);
			this.EditorTooltip = StringUtils.Format(this._EDIT_MODEL_TOOLTIP_TEXT, [this._SelectedModel.Name]);
		}
	}

	/** Deja calculadas las fichas de las visualizaciones del modelo abierto: las propias y las compartidas por otros, por nombre. */
	private refreshVisualizationLists(): void {
		const selectedId: number = CheckUtils.IsNull(this._SelectedVisualization)
			? ID_NUMERIC_UNDEFINED
			: this._SelectedVisualization.Id;
		const userId: number = LoggedUserManager.GetUserId();
		const ofModel: Visualization[] = this._Visualizations
			.filter((item: Visualization): boolean => item.BimModelId === this._SelectedModel.Id)
			.sort((a: Visualization, b: Visualization): number => a.Name.localeCompare(b.Name));

		this.MineVisualizations = ofModel
			.filter((item: Visualization): boolean => item.UserId === userId)
			.map((item: Visualization): VisualizationListItem => VisualizationListUtils.CreateItem(item, selectedId));
		this.SharedVisualizations = ofModel
			.filter((item: Visualization): boolean => item.UserId !== userId)
			.map((item: Visualization): VisualizationListItem => VisualizationListUtils.CreateItem(item, selectedId));
	}

	/**
	 * Vuelve a pedir los modelos y las visualizaciones y, si hay un modelo abierto en el visor, lo reabre con los datos nuevos.
	 * @param reopen `false` para no reabrir el modelo del visor (porque a continuación se va a mostrar otra cosa).
	 */
	private async reload(reopen: boolean): Promise<void> {
		const isFocused: boolean = this.IsFocused;
		const modelId: number = this._SelectedModel.Id;
		const wasViewing: boolean = this.ShowViewer;
		const areModelsLoaded: boolean = await this.loadModels();

		await this.loadVisualizations();

		// Mientras se pedían las listas el usuario pudo volver o abrir otro modelo: solo se reabre el que seguía en el visor al empezar
		if (reopen && wasViewing && this.ShowViewer && this._SelectedModel.Id === modelId && areModelsLoaded) {
			const model: BimModel | null = this.findOpenableModel(modelId);

			if (CheckUtils.IsNull(model)) {
				// El modelo se ha borrado o ya no tiene fichero: se avisa y se vuelve a la lista
				this._Notification.Send(this._NO_FILE_TEXT, NotificationLevel.WARNING);
				this.OnBackClicked();
			} else {
				const visualizationId: number = this._Configuration.VisualizationId;
				const hadVisualization: boolean = visualizationId !== ID_NUMERIC_UNDEFINED;

				// Se conserva el aspecto y la visualización elegida; si el modelo es el mismo, el visor no lo descarga otra vez
				this.openModel(model, this._Configuration, isFocused);

				if (
					hadVisualization &&
					this._AreVisualizationsLoaded &&
					CheckUtils.IsUndefined(this.getModelVisualization(visualizationId))
				) {
					// La visualización elegida se ha borrado (por ejemplo, en el editor): se muestra el modelo general y se avisa
					this._Notification.Send(this._VISUALIZATION_REMOVED_TEXT, NotificationLevel.WARNING);
				} else {
					// Se conserva la visualización elegida o no había ninguna
				}
			}
		} else {
			// No había un modelo abierto, no se pide reabrirlo o no se han podido recuperar: las listas ya están al día o se quedan como estaban
		}
	}

	/** Olvida la visualización elegida del modelo anterior y corta lo que estuviera cargándose de ella. */
	private resetSelection(): void {
		this._PiecesCanceller.Cancel();
		// Las piezas guardadas en cada visualización pueden haber cambiado fuera: al volver al catálogo o abrir otro modelo se piden de nuevo
		this._Visualizations.forEach((visualization: Visualization): void => {
			visualization.Pieces = null;
		});
		this._SelectedVisualization = null;
		this.LoadingVisualizationId = ID_NUMERIC_UNDEFINED;
		this.MineVisualizations = [];
		this.setPieces(null);
		this.SharedVisualizations = [];
		this.setFocus(false);
	}

	/** Si había un modelo abierto antes de recargar la página, pregunta si se recupera y, si se acepta, lo abre con su aspecto. */
	private async restoreSession(): Promise<void> {
		const last: BimModelViewerConfiguration | null = LocalStorageManager.GetLastBimModelConfiguration();

		if (CheckUtils.IsNull(last)) {
			// No hay sesión anterior: se muestra Home como siempre
		} else {
			const model: BimModel | null = this.findOpenableModel(last.ModelId);

			if (CheckUtils.IsNull(model)) {
				// El modelo ya no existe o no tiene fichero: la sesión guardada no sirve
				LocalStorageManager.ClearLastBimModelConfiguration();
			} else if (await this._Confirm.Show(this._RESTORE_CONFIRM_TEXT, ConfirmDialogType.QUESTION)) {
				this.openModel(model, last, false);
			} else {
				LocalStorageManager.ClearLastBimModelConfiguration();
			}
		}
	}

	/**
	 * Pasa a ver una sola visualización (sin la lista de las demás) o el modelo con todas ellas.
	 * @param isFocused `true` para ver solo la visualización elegida.
	 */
	private setFocus(isFocused: boolean): void {
		this.IsFocused = isFocused;
		this.CanChooseVisualization = !isFocused;
		this.refreshViewerHeader();
	}

	/**
	 * Guarda las piezas de la visualización elegida y se las pasa al espacio de trabajo, si está abierto.
	 * @param pieces Piezas. Es `null` si no hay ninguna visualización elegida o aún no han llegado.
	 */
	private setPieces(pieces: VisualizationPiece[] | null): void {
		this._Pieces = pieces;
		this._WorkspaceAccess?.SetPieces(pieces);
	}

	/**
	 * Abre un modelo en el visor con todas sus visualizaciones, sin preguntar.
	 * @param modelId Identificador del modelo.
	 */
	private showModel(modelId: number): void {
		const model: BimModel | null = this.findOpenableModel(modelId);

		if (CheckUtils.IsNull(model)) {
			this._Notification.Send(this._NO_FILE_TEXT, NotificationLevel.WARNING);
		} else {
			this.openModel(model, this.createShowConfiguration(model.Id, ID_NUMERIC_UNDEFINED), false);
		}
	}

	/**
	 * Abre una visualización en el visor, sola sobre su modelo y sin preguntar.
	 * @param visualizationId Identificador de la visualización.
	 */
	private showVisualization(visualizationId: number): void {
		const visualization: Visualization | undefined = this._Visualizations.find(
			(item: Visualization): boolean => item.Id === visualizationId
		);
		const model: BimModel | null = CheckUtils.IsUndefined(visualization)
			? null
			: this.findOpenableModel(visualization.BimModelId);

		if (CheckUtils.IsUndefined(visualization)) {
			// La visualización no está en la lista de Inicio: no se ha podido actualizar y se avisa de eso, no de un fichero que falte
			this._Notification.Send(this._REFRESH_ERROR_TEXT, NotificationLevel.WARNING);
		} else if (CheckUtils.IsNull(model)) {
			this._Notification.Send(this._NO_FILE_TEXT, NotificationLevel.WARNING);
		} else {
			this.openModel(model, this.createShowConfiguration(model.Id, visualization.Id), true);
		}
	}

	/** Recupera los modelos y las visualizaciones y, si se recargó la página con un modelo abierto, ofrece volver a él. */
	private async start(): Promise<void> {
		const areModelsLoaded: boolean = await this.loadModels();

		await this.loadVisualizations();

		if (areModelsLoaded) {
			await this.restoreSession();
		} else {
			// Sin modelos no se puede recuperar nada, y lo guardado se conserva para el próximo intento
		}
	}

	//#endregion PRIVATE METHODS
}

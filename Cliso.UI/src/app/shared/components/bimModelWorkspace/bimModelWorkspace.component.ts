import { Component, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';

import {
	BimMarkerTooltipCompiledEvent,
	BimMarkerTooltipComponent
} from 'src/app/shared/components/bimMarkerTooltip/bimMarkerTooltip.component';
import { BimModelDownloadPanelComponent } from 'src/app/shared/components/bimModelDownloadPanel/bimModelDownloadPanel.component';
import { BimModelViewerToolbarComponent } from 'src/app/shared/components/bimModelViewerToolbar/bimModelViewerToolbar.component';
import { BimModelVisualizationsPanelComponent } from 'src/app/shared/components/bimModelVisualizationsPanel/bimModelVisualizationsPanel.component';
import {
	BimViewerCompiledEvent,
	BimViewerComponent,
	BimViewerPointClickedEvent
} from 'src/app/shared/components/bimViewer/bimViewer.component';
import { IBimViewerAccess } from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerElement } from 'src/app/shared/components/bimViewer/models/bimViewerElement.models';
import { BimViewerHighlight } from 'src/app/shared/components/bimViewer/models/bimViewerHighlight.models';
import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerSceneStyle } from 'src/app/shared/components/bimViewer/models/bimViewerSceneStyle.models';
import { BimViewerView } from 'src/app/shared/components/bimViewer/models/bimViewerView.models';
import {
	BIM_MODEL_VIEWER_MAX_PROGRESS,
	BimModelDownloadState,
	BimModelViewerToolbarItem,
	BimModelViewerToolbarItemId,
	BimModelViewerToolbarStyle,
	IBimMarkerTooltipAccess,
	IBimModelWorkspaceAccess
} from 'src/app/shared/definitions/bimModelViewer.definitions';
import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { IconName } from 'src/app/shared/definitions/icons.definitions';
import { NotificationLevel } from 'src/app/shared/definitions/notifications.definitions';
import {
	IVisualizationPieceEditorAccess,
	IVisualizationPieceLayer,
	IVisualizationPieceLayerEvents,
	VisualizationListItem,
	VisualizationPieceListItem,
	VisualizationPieceTooltip,
	VisualizationPieceType,
	VisualizationPieceTypeInfo
} from 'src/app/shared/definitions/visualization.definitions';
import { BimModel } from 'src/app/shared/models/bimModel/bimModel.models';
import { BimModelViewerConfiguration } from 'src/app/shared/models/bimModelViewer/bimModelViewerConfiguration.models';
import { Color } from 'src/app/shared/models/color/color.models';
import { TryGetResult } from 'src/app/shared/models/common/tryGetResult.models';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { DataAccessService } from 'src/app/shared/services/dataAccess.service';
import { NotificationService } from 'src/app/shared/services/notification.service';
import { BimModelUtils } from 'src/app/shared/utils/bimModel/bimModelUtils.utils';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { ErrorUtils } from 'src/app/shared/utils/error.utils';
import { HttpRequestCanceller } from 'src/app/shared/utils/httpRequestCanceller.utils';
import { IconsUtils } from 'src/app/shared/utils/icons.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { BimModelViewerMapper } from 'src/app/shared/utils/mappers/bimModelViewerMapper.utils';
import { RequestUtils } from 'src/app/shared/utils/request.utils';
import { VisualizationPieceTypes } from 'src/app/shared/utils/visualization/visualizationPieceTypes.utils';
import { VisualizationPiecesSession } from 'src/app/shared/utils/visualization/visualizationPiecesSession.utils';

/** Capa de pieza con el tipo de pieza del que pinta las piezas. */
type PieceLayerEntry = {
	Layer: IVisualizationPieceLayer;
	Type: VisualizationPieceType;
};

/** El espacio de trabajo del modelo está listo: trae el acceso con el que se le puede operar. */
export class BimModelWorkspaceCompiledEvent {
	//#region PUBLIC PROPERTIES

	/** Acceso para operar el espacio de trabajo. */
	public readonly Access: IBimModelWorkspaceAccess;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param access Acceso para operar el espacio de trabajo.
	 */
	constructor(access: IBimModelWorkspaceAccess) {
		this.Access = access;
	}

	//#endregion CONSTRUCTOR
}

/**
 * Espacio de trabajo de un modelo BIM: junta el visor 3D, el panel de descarga, la barra de herramientas, el panel plegable
 * (visualizaciones y piezas) y la información emergente de los marcadores, y traduce los datos de la aplicación (modelo,
 * configuración, piezas) a lo que entiende cada una. Qué modelo, contenido y piezas se trabajan se le pide con el `Access`
 * que entrega en `compiled`. No modifica la configuración ni las piezas que recibe como propias: avisa de los cambios con
 * `configurationChanged` (una copia) y `changed` (las piezas se cambian en su sitio).
 */
@Component({
	selector: 'app-bim-model-workspace',
	imports: [
		BimMarkerTooltipComponent,
		BimModelDownloadPanelComponent,
		BimModelViewerToolbarComponent,
		BimModelVisualizationsPanelComponent,
		BimViewerComponent,
		MatButtonModule,
		MatTooltipModule
	],
	templateUrl: './bimModelWorkspace.component.html',
	styleUrl: './bimModelWorkspace.component.scss'
})
export class BimModelWorkspaceComponent implements OnChanges, OnDestroy {
	//#region DECORATORS

	/** `true` si el usuario puede añadir, quitar, mover y cambiar piezas. */
	@Input() public CanEdit: boolean = false;

	/** Se emite cuando se ha cambiado la lista de piezas o alguna de ellas. */
	@Output() public changed: EventEmitter<void> = new EventEmitter<void>();

	/** Se emite cuando el espacio de trabajo está listo, con el acceso para operarlo. */
	@Output() public compiled: EventEmitter<BimModelWorkspaceCompiledEvent> = new EventEmitter<BimModelWorkspaceCompiledEvent>();

	/** Se emite con una copia de la configuración cada vez que cambia el aspecto o las vistas de la cámara. */
	@Output() public configurationChanged: EventEmitter<BimModelViewerConfiguration> =
		new EventEmitter<BimModelViewerConfiguration>();

	/** `true` mientras se cargan las visualizaciones. */
	@Input() public IsLoadingVisualizations: boolean = false;

	/** Identificador de la visualización cuyas piezas se están cargando. Sin definir si no se carga ninguna. */
	@Input() public LoadingVisualizationId: number = ID_NUMERIC_UNDEFINED;

	/** Fichas de las visualizaciones del usuario conectado. */
	@Input() public MineVisualizations: VisualizationListItem[] = [];

	/** Fichas de las visualizaciones que otros usuarios han compartido. */
	@Input() public SharedVisualizations: VisualizationListItem[] = [];

	/** `true` si el visor lleva el panel plegable, con su botón en la barra de herramientas. */
	@Input() public ShowPanel: boolean = true;

	/** `true` si se muestra la barra de herramientas con el menú de estilos. */
	@Input() public ShowToolbar: boolean = true;

	/** `true` si el panel lleva la pestaña con la lista de visualizaciones, para elegir una. */
	@Input() public ShowVisualizations: boolean = false;

	/** Se emite con la visualización que se elige en la lista. */
	@Output() public visualizationSelected: EventEmitter<Visualization> = new EventEmitter<Visualization>();

	//#endregion DECORATORS

	//#region PUBLIC CONSTANTS

	//#region LANGUAGE TEXTS

	/** Nombre accesible del visor 3D. */
	public readonly CANVAS_TEXT: string = LanguageManager.GetText('BMW_CANVAS');

	/** Mensaje cuando no hay ningún modelo que mostrar. */
	public readonly EMPTY_TEXT: string = LanguageManager.GetText('BMW_EMPTY');

	/** Mensaje cuando el modelo no se ha podido mostrar. */
	public readonly ERROR_TEXT: string = LanguageManager.GetText('BMW_ERROR');

	/** Desplegar o plegar el panel integrado en el visor. */
	public readonly PANEL_TEXT: string = LanguageManager.GetText('BMW_PANEL');

	/** Indicación de que cada clic en el modelo añade un punto a la pieza seleccionada. */
	public readonly PICKING_TEXT: string = LanguageManager.GetText('BMW_PICKING');

	/** Indicación de que el siguiente clic en el modelo coloca la pieza elegida. */
	public readonly PLACING_TEXT: string = LanguageManager.GetText('BMW_PLACING');

	/** Mensaje mientras se procesa el modelo ya descargado. */
	public readonly PROCESSING_TEXT: string = LanguageManager.GetText('BMW_PROCESSING');

	//#endregion LANGUAGE TEXTS

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	/** Modelo vacío, sin identificador: es lo que se tiene cuando no se abre ningún modelo guardado. */
	private readonly _NO_MODEL: BimModel = BimModelUtils.CreateEmpty();

	//#region LANGUAGE TEXTS

	/** Aviso de que no se ha podido anclar la pieza al elemento elegido. */
	private readonly _ANCHOR_ERROR_TEXT: string = LanguageManager.GetText('BMW_ANCHOR_ERROR');

	/** Aviso de que se ha fijado la vista actual como vista inicial. */
	private readonly _DEFAULT_VIEW_SET_TEXT: string = LanguageManager.GetText('BMW_DEFAULT_VIEW_SET');

	/** Aviso de que no se han podido cargar los elementos del modelo para anclar piezas. */
	private readonly _ELEMENTS_LOAD_ERROR_TEXT: string = LanguageManager.GetText('BMW_ELEMENTS_LOAD_ERROR');

	/** Mostrar u ocultar la rejilla. */
	private readonly _GRID_TEXT: string = LanguageManager.GetText('BMW_GRID');

	/** Activar o desactivar el resaltado de elementos al hacer clic. */
	private readonly _HIGHLIGHT_TEXT: string = LanguageManager.GetText('BMW_HIGHLIGHT');

	/** Aviso de que no se ha podido preparar el dibujo de un tipo de pieza en el visor. */
	private readonly _LAYERS_ERROR_TEXT: string = LanguageManager.GetText('BMW_LAYERS_ERROR');

	/** Aviso de que no se ha podido llevar la vista a la pieza. */
	private readonly _LOCATE_ERROR_TEXT: string = LanguageManager.GetText('BMW_LOCATE_ERROR');

	/** Aviso de que no se ha podido crear la pieza del tipo elegido. */
	private readonly _PIECE_CREATE_ERROR_TEXT: string = LanguageManager.GetText('BMW_PIECE_CREATE_ERROR');

	/** Aviso de que no se ha podido volver a la vista inicial. */
	private readonly _RESET_VIEW_ERROR_TEXT: string = LanguageManager.GetText('BMW_RESET_VIEW_ERROR');

	/** Volver con la cámara a la vista inicial. */
	private readonly _RESET_VIEW_TEXT: string = LanguageManager.GetText('BMW_RESET_VIEW');

	/** Fijar la vista actual como vista inicial. */
	private readonly _SET_DEFAULT_VIEW_TEXT: string = LanguageManager.GetText('BMW_SET_DEFAULT_VIEW');

	//#endregion LANGUAGE TEXTS

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Vista a la que vuelve la cámara al restaurar la vista. Es `null` si se usa la del encuadre automático del modelo. */
	public DefaultView: BimViewerView | null = null;

	/** Bytes descargados del modelo que se abre, para el panel de descarga. */
	public DownloadedBytes: number = 0;

	/** Estado de la descarga del modelo que se abre, para el panel de descarga. */
	public DownloadState: BimModelDownloadState = BimModelDownloadState.LOADING;

	/** `true` si hay piezas con las que trabajar: mientras no las hay, la pestaña de piezas del panel no se puede abrir. */
	public HasPieces: boolean = false;

	/** Elementos que el visor 3D pinta resaltados, según la política de resaltado del aspecto. */
	public Highlights: BimViewerHighlight[] = [];

	/** `true` mientras está abierto el panel flotante para elegir el tipo de pieza que se añade. */
	public IsPickerOpen: boolean = false;

	/** `true` si cada clic en el modelo se entrega a quien pidió añadir puntos. */
	public IsPicking: boolean = false;

	/** `true` si el siguiente clic en el modelo coloca una pieza. */
	public IsPlacing: boolean = false;

	/** `true` si el panel plegable está plegado. */
	public IsSidePanelClosed: boolean = true;

	/** `true` si el panel plegable está desplegado. */
	public IsSidePanelOpen: boolean = false;

	/** Piezas, para su lista. */
	public Items: VisualizationPieceListItem[] = [];

	/** Modelo que se está abriendo, para el panel de descarga. Sin identificador si no se abre ninguno guardado. */
	public LoadingModel: BimModel = this._NO_MODEL;

	/** Icono del botón del panel plegable. */
	public PanelIcon: string = IconsUtils.GetUrl(IconName.LIST);

	/** Lo que los paneles de detalle de las piezas pueden hacer con el modelo y con la pieza seleccionada. */
	public readonly PieceEditorAccess: IVisualizationPieceEditorAccess = {
		AnchorSelectedPiece: (elementId: number): Promise<void> => this.anchorSelectedPiece(elementId),
		GetLoadedModelElements: (): BimViewerElement[] => this._ModelElements,
		GetModelElements: (): Promise<BimViewerElement[]> => this.getModelElements(),
		SetPointPicking: (onPicked: ((hit: BimViewerHit) => void) | null): void => this.setPointPicking(onPicked)
	};

	/** Aspecto de la escena del visor 3D. */
	public SceneStyle: BimViewerSceneStyle = new BimViewerSceneStyle();

	/** Pieza seleccionada, para su panel de detalle. Es `null` si no hay ninguna. */
	public SelectedPiece: VisualizationPiece | null = null;

	/** `true` mientras se muestra el panel de descarga en lugar del visor. */
	public ShowDownloadPanel: boolean = false;

	/** `true` si el botón que despliega o pliega el panel va suelto sobre el visor: hay panel pero no barra de herramientas. */
	public ShowPanelButton: boolean = false;

	/** Botones de la barra de herramientas. */
	public ToolbarItems: BimModelViewerToolbarItem[] = [];

	/** Valores del menú de estilos de la barra, tomados de la configuración de trabajo. */
	public ToolbarStyle: BimModelViewerToolbarStyle = {
		BackgroundColor: STRING_UNDEFINED,
		GridColor: STRING_UNDEFINED,
		GridPrimarySize: 0,
		GridSecondarySize: 0,
		HighlightColor: STRING_UNDEFINED
	};

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Acciones con las que se opera el espacio de trabajo desde fuera. */
	private readonly _Access: IBimModelWorkspaceAccess = {
		ClearModel: (): Promise<void> => this.clearModel(),
		SetContent: (content: Blob, configuration: BimModelViewerConfiguration): Promise<void> =>
			this.setContent(content, configuration),
		SetModel: (model: BimModel, configuration: BimModelViewerConfiguration): Promise<void> => this.setModel(model, configuration),
		SetPieces: (pieces: VisualizationPiece[] | null): Promise<void> => this.setPieces(pieces)
	};

	/** `true` si los elementos del modelo ya se han pedido con éxito. */
	private _AreModelElementsLoaded: boolean = false;

	/**
	 * Corta las peticiones pendientes al cerrar el espacio de trabajo o cancelar la descarga. Cada descarga tiene el suyo: una
	 * descarga que ya no lo encuentra aquí está superada o cancelada y no toca el estado.
	 */
	private _Canceller: HttpRequestCanceller = new HttpRequestCanceller();

	/** Copia de trabajo de la configuración: es lo que se modifica, nunca la que se recibió al abrir. */
	private _Configuration: BimModelViewerConfiguration = new BimModelViewerConfiguration(ID_NUMERIC_UNDEFINED);

	/** Acceso al API. */
	private readonly _DataAccess: DataAccessService;

	/** Petición en curso de los elementos del modelo, para que quien los pida a la vez espere a la misma. Es `null` si no hay ninguna. */
	private _ElementsRequest: Promise<BimViewerElement[]> | null = null;

	/** Identificador local del último elemento pulsado en el modelo, que es el que se resalta. Es `null` si no hay ninguno. */
	private _HighlightedLocalId: number | null = null;

	/** Vista en la que se coloca la cámara al cargar el modelo. Es `null` si se queda en la vista por defecto. */
	private _InitialView: BimViewerView | null = null;

	/** `true` cuando el espacio de trabajo se ha destruido: su `Access` deja de hacer nada aunque alguien aún lo guarde. */
	private _IsDestroyed: boolean = false;

	/** Elementos del modelo BIM, a los que se pueden anclar las piezas. Vacío mientras no se han pedido. */
	private _ModelElements: BimViewerElement[] = [];

	/** Avisa al usuario de los fallos. */
	private readonly _Notification: NotificationService;

	/** Modelo guardado puesto en el visor. Es `null` si no hay ninguno o lo que se muestra es un fichero suelto. */
	private _OpenedModel: BimModel | null = null;

	/** Lo que las capas de pieza pueden avisar al espacio de trabajo. */
	private readonly _LayerEvents: IVisualizationPieceLayerEvents = {
		OnPieceClicked: (localId: string): void => this._Zone.run((): void => this.selectPieceFromViewer(localId)),
		OnPieceHovered: (localId: string | null, x: number, y: number): void =>
			this._Zone.run((): void => this.showPieceTooltip(localId, x, y)),
		OnPieceMoved: (localId: string, hit: BimViewerHit): void => this._Zone.run((): void => this.movePieceFromViewer(localId, hit))
	};

	/** Capas de pieza, una por tipo que se pinta con capa. Vacío mientras el visor no está listo. */
	private _PieceLayers: PieceLayerEntry[] = [];

	/** Tipo de la pieza que se colocará con el siguiente clic en el modelo. Es `null` si no se está colocando ninguna. */
	private _PlacingType: VisualizationPieceType | null = null;

	/** Quien recibe lo alcanzado con cada clic en el modelo mientras se añaden puntos. Es `null` si no se añaden. */
	private _PointPicker: ((hit: BimViewerHit) => void) | null = null;

	/** Piezas con las que se trabaja y cuál está seleccionada. */
	private readonly _Session: VisualizationPiecesSession = new VisualizationPiecesSession();

	/** Acceso para operar la información emergente de los marcadores. Es `null` hasta que está lista. */
	private _TooltipAccess: IBimMarkerTooltipAccess | null = null;

	/** Acceso para operar el visor 3D. Es `null` mientras el visor no está listo. */
	private _ViewerAccess: IBimViewerAccess | null = null;

	/** Contenido del fichero IFC que se muestra en el visor 3D. Es `null` mientras no hay ninguno. */
	private _ViewerContent: Blob | null = null;

	/** Zona de Angular, para que los avisos que llegan de fuera de ella actualicen la pantalla. */
	private readonly _Zone: NgZone;

	//#endregion PRIVATE PROPERTIES

	//#region EMITTERS

	private emitChanged(): void {
		this.changed.emit();
	}

	private emitCompiled(): void {
		this.compiled.emit(new BimModelWorkspaceCompiledEvent(this._Access));
	}

	private emitConfigurationChanged(): void {
		this.configurationChanged.emit(this._Configuration.Clone());
	}

	private emitVisualizationSelected(visualization: Visualization): void {
		this.visualizationSelected.emit(visualization);
	}

	//#endregion EMITTERS

	//#region CONSTRUCTOR

	/**
	 * @param dataAccess Acceso al API.
	 * @param notification Avisa al usuario de los fallos.
	 * @param zone Zona de Angular.
	 */
	constructor(dataAccess: DataAccessService, notification: NotificationService, zone: NgZone) {
		this._DataAccess = dataAccess;
		this._Notification = notification;
		this._Zone = zone;
		this.refreshStyleFields();
		this.refreshToolbar();
	}

	//#endregion CONSTRUCTOR

	//#region ANGULAR LIFECYCLE

	public ngOnChanges(): void {
		if (!this.CanEdit) {
			this.IsPickerOpen = false;
			this.setPlacing(null);
			this.setPointPicking(null);
		} else {
			// Al editar se pueden seguir colocando piezas
		}

		this._PieceLayers.forEach((entry: PieceLayerEntry): void => entry.Layer.SetEditable(this.CanEdit));
		// Sin barra de herramientas, el panel se abre con un botón suelto sobre el visor
		this.ShowPanelButton = this.ShowPanel && !this.ShowToolbar;
		this.refreshToolbar();
	}

	public ngOnDestroy(): void {
		this._IsDestroyed = true;
		this.disposePieceLayers();
		this._PointPicker = null;
		this._ViewerAccess = null;
		this._TooltipAccess = null;
		this._Canceller.Destroy();
		this.changed.complete();
		this.compiled.complete();
		this.configurationChanged.complete();
		this.visualizationSelected.complete();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region SUBSCRIBERS

	public OnAddPieceClicked(): void {
		// Pulsarlo mientras se está colocando una pieza cancela la colocación
		if (this.IsPlacing) {
			this.setPlacing(null);
		} else {
			this.IsPickerOpen = !this.IsPickerOpen;
		}
	}

	public OnCancelClicked(): void {
		// La descarga pendiente queda obsoleta y se corta
		this.renewCanceller();
		this.setDownload(BimModelDownloadState.STOPPED, null);
	}

	public OnPanelButtonClicked(): void {
		this.setSidePanelOpen(this.IsSidePanelClosed);
	}

	public OnPickerClosed(): void {
		this.IsPickerOpen = false;
	}

	public OnPickerTypeChosen(type: VisualizationPieceType): void {
		this.IsPickerOpen = false;

		const found: TryGetResult<VisualizationPieceTypeInfo> = VisualizationPieceTypes.TryGet(type);

		if (found.Success && !(found.Result as VisualizationPieceTypeInfo).IsPlacedByClick) {
			// Este tipo se crea sin colocarlo: se añade ya y sus datos se completan en su panel
			this.setPlacing(null);
			this.createPieceWithoutPlacing(type);
		} else {
			// Las piezas de este tipo se colocan con un clic en el modelo
			this.setPlacing(type);
		}
	}

	public OnPieceChanged(): void {
		this.markChanged();
	}

	public OnPieceDeleted(): void {
		if (this.CanEdit && this._Session.DeleteSelected()) {
			this.setPointPicking(null);
			this._TooltipAccess?.Hide();
			this.markChanged();
		} else {
			// No se puede editar o no hay ninguna pieza seleccionada que quitar
		}
	}

	public async OnPieceLocateRequested(): Promise<void> {
		const selected: VisualizationPiece | null = this._Session.GetSelected();
		const point: BimViewerPoint | null = CheckUtils.IsNull(selected) ? null : selected.GetFocusPoint();

		if (!CheckUtils.IsNull(point) && !CheckUtils.IsNull(this._ViewerAccess)) {
			try {
				await this._ViewerAccess.FocusPoint(point);
			} catch (error) {
				this._Notification.Send(this._LOCATE_ERROR_TEXT, NotificationLevel.DANGER);
				console.warn(`BimModelWorkspaceComponent.OnPieceLocateRequested() => ${ErrorUtils.GetMessage(error)}`);
			}
		} else {
			// No hay pieza seleccionada, no tiene lugar en el modelo o el visor aún no está listo
		}
	}

	public OnPieceSelected(pieceId: string): void {
		if (pieceId !== this._Session.SelectedPieceId) {
			// Al pasar a otra pieza se sale del modo de añadir puntos, que era de la anterior
			this.setPointPicking(null);
		} else {
			// Sigue la misma pieza: el modo de añadir puntos continúa
		}

		this._Session.Select(pieceId);
		this.refreshPieces();
	}

	public OnPointClicked(event: BimViewerPointClickedEvent): void {
		// Un clic fuera del modelo quita el resaltado; uno sobre un elemento lo resalta
		this._HighlightedLocalId = CheckUtils.IsNull(event.Hit) ? null : event.Hit.LocalId;
		this.refreshHighlights();

		if (!CheckUtils.IsNull(event.Hit) && this.IsPlacing && this.CanEdit) {
			this.placePiece(event.Hit);
		} else if (!CheckUtils.IsNull(event.Hit) && !CheckUtils.IsNull(this._PointPicker) && this.CanEdit) {
			// Se están añadiendo puntos: el clic se entrega a quien los pidió
			this._PointPicker(event.Hit);
		} else {
			// No se está colocando ninguna pieza: el clic solo mueve el modelo
		}
	}

	public async OnRetryClicked(): Promise<void> {
		await this.loadModel();
	}

	public OnStyleChanged(style: BimModelViewerToolbarStyle): void {
		this._Configuration.Style.BackgroundColor = Color.FromHex(style.BackgroundColor);
		this._Configuration.Style.GridColor = Color.FromHex(style.GridColor);
		this._Configuration.Style.GridPrimarySize = style.GridPrimarySize;
		this._Configuration.Style.GridSecondarySize = style.GridSecondarySize;
		this._Configuration.Style.HighlightColor = Color.FromHex(style.HighlightColor);
		this.applyStyle();
	}

	public async OnToolbarItemClicked(id: BimModelViewerToolbarItemId): Promise<void> {
		switch (id) {
			case BimModelViewerToolbarItemId.GRID:
				this._Configuration.Style.GridVisible = !this._Configuration.Style.GridVisible;
				this.applyStyle();
				break;
			case BimModelViewerToolbarItemId.HIGHLIGHT:
				this._Configuration.Style.HighlightEnabled = !this._Configuration.Style.HighlightEnabled;
				this.applyStyle();
				break;
			case BimModelViewerToolbarItemId.PANEL:
				this.setSidePanelOpen(this.IsSidePanelClosed);
				break;
			case BimModelViewerToolbarItemId.RESET_VIEW:
				if (CheckUtils.IsNull(this._ViewerAccess)) {
					// El visor aún no está listo
				} else {
					await this.resetView(this._ViewerAccess);
				}
				break;
			case BimModelViewerToolbarItemId.SET_DEFAULT_VIEW:
				if (CheckUtils.IsNull(this._ViewerAccess)) {
					// El visor aún no está listo
				} else {
					const view: BimViewerView | null = this._ViewerAccess.GetCurrentView();

					if (CheckUtils.IsNull(view)) {
						// Aún no hay modelo cargado: no hay vista que fijar
					} else {
						this._Configuration.DefaultView = view;
						this.DefaultView = view;
						this.emitConfigurationChanged();
						this._Notification.Send(this._DEFAULT_VIEW_SET_TEXT, NotificationLevel.SUCCESS);
					}
				}
				break;
			default:
				console.warn(`BimModelWorkspaceComponent.OnToolbarItemClicked() => botón desconocido: ${id}`);
				break;
		}
	}

	public OnTooltipCompiled(event: BimMarkerTooltipCompiledEvent): void {
		this._TooltipAccess = event.Access;
	}

	public OnViewChanged(view: BimViewerView): void {
		this._Configuration.CurrentView = view;
		this.emitConfigurationChanged();
	}

	public OnViewerCompiled(event: BimViewerCompiledEvent): void {
		this._ViewerAccess = event.Access;
		void this.createPieceLayers(event.Access);
		this.refreshToolbar();
		this.emitCompiled();
	}

	public OnVisualizationSelected(visualization: Visualization): void {
		this.emitVisualizationSelected(visualization);
	}

	//#endregion SUBSCRIBERS

	//#region PRIVATE METHODS

	/**
	 * Adopta la configuración recibida al abrir algo: trabaja con una copia suya y deja al día todo lo que depende de ella.
	 * @param configuration Configuración con la que se muestra lo que se abre.
	 */
	private acceptConfiguration(configuration: BimModelViewerConfiguration): void {
		this._Configuration = configuration.Clone();
		this.DefaultView = this._Configuration.DefaultView;
		this._InitialView = this._Configuration.CurrentView;
		// Lo resaltado era de lo que se mostraba antes
		this._HighlightedLocalId = null;
		this.refreshStyleFields();
		this.refreshToolbar();
	}

	/**
	 * Lleva la pieza seleccionada al centro de un elemento del modelo y la deja anclada a él. Si falla, avisa al usuario.
	 * @param elementId Identificador local del elemento del modelo.
	 */
	private async anchorSelectedPiece(elementId: number): Promise<void> {
		const piece: VisualizationPiece | null = this._Session.GetSelected();

		if (this.CanEdit && !CheckUtils.IsNull(piece) && !CheckUtils.IsNull(this._ViewerAccess)) {
			try {
				const center: BimViewerPoint | null = await this._ViewerAccess.GetElementCenter(elementId);

				if (!CheckUtils.IsNull(center) && piece === this._Session.GetSelected()) {
					this._Session.Move(piece.LocalId, center, elementId);
					this.markChanged();
				} else {
					// El elemento no tiene geometría (la pieza se queda donde estaba) o ya no es la pieza seleccionada
				}
			} catch (error) {
				this._Notification.Send(this._ANCHOR_ERROR_TEXT, NotificationLevel.DANGER);
				console.warn(`BimModelWorkspaceComponent.anchorSelectedPiece() => ${ErrorUtils.GetMessage(error)}`);
			}
		} else {
			// No se puede editar, no hay pieza seleccionada o el visor aún no está listo
		}
	}

	/** Traduce el aspecto de la configuración de trabajo para el visor 3D y el menú de estilos, y avisa de que la configuración ha cambiado. */
	private applyStyle(): void {
		// También se actualiza lo que muestra el menú: si no, al reconstruirse los botones el menú recuperaría los valores anteriores
		this.refreshStyleFields();
		this.refreshToolbar();
		this.emitConfigurationChanged();
	}

	/** Quita el modelo del visor y cancela lo que estuviera descargándose. No cambia las piezas. */
	private async clearModel(): Promise<void> {
		if (!this._IsDestroyed) {
			this._OpenedModel = null;
			this.resetModelElements();
			this.LoadingModel = this._NO_MODEL;
			this.renewCanceller();
			await this.showContent(null);
		} else {
			// El espacio de trabajo ya se ha cerrado: no hay nada que quitar
		}
	}

	/**
	 * Crea una pieza del tipo indicado sin colocarla con un clic, la añade a la lista y la selecciona. Si falla, avisa al usuario.
	 * @param type Tipo de la pieza a crear.
	 */
	private createPieceWithoutPlacing(type: VisualizationPieceType): void {
		if (this.CanEdit && this._Session.HasPieces()) {
			if (CheckUtils.IsNull(this._Session.Add(type, null))) {
				this._Notification.Send(this._PIECE_CREATE_ERROR_TEXT, NotificationLevel.DANGER);
				console.warn('BimModelWorkspaceComponent.createPieceWithoutPlacing() => no se ha podido crear la pieza del tipo elegido');
			} else {
				this.markChanged();
			}
		} else {
			// No se puede editar o las piezas aún no están cargadas: no hay dónde ponerla
		}
	}

	/**
	 * Crea una capa por cada tipo de pieza del catálogo que se pinta con capa y la une al visor. Las piezas del tipo las pinta ella.
	 * Si falla la de un tipo, las demás se crean igual y se avisa una sola vez al usuario.
	 * @param viewer Acceso al visor 3D.
	 */
	private async createPieceLayers(viewer: IBimViewerAccess): Promise<void> {
		let failedCount: number = 0;

		this.disposePieceLayers();

		for (const info of VisualizationPieceTypes.GetAll()) {
			let layer: IVisualizationPieceLayer | null = null;

			try {
				layer = await info.CreateLayer();

				if (!this._IsDestroyed && this._ViewerAccess === viewer) {
					layer.Attach(viewer, this._LayerEvents);
					layer.SetEditable(this.CanEdit);
					this._PieceLayers.push({ Layer: layer, Type: info.Type });
				} else {
					// El visor ya no es este (o el componente se ha destruido) mientras se cargaba la capa: se descarta
					layer.Dispose();
				}
			} catch (error) {
				if (!CheckUtils.IsNull(layer) && !this._PieceLayers.some((item: PieceLayerEntry): boolean => item.Layer === layer)) {
					// La capa se creó pero no llegó a registrarse: se libera para no dejar recursos colgados
					layer.Dispose();
				} else {
					// No llegó a crearse, o ya está registrada y se libera con las demás
				}

				failedCount++;
				console.warn(
					`BimModelWorkspaceComponent.createPieceLayers() => no se ha podido crear la capa del tipo ${info.Type}`,
					error
				);
			}
		}

		if (failedCount > 0 && !this._IsDestroyed) {
			this._Notification.Send(this._LAYERS_ERROR_TEXT, NotificationLevel.DANGER);
		} else {
			// Todas las capas se han creado, o el espacio de trabajo ya se ha cerrado
		}

		this.refreshPieceLayers();
	}

	/** Crea el botón del panel plegable, si el espacio de trabajo lo lleva; si no, la lista queda vacía. */
	private createPanelItems(): BimModelViewerToolbarItem[] {
		const result: BimModelViewerToolbarItem[] = [];

		if (this.ShowPanel) {
			result.push({
				IconUrl: IconsUtils.GetUrl(IconName.LIST),
				Id: BimModelViewerToolbarItemId.PANEL,
				IsActive: !this.IsSidePanelClosed,
				IsDisabled: false,
				Text: this.PANEL_TEXT
			});
		} else {
			// Sin panel plegable no hay botón que mostrar
		}

		return result;
	}

	/** Suelta las capas de pieza: se quitan del visor. */
	private disposePieceLayers(): void {
		this._PieceLayers.forEach((entry: PieceLayerEntry): void => entry.Layer.Dispose());
		this._PieceLayers = [];
	}

	/**
	 * Devuelve los elementos del modelo, a los que se pueden anclar las piezas. Los pide al visor solo si aún no los tiene, una vez
	 * por modelo; quien los pida mientras llegan espera a la misma petición.
	 * @returns Los elementos, o una lista vacía si el visor aún no está listo o la petición falla.
	 */
	private async getModelElements(): Promise<BimViewerElement[]> {
		const viewer: IBimViewerAccess | null = this._ViewerAccess;
		let result: BimViewerElement[] = [];

		if (this._AreModelElementsLoaded) {
			result = this._ModelElements;
		} else if (CheckUtils.IsNull(viewer)) {
			// El visor aún no está listo: no hay nada que pedir
		} else {
			if (CheckUtils.IsNull(this._ElementsRequest)) {
				this._ElementsRequest = this.requestModelElements(viewer);
			} else {
				// Ya se están pidiendo: se espera a esa misma petición
			}

			const request: Promise<BimViewerElement[]> = this._ElementsRequest;

			try {
				result = await request;
			} finally {
				// Si hubo un cambio de modelo entretanto, la petición pendiente ya es otra y no se toca
				if (this._ElementsRequest === request) {
					this._ElementsRequest = null;
				} else {
					// Otra petición ha tomado el relevo
				}
			}
		}

		return result;
	}

	/** Descarga el modelo que se abre y lo muestra. Una descarga anterior, si sigue en curso, ya no hace falta: se corta. */
	private async loadModel(): Promise<void> {
		this.renewCanceller();

		const canceller: HttpRequestCanceller = this._Canceller;

		this.setDownload(BimModelDownloadState.LOADING, null);
		// Mientras llega el modelo nuevo no se deja el anterior en el visor
		await this.showContent(null);

		// Durante la espera pudo cancelarse esta descarga, pedirse otra o cerrarse el espacio de trabajo
		if (canceller === this._Canceller) {
			try {
				const result: TryGetResult<Blob> = await RequestUtils.AwaitRequestWithProgress(
					this._DataAccess.BimModels.GetContent(this.LoadingModel.Id),
					canceller,
					(percent: number): void => {
						if (canceller === this._Canceller) {
							this.setDownload(BimModelDownloadState.LOADING, percent);
						} else {
							// Ya se pidió otra descarga o se canceló esta
						}
					}
				);

				if (result.Success && canceller === this._Canceller) {
					await this.showContent(result.Result);
				} else {
					// Petición cancelada o superada por otra: no hay nada que hacer
				}
			} catch (error) {
				if (canceller === this._Canceller) {
					this.setDownload(BimModelDownloadState.ERROR, null);
				} else {
					// El usuario ya canceló esta descarga: el fallo no le importa
				}

				console.warn(`BimModelWorkspaceComponent.loadModel() => ${ErrorUtils.GetMessage(error)}`);
			}
		} else {
			// Descarga superada o cancelada antes de pedirse: no hay nada que descargar
		}
	}

	/** Recalcula lo que se muestra de las piezas y avisa de que han cambiado. */
	private markChanged(): void {
		this.refreshPieces();
		this.emitChanged();
	}

	/**
	 * Coloca en el modelo la pieza del tipo elegido, donde se ha hecho clic, y sale del modo colocación.
	 * @param hit Lo alcanzado en el modelo con el clic.
	 */
	private placePiece(hit: BimViewerHit): void {
		if (this._Session.HasPieces()) {
			if (CheckUtils.IsNull(this._Session.Add(this._PlacingType, hit))) {
				this._Notification.Send(this._PIECE_CREATE_ERROR_TEXT, NotificationLevel.DANGER);
				console.warn('BimModelWorkspaceComponent.placePiece() => no se ha podido crear la pieza del tipo elegido');
			} else {
				this.markChanged();
			}
		} else {
			// Las piezas aún no están cargadas: no hay dónde ponerla
		}

		this.setPlacing(null);
	}

	/** Calcula los resaltados del visor 3D: el elemento pulsado, si el aspecto lo pide, con el color de resaltado. */
	private refreshHighlights(): void {
		if (this._Configuration.Style.HighlightEnabled && !CheckUtils.IsNull(this._HighlightedLocalId)) {
			this.Highlights = [
				new BimViewerHighlight(
					[this._HighlightedLocalId],
					BimModelViewerMapper.ToViewerColor(this._Configuration.Style.HighlightColor)
				)
			];
		} else {
			this.Highlights = [];
		}
	}

	/** Deja calculado lo que la plantilla necesita de las piezas, y las capas del visor al día. */
	private refreshPieces(): void {
		this.HasPieces = this._Session.HasPieces();
		this.Items = this._Session.GetItems();
		this.SelectedPiece = this._Session.GetSelected();
		this.refreshPieceLayers();
	}

	/** Pasa a cada capa de pieza las piezas de su tipo y cuál de ellas está seleccionada. */
	private refreshPieceLayers(): void {
		const pieces: VisualizationPiece[] = this._Session.Pieces ?? [];

		this._PieceLayers.forEach((entry: PieceLayerEntry): void => {
			const selected: VisualizationPiece | null = this._Session.GetSelected();
			const selectedId: string | null = !CheckUtils.IsNull(selected) && selected.Type === entry.Type ? selected.LocalId : null;

			entry.Layer.SetPieces(
				pieces.filter((piece: VisualizationPiece): boolean => piece.Type === entry.Type),
				selectedId
			);
		});
	}

	/** Deja calculado lo que la plantilla necesita para saber qué mostrar: el panel de descarga o el visor. */
	private refreshState(): void {
		this.ShowDownloadPanel = CheckUtils.IsNull(this._ViewerContent) && this.LoadingModel.Id !== ID_NUMERIC_UNDEFINED;
	}

	/** Copia el aspecto de la configuración de trabajo a lo que muestra el menú de estilos y lo traduce para el visor 3D. */
	private refreshStyleFields(): void {
		this.ToolbarStyle = {
			BackgroundColor: this._Configuration.Style.BackgroundColor.HexColor,
			GridColor: this._Configuration.Style.GridColor.HexColor,
			GridPrimarySize: this._Configuration.Style.GridPrimarySize,
			GridSecondarySize: this._Configuration.Style.GridSecondarySize,
			HighlightColor: this._Configuration.Style.HighlightColor.HexColor
		};
		this.SceneStyle = BimModelViewerMapper.ToSceneStyle(this._Configuration.Style);
		this.refreshHighlights();
	}

	/** Construye los botones de la barra con su estado actual. Los de vista esperan a que el visor esté listo. */
	private refreshToolbar(): void {
		const isViewerNotReady: boolean = CheckUtils.IsNull(this._ViewerAccess);

		this.ToolbarItems = [
			...this.createPanelItems(),
			{
				IconUrl: IconsUtils.GetUrl(IconName.FIT_SCREEN),
				Id: BimModelViewerToolbarItemId.RESET_VIEW,
				IsActive: null,
				IsDisabled: isViewerNotReady,
				Text: this._RESET_VIEW_TEXT
			},
			{
				IconUrl: IconsUtils.GetUrl(IconName.BOOKMARK),
				Id: BimModelViewerToolbarItemId.SET_DEFAULT_VIEW,
				IsActive: null,
				IsDisabled: isViewerNotReady,
				Text: this._SET_DEFAULT_VIEW_TEXT
			},
			{
				IconUrl: IconsUtils.GetUrl(IconName.TOUCH_APP),
				Id: BimModelViewerToolbarItemId.HIGHLIGHT,
				IsActive: this._Configuration.Style.HighlightEnabled,
				IsDisabled: false,
				Text: this._HIGHLIGHT_TEXT
			},
			{
				IconUrl: IconsUtils.GetUrl(IconName.GRID_ON),
				Id: BimModelViewerToolbarItemId.GRID,
				IsActive: this._Configuration.Style.GridVisible,
				IsDisabled: false,
				Text: this._GRID_TEXT
			}
		];
	}

	/** Corta la descarga en curso y estrena otro canceller: la descarga cortada ya no lo encuentra aquí y no toca el estado. */
	private renewCanceller(): void {
		this._Canceller.Destroy();
		this._Canceller = new HttpRequestCanceller();
	}

	/** Pide al visor los elementos del modelo y los guarda si siguen siendo los del modelo puesto. Si falla, avisa al usuario. */
	private async requestModelElements(viewer: IBimViewerAccess): Promise<BimViewerElement[]> {
		// Al cambiar de modelo la lista se sustituye por otra: si ya no es esta, los elementos recibidos no valen
		const target: BimViewerElement[] = this._ModelElements;
		let result: BimViewerElement[] = [];

		try {
			const elements: BimViewerElement[] = await viewer.GetElements();

			if (target === this._ModelElements) {
				this._ModelElements = elements;
				// Una lista vacía (el visor aún sin modelo) no cuenta como cargada: se volverá a pedir
				this._AreModelElementsLoaded = elements.length > 0;
				result = elements;
			} else {
				// Los elementos son de otro modelo: se descartan
			}
		} catch (error) {
			this._Notification.Send(this._ELEMENTS_LOAD_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`BimModelWorkspaceComponent.requestModelElements() => ${ErrorUtils.GetMessage(error)}`);
		}

		return result;
	}

	/** Olvida los elementos del modelo: eran de lo que se mostraba antes y se vuelven a pedir cuando hagan falta. */
	private resetModelElements(): void {
		this._ModelElements = [];
		this._AreModelElementsLoaded = false;
		this._ElementsRequest = null;
	}

	/**
	 * Vuelve con la cámara a la vista inicial. Si falla, avisa al usuario.
	 * @param viewer Acceso al visor 3D.
	 */
	private async resetView(viewer: IBimViewerAccess): Promise<void> {
		try {
			await viewer.ResetView();
		} catch (error) {
			this._Notification.Send(this._RESET_VIEW_ERROR_TEXT, NotificationLevel.DANGER);
			console.warn(`BimModelWorkspaceComponent.resetView() => ${ErrorUtils.GetMessage(error)}`);
		}
	}

	/**
	 * Mueve la pieza que se ha soltado en el visor tras arrastrarla.
	 * @param localId Identificador local de la pieza movida.
	 * @param hit Punto del modelo y elemento donde se ha soltado.
	 */
	private movePieceFromViewer(localId: string, hit: BimViewerHit): void {
		if (this.CanEdit && this._Session.Move(localId, hit.Point, hit.LocalId)) {
			this.markChanged();
		} else {
			// Las piezas ya no se pueden cambiar, o ya no existe la movida
		}
	}

	/**
	 * Selecciona la pieza que se ha pulsado en el visor. Mientras se añaden puntos, los clics sobre las piezas no la cambian.
	 * @param localId Identificador local de la pieza pulsada.
	 */
	private selectPieceFromViewer(localId: string): void {
		if (this.IsPicking) {
			// Los clics son para añadir puntos a la pieza seleccionada
		} else {
			this._Session.Select(localId);
			this.refreshPieces();
		}
	}

	/**
	 * Muestra la información emergente de la pieza bajo el puntero, o la oculta si ya no hay ninguna o no tiene información.
	 * @param localId Identificador local de la pieza bajo el puntero. Es `null` si el puntero ya no está sobre ninguna.
	 * @param x Posición horizontal del puntero, relativa al visor.
	 * @param y Posición vertical del puntero, relativa al visor.
	 */
	private showPieceTooltip(localId: string | null, x: number, y: number): void {
		const piece: VisualizationPiece | undefined = CheckUtils.IsNull(localId) ? undefined : this._Session.Find(localId);
		const tooltip: VisualizationPieceTooltip | null = CheckUtils.IsUndefined(piece) ? null : piece.GetTooltip();

		if (CheckUtils.IsNull(tooltip)) {
			this._TooltipAccess?.Hide();
		} else {
			this._TooltipAccess?.Show(tooltip, x, y);
		}
	}

	/**
	 * Muestra un fichero IFC que no es de ningún modelo guardado, cortando lo que estuviera descargándose.
	 * @param content Contenido del fichero IFC.
	 * @param configuration Aspecto y vistas con los que se muestra.
	 */
	private async setContent(content: Blob, configuration: BimModelViewerConfiguration): Promise<void> {
		if (!this._IsDestroyed) {
			this._OpenedModel = null;
			this.resetModelElements();
			this.acceptConfiguration(configuration);
			this.LoadingModel = this._NO_MODEL;
			this.renewCanceller();
			await this.showContent(content);
		} else {
			// El espacio de trabajo ya se ha cerrado: no hay dónde mostrar el fichero
		}
	}

	/**
	 * Deja calculado lo que el panel de descarga muestra.
	 * @param state Estado de la descarga.
	 * @param progress Porcentaje descargado, de 0 a 100. Con `null`, aún no se conoce el avance.
	 */
	private setDownload(state: BimModelDownloadState, progress: number | null): void {
		this.DownloadState = state;
		this.DownloadedBytes = CheckUtils.IsNull(progress)
			? 0
			: Math.round(
					(this.LoadingModel.FileSize * Math.min(BIM_MODEL_VIEWER_MAX_PROGRESS, Math.max(0, progress))) /
						BIM_MODEL_VIEWER_MAX_PROGRESS
				);
	}

	/**
	 * Descarga un modelo guardado y lo muestra, cortando lo que estuviera descargándose. Si ya es el que está puesto, no hace nada:
	 * ni se vuelve a descargar ni se pierde la cámara.
	 * @param model Modelo que se abre.
	 * @param configuration Aspecto y vistas con los que se muestra.
	 */
	private async setModel(model: BimModel, configuration: BimModelViewerConfiguration): Promise<void> {
		// Un modelo cuya descarga se paró o falló no se da por puesto: se vuelve a pedir
		const isDownloadStopped: boolean = this.ShowDownloadPanel && this.DownloadState !== BimModelDownloadState.LOADING;
		// Con el mismo identificador pero otro fichero (se ha sustituido el IFC), es otro modelo
		const isSameModel: boolean =
			!CheckUtils.IsNull(this._OpenedModel) &&
			this._OpenedModel.Id === model.Id &&
			this._OpenedModel.FileName === model.FileName &&
			this._OpenedModel.FileSize === model.FileSize;

		if (this._IsDestroyed) {
			// El espacio de trabajo ya se ha cerrado: no se descarga nada
		} else if (isSameModel && !isDownloadStopped) {
			// Es el mismo modelo, que sigue puesto
		} else {
			this._OpenedModel = model;
			this.resetModelElements();
			this.acceptConfiguration(configuration);
			this.LoadingModel = model;
			await this.loadModel();
		}
	}

	/**
	 * Pone la lista de piezas con la que se trabaja: se parte de cero, y el panel se queda como lo dejó el usuario.
	 * @param pieces Piezas. Con `null` (aún no cargadas) no hay nada que mostrar ni cambiar.
	 */
	private async setPieces(pieces: VisualizationPiece[] | null): Promise<void> {
		if (!this._IsDestroyed) {
			this._Session.SetPieces(pieces);
			this._TooltipAccess?.Hide();
			this.setPlacing(null);
			this.setPointPicking(null);
			this.refreshPieces();
		} else {
			// El espacio de trabajo ya se ha cerrado: no hay nada que mostrar
		}
	}

	/**
	 * Entra o sale del modo colocación: con el siguiente clic en el modelo se crea una pieza del tipo indicado.
	 * @param type Tipo de la pieza a colocar. Con `null`, no se coloca ninguna.
	 */
	private setPlacing(type: VisualizationPieceType | null): void {
		this._PlacingType = type;
		this.IsPlacing = !CheckUtils.IsNull(type);
	}

	/**
	 * Entra o sale del modo de añadir puntos: cada clic en el modelo se entrega a quien lo pidió.
	 * @param onPicked Quien recibe lo alcanzado en cada clic. Con `null`, se sale del modo.
	 */
	private setPointPicking(onPicked: ((hit: BimViewerHit) => void) | null): void {
		this._PointPicker = this.CanEdit ? onPicked : null;
		this.IsPicking = !CheckUtils.IsNull(this._PointPicker);
	}

	/**
	 * Pliega o despliega el panel plegable. Al plegarlo, se cierra el selector de tipos, que cuelga de él.
	 * @param isOpen `true` para desplegarlo.
	 */
	private setSidePanelOpen(isOpen: boolean): void {
		this.IsSidePanelOpen = isOpen;
		this.IsSidePanelClosed = !isOpen;

		if (!isOpen) {
			this.IsPickerOpen = false;
		} else {
			// El selector de tipos solo se abre desde el propio panel
		}

		this.refreshToolbar();
	}

	/**
	 * Muestra un contenido en el visor 3D y deja calculado qué se pinta. Termina al acabar la carga en el visor; si falla, el
	 * visor lo muestra con su aviso de error y aquí queda el fallo en consola.
	 * @param content Contenido del fichero IFC. Con `null`, el visor queda vacío.
	 */
	private async showContent(content: Blob | null): Promise<void> {
		this._ViewerContent = content;
		this.refreshState();

		if (CheckUtils.IsNull(this._ViewerAccess)) {
			// El visor se destruyó o aún no está listo: no hay a quién pedírselo
		} else {
			try {
				await this._ViewerAccess.SetContent(content, this._InitialView);
			} catch (error) {
				console.warn(`BimModelWorkspaceComponent.showContent() => ${ErrorUtils.GetMessage(error)}`);
			}
		}
	}

	//#endregion PRIVATE METHODS
}

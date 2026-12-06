import {
	AfterViewInit,
	Component,
	ElementRef,
	EventEmitter,
	Input,
	NgZone,
	OnChanges,
	OnDestroy,
	Output,
	SimpleChanges,
	ViewChild
} from '@angular/core';

import { BimViewerLoadState, IBimViewerAccess } from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerElement } from 'src/app/shared/components/bimViewer/models/bimViewerElement.models';
import { BimViewerEngineAssets } from 'src/app/shared/components/bimViewer/models/bimViewerEngineAssets.models';
import { BimViewerHighlight } from 'src/app/shared/components/bimViewer/models/bimViewerHighlight.models';
import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerSceneStyle } from 'src/app/shared/components/bimViewer/models/bimViewerSceneStyle.models';
import { BimViewerView } from 'src/app/shared/components/bimViewer/models/bimViewerView.models';
import { BimViewerEngine } from 'src/app/shared/components/bimViewer/utils/bimViewerEngine.utils';
import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/** El visor 3D está listo: trae el acceso con el que se le puede operar. */
export class BimViewerCompiledEvent {
	//#region PUBLIC PROPERTIES

	/** Acceso para operar el visor. */
	public readonly Access: IBimViewerAccess;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param access Acceso para operar el visor.
	 */
	constructor(access: IBimViewerAccess) {
		this.Access = access;
	}

	//#endregion CONSTRUCTOR
}

/** El puntero ha entrado en un marcador o ha salido de él: trae el marcador y la posición del puntero relativa al visor. */
export class BimViewerMarkerHoveredEvent {
	//#region PUBLIC PROPERTIES

	/** Identificador del marcador bajo el puntero. Es `null` si el puntero ya no está sobre ninguno. */
	public readonly MarkerId: string | null;

	/** Posición horizontal del puntero, en píxeles, desde el borde izquierdo del visor. */
	public readonly X: number;

	/** Posición vertical del puntero, en píxeles, desde el borde superior del visor. */
	public readonly Y: number;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param markerId Identificador del marcador bajo el puntero, o `null` si no hay ninguno.
	 * @param x Posición horizontal del puntero relativa al visor.
	 * @param y Posición vertical del puntero relativa al visor.
	 */
	constructor(markerId: string | null, x: number, y: number) {
		this.MarkerId = markerId;
		this.X = x;
		this.Y = y;
	}

	//#endregion CONSTRUCTOR
}

/** Se ha soltado un marcador tras arrastrarlo: trae su identificador y lo alcanzado en el modelo bajo el puntero. */
export class BimViewerMarkerMovedEvent {
	//#region PUBLIC PROPERTIES

	/** Punto del modelo y elemento donde se ha soltado el marcador. */
	public readonly Hit: BimViewerHit;

	/** Identificador del marcador movido. */
	public readonly MarkerId: string;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param markerId Identificador del marcador movido.
	 * @param hit Punto del modelo y elemento donde se ha soltado.
	 */
	constructor(markerId: string, hit: BimViewerHit) {
		this.Hit = hit;
		this.MarkerId = markerId;
	}

	//#endregion CONSTRUCTOR
}

/** Se ha hecho clic en el visor: trae lo alcanzado en el modelo, o `null` si el clic no cae sobre el modelo. */
export class BimViewerPointClickedEvent {
	//#region PUBLIC PROPERTIES

	/** Punto del modelo y elemento alcanzados. Es `null` si el clic cae fuera del modelo. */
	public readonly Hit: BimViewerHit | null;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param hit Punto del modelo y elemento alcanzados, o `null` si el clic cae fuera del modelo.
	 */
	constructor(hit: BimViewerHit | null) {
		this.Hit = hit;
	}

	//#endregion CONSTRUCTOR
}

/**
 * Visor 3D de un modelo IFC: lo orbita y acerca, pinta marcadores y resaltados, y avisa de lo que se pulsa en él. No sabe nada
 * de la aplicación que lo usa: todo lo que muestra le llega por sus entradas y todo lo que pasa lo cuenta por sus salidas.
 */
@Component({
	selector: 'app-bim-viewer',
	templateUrl: './bimViewer.component.html',
	styleUrl: './bimViewer.component.scss'
})
export class BimViewerComponent implements AfterViewInit, OnChanges, OnDestroy {
	//#region DECORATORS

	/** Elemento donde el motor dibuja el modelo. */
	@ViewChild('container', { static: true }) private _Container!: ElementRef<HTMLDivElement>;

	/** Nombre accesible del visor. */
	@Input() public AccessibleLabel: string = STRING_UNDEFINED;

	/** Se emite cuando el motor 3D está listo, con el acceso para operar el visor. */
	@Output() public compiled: EventEmitter<BimViewerCompiledEvent> = new EventEmitter<BimViewerCompiledEvent>();

	/**
	 * Vista a la que vuelve la cámara al restaurar la vista. Con `null`, la del encuadre automático del modelo. Si cambia con el
	 * modelo ya cargado, se guarda sin mover la cámara.
	 */
	@Input() public DefaultView: BimViewerView | null = null;

	/** Mensaje que se muestra sobre el visor cuando no hay ningún modelo. */
	@Input() public EmptyText: string = STRING_UNDEFINED;

	/** Dónde se sirven los recursos del motor. Solo se tiene en cuenta al arrancar el visor. */
	@Input() public EngineAssets: BimViewerEngineAssets = new BimViewerEngineAssets();

	/** Mensaje que se muestra sobre el visor cuando el modelo no se ha podido cargar. */
	@Input() public ErrorText: string = STRING_UNDEFINED;

	/** Elementos resaltados. Mientras el marcador seleccionado resalte su anclaje, solo se ve ese resaltado. */
	@Input() public Highlights: BimViewerHighlight[] = [];

	/** Se emite con el nuevo estado de la carga del modelo cada vez que cambia. */
	@Output() public loadStateChanged: EventEmitter<BimViewerLoadState> = new EventEmitter<BimViewerLoadState>();

	/** Se emite con el identificador de un marcador al pulsar sobre él. El visor no lo selecciona: lo decide quien lo usa. */
	@Output() public markerClicked: EventEmitter<string> = new EventEmitter<string>();

	/** Se emite cuando el puntero entra en un marcador o sale de él. */
	@Output() public markerHovered: EventEmitter<BimViewerMarkerHoveredEvent> = new EventEmitter<BimViewerMarkerHoveredEvent>();

	/** Se emite al soltar un marcador tras arrastrarlo. */
	@Output() public markerMoved: EventEmitter<BimViewerMarkerMovedEvent> = new EventEmitter<BimViewerMarkerMovedEvent>();

	/** Marcadores que se pintan sobre el modelo. */
	@Input() public Markers: BimViewerMarker[] = [];

	/** `true` si los marcadores se pueden arrastrar. */
	@Input() public MarkersDraggable: boolean = false;

	/** Se emite al hacer clic en el visor, con lo alcanzado en el modelo o sin nada si el clic cae fuera de él. */
	@Output() public pointClicked: EventEmitter<BimViewerPointClickedEvent> = new EventEmitter<BimViewerPointClickedEvent>();

	/** Mensaje que se muestra sobre el visor mientras se carga el modelo. */
	@Input() public ProcessingText: string = STRING_UNDEFINED;

	/** Aspecto de la escena. */
	@Input() public SceneStyle: BimViewerSceneStyle = new BimViewerSceneStyle();

	/** Identificador del marcador seleccionado, que se pinta destacado. Con `null` no hay ninguno. */
	@Input() public SelectedMarkerId: string | null = null;

	/** Se emite con la vista de la cámara un momento después de que deje de moverse. */
	@Output() public viewChanged: EventEmitter<BimViewerView> = new EventEmitter<BimViewerView>();

	//#endregion DECORATORS

	//#region PRIVATE CONSTANTS

	/** Milisegundos sin que se mueva la cámara tras los que se avisa de su vista. */
	private readonly _VIEW_DEBOUNCE_MS: number = 500;

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** `true` si no hay ningún modelo: se muestra `EmptyText`. */
	public ShowEmpty: boolean = true;

	/** `true` si el modelo no se ha podido cargar: se muestra `ErrorText`. */
	public ShowError: boolean = false;

	/** `true` mientras se carga el modelo: se muestra `ProcessingText`. */
	public ShowProcessing: boolean = false;

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Acciones con las que se opera el visor desde fuera. */
	private readonly _Access: IBimViewerAccess = {
		FocusPoint: (point: BimViewerPoint): Promise<void> => this._Engine.FocusPoint(point),
		GetCurrentView: (): BimViewerView | null => this._Engine.GetCurrentView(),
		GetElementCenter: (localId: number): Promise<BimViewerPoint | null> => this._Engine.GetElementCenter(localId),
		GetElements: (): Promise<BimViewerElement[]> => this._Engine.GetElements(),
		ResetView: (): Promise<void> => this._Engine.ResetView(),
		SetContent: (content: Blob | null, initialView: BimViewerView | null): Promise<void> => this.setContent(content, initialView)
	};

	/** Motor 3D. */
	private readonly _Engine: BimViewerEngine = new BimViewerEngine();

	/** `true` una vez destruido el visor: el motor ya está liberado y no se puede operar. */
	private _IsDestroyed: boolean = false;

	/** `true` cuando el motor ya está listo para cargar modelos. */
	private _IsReady: boolean = false;

	/** Contenido de la última carga pedida con `SetContent`. Una carga de otro contenido está superada y no toca el estado. */
	private _LoadingContent: Blob | null = null;

	/** Estado actual de la carga del modelo. */
	private _LoadState: BimViewerLoadState = BimViewerLoadState.EMPTY;

	/** Zona de Angular, para dejar fuera el motor y volver a entrar al avisar. */
	private readonly _NgZone: NgZone;

	/** Temporizador del aviso de la vista de la cámara. Es `null` si no hay ninguno pendiente. */
	private _ViewTimer: number | null = null;

	//#endregion PRIVATE PROPERTIES

	//#region EMITTERS

	private emitCompiled(): void {
		this.compiled.emit(new BimViewerCompiledEvent(this._Access));
	}

	private emitLoadStateChanged(state: BimViewerLoadState): void {
		this.loadStateChanged.emit(state);
	}

	private emitMarkerClicked(markerId: string): void {
		this.markerClicked.emit(markerId);
	}

	private emitMarkerHovered(markerId: string | null, x: number, y: number): void {
		this.markerHovered.emit(new BimViewerMarkerHoveredEvent(markerId, x, y));
	}

	private emitMarkerMoved(markerId: string, hit: BimViewerHit): void {
		this.markerMoved.emit(new BimViewerMarkerMovedEvent(markerId, hit));
	}

	private emitPointClicked(hit: BimViewerHit | null): void {
		this.pointClicked.emit(new BimViewerPointClickedEvent(hit));
	}

	private emitViewChanged(view: BimViewerView): void {
		this.viewChanged.emit(view);
	}

	//#endregion EMITTERS

	//#region CONSTRUCTOR

	constructor(ngZone: NgZone) {
		this._NgZone = ngZone;
	}

	//#endregion CONSTRUCTOR

	//#region ANGULAR LIFECYCLE

	public ngAfterViewInit(): void {
		this.initViewer();
	}

	public ngOnChanges(changes: SimpleChanges): void {
		if (this._IsReady) {
			if (!CheckUtils.IsUndefined(changes['DefaultView'])) {
				this._Engine.SetDefaultView(this.DefaultView);
			} else {
				// La vista por defecto no ha cambiado
			}

			// Los marcadores y el seleccionado suelen cambiar a la vez: se aplican juntos, una sola vez
			if (!CheckUtils.IsUndefined(changes['Markers']) || !CheckUtils.IsUndefined(changes['SelectedMarkerId'])) {
				this._Engine.SetMarkers(this.Markers, this.SelectedMarkerId);
			} else {
				// Ni los marcadores ni el seleccionado han cambiado
			}

			if (!CheckUtils.IsUndefined(changes['MarkersDraggable'])) {
				this._Engine.SetMarkersDraggable(this.MarkersDraggable);
			} else {
				// No ha cambiado si se pueden arrastrar
			}

			if (!CheckUtils.IsUndefined(changes['Highlights'])) {
				this._Engine.SetHighlights(this.Highlights);
			} else {
				// El resaltado no ha cambiado
			}

			if (!CheckUtils.IsUndefined(changes['SceneStyle'])) {
				this._Engine.SetSceneStyle(this.SceneStyle);
			} else {
				// El aspecto no ha cambiado
			}
		} else {
			// El motor aún no está listo: todo se aplicará al terminar de inicializarlo
		}
	}

	public ngOnDestroy(): void {
		this._IsDestroyed = true;
		this.cancelViewTimer();
		this._Engine.OnMarkerClicked = null;
		this._Engine.OnMarkerHovered = null;
		this._Engine.OnMarkerMoved = null;
		this._Engine.OnPointClicked = null;
		this._Engine.OnViewChanged = null;
		this._Engine.Dispose();
		this.compiled.complete();
		this.loadStateChanged.complete();
		this.markerClicked.complete();
		this.markerHovered.complete();
		this.markerMoved.complete();
		this.pointClicked.complete();
		this.viewChanged.complete();
	}

	//#endregion ANGULAR LIFECYCLE

	//#region PRIVATE METHODS

	/** Cancela el aviso de la vista de la cámara que esté pendiente. */
	private cancelViewTimer(): void {
		if (CheckUtils.IsNull(this._ViewTimer)) {
			// No hay ningún aviso pendiente
		} else {
			window.clearTimeout(this._ViewTimer);
			this._ViewTimer = null;
		}
	}

	/** Inicializa el motor 3D y carga el modelo, si ya lo hay. */
	private async initViewer(): Promise<void> {
		try {
			// El motor genera eventos continuos (render, cámara): se deja fuera de la zona para no provocar una detección de cambios por fotograma
			await this._NgZone.runOutsideAngular(
				(): Promise<void> => this._Engine.Init(this._Container.nativeElement, this.SceneStyle, this.EngineAssets)
			);

			if (this._IsDestroyed) {
				// El visor se destruyó mientras arrancaba el motor: no hay nada que enganchar ni cargar
			} else {
				await this.startViewer();
			}
		} catch (error) {
			if (this._IsDestroyed) {
				// El visor se destruyó durante el arranque: el fallo es consecuencia de haberlo liberado y no se avisa
			} else {
				this.setLoadState(BimViewerLoadState.ERROR);
				console.warn(`BimViewerComponent.initViewer() => ${BimViewerComponent.getErrorMessage(error)}`);
			}
		}
	}

	/**
	 * Avisa de la vista de la cámara cuando lleva un rato sin moverse: cada movimiento reinicia la espera.
	 * @param view Vista actual de la cámara.
	 */
	private scheduleViewChanged(view: BimViewerView): void {
		this.cancelViewTimer();
		// El temporizador se crea fuera de la zona (el motor ya está fuera) y solo se vuelve a entrar al avisar
		this._ViewTimer = window.setTimeout((): void => {
			this._ViewTimer = null;
			this._NgZone.run((): void => this.emitViewChanged(view));
		}, this._VIEW_DEBOUNCE_MS);
	}

	/**
	 * Carga en el motor el modelo recibido, o lo vacía si no hay. Termina al acabar la carga; si otra posterior la supera, termina
	 * sin tocar el estado, y si falla, deja el estado en error y lanza el fallo.
	 * @param content Contenido del fichero IFC. Con `null`, el visor queda vacío.
	 * @param initialView Vista en la que se coloca la cámara al terminar de cargar. Con `null` se queda en la vista por defecto.
	 */
	private async setContent(content: Blob | null, initialView: BimViewerView | null): Promise<void> {
		// Cada carga es la de su contenido: si el contenido ya es otro, la carga está superada
		this._LoadingContent = content;

		// La vista pendiente de avisar era del modelo anterior: no debe llegar como si fuera de este
		this.cancelViewTimer();

		if (CheckUtils.IsNull(content)) {
			this.setLoadState(BimViewerLoadState.EMPTY);
			await this._Engine.Clear();
		} else {
			this.setLoadState(BimViewerLoadState.PROCESSING);

			try {
				await this._Engine.LoadContent(content, initialView);

				// Si ya se pidió otra carga, el estado es el de esa; y si el visor se destruyó no hay a quién avisar
				if (content === this._LoadingContent && !this._IsDestroyed) {
					this.setLoadState(BimViewerLoadState.READY);
				} else {
					// Sigue en curso la carga posterior o el visor ya no existe
				}
			} catch (error) {
				// El fallo de una carga ya superada por otra, o de una liberada con el visor, no cambia el estado ni se avisa
				if (content === this._LoadingContent && !this._IsDestroyed) {
					this.setLoadState(BimViewerLoadState.ERROR);

					// Quien pidió la carga decide cómo avisar del fallo
					throw new Error(`BimViewerComponent.setContent() => ${BimViewerComponent.getErrorMessage(error)}`);
				} else {
					// Sigue en curso la carga posterior o el visor ya no existe
				}
			}
		}
	}

	/**
	 * Cambia el estado de la carga y, si es distinto del que había, avisa.
	 * @param state Nuevo estado.
	 */
	private setLoadState(state: BimViewerLoadState): void {
		if (state === this._LoadState) {
			// El estado no ha cambiado
		} else {
			this._LoadState = state;
			this.ShowEmpty = state === BimViewerLoadState.EMPTY;
			this.ShowError = state === BimViewerLoadState.ERROR;
			this.ShowProcessing = state === BimViewerLoadState.PROCESSING;
			this.emitLoadStateChanged(state);
		}
	}

	/** Engancha los avisos del motor, le pasa todo lo recibido hasta ahora, avisa de que el visor está listo y carga el modelo. */
	private async startViewer(): Promise<void> {
		// El motor avisa desde fuera de la zona: se vuelve a entrar para que la pantalla se refresque
		this._Engine.OnMarkerClicked = (markerId: string): void => {
			this._NgZone.run((): void => this.emitMarkerClicked(markerId));
		};
		this._Engine.OnMarkerHovered = (markerId: string | null, x: number, y: number): void => {
			this._NgZone.run((): void => this.emitMarkerHovered(markerId, x, y));
		};
		this._Engine.OnMarkerMoved = (markerId: string, hit: BimViewerHit): void => {
			this._NgZone.run((): void => this.emitMarkerMoved(markerId, hit));
		};
		this._Engine.OnPointClicked = (hit: BimViewerHit | null): void => {
			this._NgZone.run((): void => this.emitPointClicked(hit));
		};
		this._Engine.OnViewChanged = (view: BimViewerView): void => {
			this.scheduleViewChanged(view);
		};
		this._IsReady = true;
		this._Engine.SetDefaultView(this.DefaultView);
		this._Engine.SetHighlights(this.Highlights);
		this._Engine.SetMarkersDraggable(this.MarkersDraggable);
		this._Engine.SetMarkers(this.Markers, this.SelectedMarkerId);
		this._Engine.SetSceneStyle(this.SceneStyle);
		this.emitCompiled();
	}

	//#endregion PRIVATE METHODS

	//#region PRIVATE STATIC METHODS

	/**
	 * Saca el texto de un error capturado.
	 * @param error Lo que llega al `catch`.
	 */
	private static getErrorMessage(error: unknown): string {
		return error instanceof Error ? error.message : String(error);
	}

	//#endregion PRIVATE STATIC METHODS
}

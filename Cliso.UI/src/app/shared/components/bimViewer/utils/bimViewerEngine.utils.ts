import * as OBC from '@thatopen/components';
import { FragmentsModel, ItemAttribute, ItemData, RaycastResult, RenderedFaces } from '@thatopen/fragments';
import * as THREE from 'three';

import { BIM_VIEWER_CLICK_MAX_MOVEMENT_PX, BimViewerWorld } from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerElement } from 'src/app/shared/components/bimViewer/models/bimViewerElement.models';
import { BimViewerEngineAssets } from 'src/app/shared/components/bimViewer/models/bimViewerEngineAssets.models';
import { BimViewerHighlight } from 'src/app/shared/components/bimViewer/models/bimViewerHighlight.models';
import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerSceneStyle } from 'src/app/shared/components/bimViewer/models/bimViewerSceneStyle.models';
import { BimViewerView } from 'src/app/shared/components/bimViewer/models/bimViewerView.models';
import { BimViewerMarkerLayer } from 'src/app/shared/components/bimViewer/utils/bimViewerMarkerLayer.utils';
import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/**
 * Motor 3D que representa un modelo IFC: crea la escena y la cámara, carga el modelo, resalta elementos y avisa de los clics
 * sobre él. Los marcadores los pinta su capa de marcadores.
 */
export class BimViewerEngine {
	//#region PUBLIC PROPERTIES

	/** Se llama con el identificador de un marcador cuando se pulsa sobre él. */
	public OnMarkerClicked: ((markerId: string) => void) | null = null;

	/** Se llama con el marcador bajo el puntero (`null` si ya no hay ninguno) y la posición del puntero relativa al visor. */
	public OnMarkerHovered: ((markerId: string | null, x: number, y: number) => void) | null = null;

	/** Se llama con el identificador de un marcador y lo alcanzado en el modelo donde se suelta tras arrastrarlo. */
	public OnMarkerMoved: ((markerId: string, hit: BimViewerHit) => void) | null = null;

	/** Se llama al hacer clic en el visor con lo alcanzado en el modelo, o con `null` si el clic no cae sobre el modelo. */
	public OnPointClicked: ((hit: BimViewerHit | null) => void) | null = null;

	/** Se llama con la vista de la cámara cada vez que se mueve, con el modelo ya cargado. Se llama muy seguido: quien escuche debe aligerarlo. */
	public OnViewChanged: ((view: BimViewerView) => void) | null = null;

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Firma del resaltado pintado: si la del que toca pintar es la misma, no se repinta. */
	private _AppliedHighlightSignature: string = STRING_UNDEFINED;

	/** Lienzo WebGL del visor. Es `null` hasta que se crea el renderer. */
	private _Canvas: HTMLCanvasElement | null = null;

	/** Contenedor de componentes de ThatOpen del que cuelga todo el motor 3D. */
	private _Components: OBC.Components = new OBC.Components();

	/** Elemento donde se dibuja el visor. Es `null` hasta llamar a `Init`. */
	private _Container: HTMLDivElement | null = null;

	/** Identificador del modelo cargado y visible. Es `null` si no hay ninguno. */
	private _CurrentModelId: string | null = null;

	/** Vista a la que vuelve la cámara. Es `null` mientras no hay modelo encuadrado. */
	private _DefaultView: BimViewerView | null = null;

	/** `true` cuando el visor ya se ha liberado y no puede volver a usarse. */
	private _Destroyed: boolean = false;

	/** Se cancela al liberar el visor para desbloquear las esperas de eventos que ya no llegarán. */
	private readonly _DisposeController: AbortController = new AbortController();

	/** Vista del encuadre automático del modelo cargado. Es `null` mientras no hay modelo encuadrado. */
	private _FramedView: BimViewerView | null = null;

	/** Rejilla de la escena. Es `null` hasta que se crea el mundo. */
	private _Grid: OBC.SimpleGrid | null = null;

	/** Cola que serializa las actualizaciones del resaltado: cada una espera a que termine la anterior. */
	private _HighlightQueue: Promise<void> = Promise.resolve();

	/** Elementos que se resaltan, salvo que el marcador seleccionado resalte su anclaje. */
	private _Highlights: BimViewerHighlight[] = [];

	/** `true` cuando los componentes de ThatOpen ya se han liberado, para no liberarlos dos veces. */
	private _IsComponentsDisposed: boolean = false;

	/** Cola que serializa las cargas: cada una espera a que termine la anterior. */
	private _LoadQueue: Promise<void> = Promise.resolve();

	/** Contenido de la última carga pedida, o `null` si se vació el visor. Una carga de otro contenido ya no es la vigente y descarta su resultado. */
	private _LoadingContent: Blob | null = null;

	/** Capa que pinta los marcadores y atiende al puntero sobre ellos. */
	private readonly _MarkerLayer: BimViewerMarkerLayer = new BimViewerMarkerLayer();

	/** Marcadores pintados, para saber qué anclaje resaltar del seleccionado. */
	private _Markers: BimViewerMarker[] = [];

	/** Escuchador del cambio de la cámara. Es `null` hasta que se crea el mundo. */
	private _OnCameraUpdate: (() => void) | null = null;

	/** Cancela el seguimiento de la pulsación en curso. */
	private readonly _OnContainerPointerCancel: () => void = (): void => {
		this._PointerDownPosition = null;
	};

	/** Guarda dónde se pulsó, solo si la pulsación cae sobre el lienzo. */
	private readonly _OnContainerPointerDown: (event: PointerEvent) => void = (event: PointerEvent): void => {
		if (event.target === this._Canvas) {
			this._PointerDownPosition = { x: event.clientX, y: event.clientY };
		} else {
			this._PointerDownPosition = null;
		}
	};

	/** Si el puntero casi no se ha movido desde que se pulsó, es un clic y se busca el punto del modelo bajo él. */
	private readonly _OnContainerPointerUp: (event: PointerEvent) => void = (event: PointerEvent): void => {
		const downPosition: { x: number; y: number } | null = this._PointerDownPosition;

		this._PointerDownPosition = null;

		if (!CheckUtils.IsNull(downPosition) && event.target === this._Canvas && event.button === 0) {
			const movement: number = Math.hypot(event.clientX - downPosition.x, event.clientY - downPosition.y);

			if (movement <= BIM_VIEWER_CLICK_MAX_MOVEMENT_PX) {
				this.notifyPointClicked(event.clientX, event.clientY).catch((error: Error): void => {
					console.warn(`BimViewerEngine.notifyPointClicked() => no se ha podido resolver el clic: ${error.message}`);
				});
			} else {
				// Es un arrastre de cámara, no un clic
			}
		} else {
			// No es un clic con el botón principal sobre el lienzo
		}
	};

	/** Escuchador de la llegada de un modelo al gestor de fragmentos. Es `null` hasta que se crea el mundo. */
	private _OnModelSet: ((data: { key: string; value: FragmentsModel }) => void) | null = null;

	/** Posición en la que se pulsó el puntero. Es `null` si no hay una pulsación en curso. */
	private _PointerDownPosition: { x: number; y: number } | null = null;

	/** Resultado de `Init`. Es `null` hasta que se llama a `Init`. */
	private _Ready: Promise<void> | null = null;

	/** Vista por defecto pedida desde fuera. Con `null`, la vista por defecto es la del encuadre automático. */
	private _RequestedDefaultView: BimViewerView | null = null;

	/** Aspecto de la escena. Es `null` hasta que se recibe con `Init`. */
	private _SceneStyle: BimViewerSceneStyle | null = null;

	/** Identificador del marcador seleccionado. Es `null` si no hay ninguno. */
	private _SelectedMarkerId: string | null = null;

	/** Mundo 3D (escena, cámara y renderer). Es `null` hasta que se crea. */
	private _World: BimViewerWorld | null = null;

	//#endregion PRIVATE PROPERTIES

	//#region PUBLIC METHODS

	/** Quita el modelo cargado, si lo hay, y descarta las cargas que estén en curso. */
	public async Clear(): Promise<void> {
		if (this._Destroyed) {
			// El visor ya no existe: no hay nada que quitar
		} else {
			// Cualquier carga pedida antes queda obsoleta y descarta su resultado
			this._LoadingContent = null;
			this._LoadQueue = this._LoadQueue.then((): Promise<void> => this.disposeCurrentModel()).catch((): void => undefined);

			await this._LoadQueue;
		}
	}

	/** Libera el motor 3D. El visor no puede volver a usarse después. */
	public Dispose(): void {
		this._Destroyed = true;
		this._MarkerLayer.OnMarkerClicked = null;
		this._MarkerLayer.OnMarkerHovered = null;
		this._MarkerLayer.OnMarkerMoved = null;
		this._MarkerLayer.Dispose();
		this._DisposeController.abort();
		this._Container?.removeEventListener('pointercancel', this._OnContainerPointerCancel);
		this._Container?.removeEventListener('pointerdown', this._OnContainerPointerDown);
		this._Container?.removeEventListener('pointerup', this._OnContainerPointerUp);
		this.removeEngineListeners();
		this.disposeComponents();
	}

	/**
	 * Lleva la vista a un punto del modelo: la cámara se centra en él con una transición, sin cambiar desde dónde mira ni a qué
	 * distancia.
	 * @param point Punto en coordenadas del mundo.
	 */
	public async FocusPoint(point: BimViewerPoint): Promise<void> {
		if (this._Destroyed || CheckUtils.IsNull(this._World)) {
			// El visor ya no existe o aún no hay escena a la que mover la cámara
		} else {
			await this._World.camera.controls.moveTo(point.X, point.Y, point.Z, true);
		}
	}

	/**
	 * Lee la vista actual de la cámara.
	 * @returns La vista actual, o `null` si no hay modelo cargado.
	 */
	public GetCurrentView(): BimViewerView | null {
		let result: BimViewerView | null = null;

		if (!CheckUtils.IsNull(this._World) && !CheckUtils.IsNull(this._CurrentModelId)) {
			const position: THREE.Vector3 = new THREE.Vector3();
			const target: THREE.Vector3 = new THREE.Vector3();

			this._World.camera.controls.getPosition(position);
			this._World.camera.controls.getTarget(target);
			result = new BimViewerView(
				new BimViewerPoint(position.x, position.y, position.z),
				new BimViewerPoint(target.x, target.y, target.z)
			);
		} else {
			// No hay modelo cargado: no hay vista que leer
		}

		return result;
	}

	/**
	 * Calcula el centro de un elemento del modelo. Si hay una carga en curso, espera a que termine.
	 * @param localId Identificador local del elemento dentro del modelo.
	 * @returns El centro del elemento en coordenadas del mundo, o `null` si no hay modelo cargado o el elemento no tiene geometría.
	 */
	public async GetElementCenter(localId: number): Promise<BimViewerPoint | null> {
		let result: BimViewerPoint | null = null;

		// Con una carga en curso, el elemento es del modelo que se está cargando
		await this.awaitLoads();

		const model: FragmentsModel | undefined = this.getCurrentModel();

		if (CheckUtils.IsUndefined(model)) {
			// No hay modelo cargado: no hay elemento del que calcular el centro
		} else {
			const box: THREE.Box3 = await model.getMergedBox([localId]);

			if (box.isEmpty()) {
				// El elemento no tiene geometría
			} else {
				// La caja está en el espacio del modelo: se lleva al del mundo, donde están los marcadores
				const center: THREE.Vector3 = box.getCenter(new THREE.Vector3()).applyMatrix4(model.object.matrixWorld);

				result = new BimViewerPoint(center.x, center.y, center.z);
			}
		}

		return result;
	}

	/**
	 * Lista los elementos con geometría del modelo. Si hay una carga en curso, espera a que termine.
	 * @returns Los elementos, con su identificador local y global, nombre y categoría. Vacío si no hay modelo cargado.
	 */
	public async GetElements(): Promise<BimViewerElement[]> {
		const result: BimViewerElement[] = [];

		// Con una carga en curso, los elementos son los del modelo que se está cargando
		await this.awaitLoads();

		const model: FragmentsModel | undefined = this.getCurrentModel();

		if (CheckUtils.IsUndefined(model)) {
			// No hay modelo cargado: no hay elementos que listar
		} else {
			const ids: number[] = await model.getItemsIdsWithGeometry();
			const guids: (string | null)[] = await model.getGuidsByLocalIds(ids);
			const data: ItemData[] = await model.getItemsData(ids, {
				attributesDefault: true,
				relationsDefault: { attributes: false, relations: false }
			});

			data.forEach((item: ItemData, index: number): void => {
				result.push(
					new BimViewerElement(
						ids[index],
						BimViewerEngine.toText(guids[index]),
						BimViewerEngine.readTextAttribute(item, 'Name'),
						BimViewerEngine.readTextAttribute(item, '_category')
					)
				);
			});
		}

		return result;
	}

	/**
	 * Crea la escena, la cámara y el renderer sobre el contenedor. Solo hace algo la primera vez.
	 * @param container Elemento donde se dibuja el visor.
	 * @param sceneStyle Aspecto inicial de la escena.
	 * @param assets Dónde se sirven los recursos del motor.
	 * @returns Promesa que se cumple cuando el motor está listo.
	 */
	public Init(container: HTMLDivElement, sceneStyle: BimViewerSceneStyle, assets: BimViewerEngineAssets): Promise<void> {
		let result: Promise<void> = Promise.resolve();

		if (this._Destroyed) {
			console.warn('BimViewerEngine.Init() => el visor ya se ha liberado');
		} else if (CheckUtils.IsNull(this._Ready)) {
			this._Container = container;
			this._SceneStyle = sceneStyle;
			this._Ready = this.initWorld(container, assets);
			result = this._Ready;
		} else {
			result = this._Ready;
		}

		return result;
	}

	/**
	 * Carga un modelo IFC y lo encuadra, sustituyendo el anterior. Si llega otra carga mientras una está en curso, la anterior
	 * descarta su resultado.
	 * @param content Contenido del fichero IFC.
	 * @param initialView Vista en la que se coloca la cámara al terminar de cargar. Con `null` se queda en la vista por defecto.
	 */
	public async LoadContent(content: Blob, initialView: BimViewerView | null): Promise<void> {
		if (this._Destroyed) {
			// El visor ya no existe: no hay nada que cargar
		} else {
			this._LoadingContent = content;

			const currentLoad: Promise<void> = this._LoadQueue.then((): Promise<void> => this.loadContent(content, initialView));

			// Si esta carga falla, el error le llega a quien la pidió y la cola sigue para la siguiente
			this._LoadQueue = currentLoad.catch((): void => undefined);

			await currentLoad;
		}
	}

	/** Devuelve la cámara a la vista por defecto: la pedida con `SetDefaultView` o, sin ella, la del encuadre del modelo. */
	public async ResetView(): Promise<void> {
		if (CheckUtils.IsNull(this._World) || CheckUtils.IsNull(this._DefaultView)) {
			// No hay modelo encuadrado al que volver
		} else {
			await this.moveCameraTo(this._DefaultView, true);
		}
	}

	/**
	 * Fija la vista por defecto, a la que vuelve la cámara al restaurar la vista. No mueve la cámara.
	 * @param view Vista por defecto. Con `null`, la del encuadre automático del modelo.
	 */
	public SetDefaultView(view: BimViewerView | null): void {
		this._RequestedDefaultView = view;

		if (CheckUtils.IsNull(this._CurrentModelId)) {
			// Sin modelo cargado: se aplicará al cargarlo
		} else {
			this._DefaultView = CheckUtils.IsNull(view) ? this._FramedView : view;
		}
	}

	/**
	 * Cambia los elementos resaltados. Mientras el marcador seleccionado resalte su anclaje, solo se ve ese resaltado.
	 * @param highlights Resaltados a pintar.
	 */
	public SetHighlights(highlights: BimViewerHighlight[]): void {
		this._Highlights = highlights;
		this.requestHighlightRefresh();
	}

	/**
	 * Cambia los marcadores que se pintan sobre el modelo y el seleccionado.
	 * @param markers Marcadores a pintar.
	 * @param selectedMarkerId Identificador del marcador seleccionado. Con `null`, ninguno.
	 */
	public SetMarkers(markers: BimViewerMarker[], selectedMarkerId: string | null): void {
		this._Markers = markers;
		this._SelectedMarkerId = selectedMarkerId;
		this._MarkerLayer.SetMarkers(markers, selectedMarkerId);
		this.requestHighlightRefresh();
	}

	/**
	 * Indica si los marcadores se pueden arrastrar con el puntero.
	 * @param draggable `true` para poder arrastrarlos.
	 */
	public SetMarkersDraggable(draggable: boolean): void {
		this._MarkerLayer.SetMarkersDraggable(draggable);
	}

	/**
	 * Cambia el aspecto de la escena, también con un modelo ya cargado.
	 * @param sceneStyle Nuevo aspecto.
	 */
	public SetSceneStyle(sceneStyle: BimViewerSceneStyle): void {
		this._SceneStyle = sceneStyle;
		this.applySceneStyle();
	}

	//#endregion PUBLIC METHODS

	//#region PRIVATE METHODS

	/** Deja pintado el resaltado que toca. Si es el mismo que ya está pintado, no hace nada. */
	private async applyHighlight(): Promise<void> {
		const modelId: string | null = this._CurrentModelId;

		if (!this._Destroyed && !CheckUtils.IsNull(modelId)) {
			const fragments: OBC.FragmentsManager = this._Components.get(OBC.FragmentsManager);
			const model: FragmentsModel | undefined = fragments.list.get(modelId);

			if (CheckUtils.IsUndefined(model)) {
				// El modelo ya no está cargado
			} else {
				const targets: BimViewerHighlight[] = this.getHighlightTargets();
				const signature: string = JSON.stringify([modelId, targets]);

				if (signature === this._AppliedHighlightSignature) {
					// Ya está pintado este mismo resaltado
				} else {
					await model.resetHighlight();

					for (const highlight of targets) {
						if (highlight.LocalIds.length > 0) {
							await model.highlight(highlight.LocalIds, {
								color: new THREE.Color(highlight.Color),
								opacity: 1,
								renderedFaces: RenderedFaces.TWO,
								transparent: false
							});
						} else {
							// Un resaltado sin elementos no pinta nada
						}
					}

					await fragments.core.update(true);
					this._AppliedHighlightSignature = signature;
				}
			}
		} else {
			// No hay modelo sobre el que actuar
		}
	}

	/** Aplica el aspecto a la escena y a la rejilla. Si aún no existen, se aplicará al crearlos. */
	private applySceneStyle(): void {
		if (CheckUtils.IsNull(this._World) || CheckUtils.IsNull(this._Grid) || CheckUtils.IsNull(this._SceneStyle)) {
			// Aún no hay escena: se aplicará al crearla
		} else {
			this._World.scene.config.backgroundColor = new THREE.Color(this._SceneStyle.BackgroundColor);
			this._Grid.config.color = new THREE.Color(this._SceneStyle.GridColor);
			this._Grid.config.primarySize = this._SceneStyle.GridPrimarySize;
			this._Grid.config.secondarySize = this._SceneStyle.GridSecondarySize;
			this._Grid.config.visible = this._SceneStyle.GridVisible;
		}
	}

	/** Espera a que terminen las cargas pedidas, también las que se pidan mientras se espera. */
	private async awaitLoads(): Promise<void> {
		let queue: Promise<void> = this._LoadQueue;

		await queue;

		while (queue !== this._LoadQueue) {
			queue = this._LoadQueue;
			await queue;
		}
	}

	/** Espera a que termine `Init`. Lanza un error si no se ha llamado o si falló. */
	private async awaitReady(): Promise<void> {
		if (CheckUtils.IsNull(this._Ready)) {
			throw new Error('BimViewerEngine.awaitReady() => el visor no se ha inicializado');
		} else {
			await this._Ready;
		}
	}

	/** Libera los componentes de ThatOpen, solo la primera vez que se pide. */
	private disposeComponents(): void {
		if (this._IsComponentsDisposed) {
			// Ya se liberaron
		} else {
			this._IsComponentsDisposed = true;
			this._Components.dispose();
		}
	}

	/** Libera el modelo cargado, si lo hay. */
	private async disposeCurrentModel(): Promise<void> {
		const previousModelId: string | null = this._CurrentModelId;

		// Se olvida antes de liberarlo para que nada opere sobre un modelo que se está destruyendo
		this._AppliedHighlightSignature = STRING_UNDEFINED;
		this._CurrentModelId = null;
		this._DefaultView = null;
		this._FramedView = null;

		if (CheckUtils.IsNull(previousModelId)) {
			// No había ningún modelo cargado
		} else {
			await this._Components.get(OBC.FragmentsManager).core.disposeModel(previousModelId);
		}
	}

	/** Encuadra la cámara sobre el modelo cargado y guarda esa vista como la del encuadre automático. */
	private async frameModel(): Promise<void> {
		if (CheckUtils.IsNull(this._World)) {
			console.warn('BimViewerEngine.frameModel() => el visor no está inicializado');
		} else {
			const boundingBoxer: OBC.BoundingBoxer = this._Components.get(OBC.BoundingBoxer);

			// Se vacía antes de añadir: si no, cada llamada acumularía las cajas de las anteriores
			boundingBoxer.list.clear();
			boundingBoxer.addFromModels();

			const box: THREE.Box3 = boundingBoxer.get();

			if (box.isEmpty()) {
				// Una caja vacía tiene límites infinitos: encuadrarla dejaría la cámara con valores NaN
				console.warn('BimViewerEngine.frameModel() => el modelo no tiene geometría que encuadrar');
			} else {
				await this._World.camera.controls.fitToBox(box, false);
				this._FramedView = this.GetCurrentView();
			}
		}
	}

	/** Devuelve el modelo cargado, o `undefined` si no hay ninguno. */
	private getCurrentModel(): FragmentsModel | undefined {
		return CheckUtils.IsNull(this._CurrentModelId)
			? undefined
			: this._Components.get(OBC.FragmentsManager).list.get(this._CurrentModelId);
	}

	/**
	 * Decide qué se resalta: el anclaje del marcador seleccionado, con su color, si este lo pide; si no, los resaltados recibidos.
	 * @returns Los resaltados a pintar.
	 */
	private getHighlightTargets(): BimViewerHighlight[] {
		const selected: BimViewerMarker | undefined = this._Markers.find(
			(marker: BimViewerMarker): boolean => marker.Id === this._SelectedMarkerId
		);
		let result: BimViewerHighlight[] = this._Highlights;

		if (!CheckUtils.IsUndefined(selected) && selected.HighlightAnchorWhenSelected && !CheckUtils.IsNull(selected.AnchorLocalId)) {
			result = [new BimViewerHighlight([selected.AnchorLocalId], selected.Color)];
		} else {
			// Ningún marcador seleccionado resalta su anclaje: valen los resaltados recibidos
		}

		return result;
	}

	/**
	 * Crea el mundo 3D, engancha la capa de marcadores y prepara el cargador de IFC.
	 * @param container Elemento donde se dibuja el visor.
	 * @param assets Dónde se sirven los recursos del motor.
	 */
	private async initWorld(container: HTMLDivElement, assets: BimViewerEngineAssets): Promise<void> {
		container.addEventListener('pointercancel', this._OnContainerPointerCancel);
		container.addEventListener('pointerdown', this._OnContainerPointerDown);
		container.addEventListener('pointerup', this._OnContainerPointerUp);

		const world: BimViewerWorld = this._Components
			.get(OBC.Worlds)
			.create<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>();

		world.scene = new OBC.SimpleScene(this._Components);
		world.scene.setup();
		world.renderer = new OBC.SimpleRenderer(this._Components, container);
		world.renderer.showLogo = false;
		world.camera = new OBC.OrthoPerspectiveCamera(this._Components);
		this._Canvas = world.renderer.three.domElement;
		this._Components.init();
		this._Grid = this._Components.get(OBC.Grids).create(world);
		this._World = world;
		this.applySceneStyle();

		// La capa avisa al motor, y el motor a quien lo escuche
		this._MarkerLayer.OnMarkerClicked = (markerId: string): void => this.OnMarkerClicked?.(markerId);
		this._MarkerLayer.OnMarkerHovered = (markerId: string | null, x: number, y: number): void =>
			this.OnMarkerHovered?.(markerId, x, y);
		this._MarkerLayer.OnMarkerMoved = (markerId: string, hit: BimViewerHit): void => this.OnMarkerMoved?.(markerId, hit);
		this._MarkerLayer.Attach(
			container,
			this._Canvas,
			world,
			(clientX: number, clientY: number, withGuid: boolean): Promise<BimViewerHit | null> =>
				this.raycastModel(clientX, clientY, withGuid)
		);

		const fragments: OBC.FragmentsManager = this._Components.get(OBC.FragmentsManager);

		fragments.init(assets.WorkerUrl);
		// Se guardan las referencias para poder quitar los escuchadores al liberar el visor
		this._OnCameraUpdate = (): void => {
			if (this._Destroyed) {
				// El visor ya se ha liberado: no hay nada que repintar
			} else {
				fragments.core.update();
				this._MarkerLayer.RequestGroupsUpdate();
				this.notifyViewChanged();
			}
		};
		this._OnModelSet = (data: { key: string; value: FragmentsModel }): void => {
			data.value.useCamera(world.camera.three);
			world.scene.three.add(data.value.object);
			fragments.core.update(true);
		};
		world.camera.controls.addEventListener('update', this._OnCameraUpdate);
		fragments.list.onItemSet.add(this._OnModelSet);

		await this._Components.get(OBC.IfcLoader).setup({
			autoSetWasm: false,
			wasm: { path: assets.WasmPath, absolute: true }
		});

		if (this._Destroyed) {
			// Dispose se llamó mientras se inicializaba: se libera por si algo se creó después (solo si aún no se liberó)
			this.disposeComponents();
		} else {
			// Se vuelve a aplicar por si el aspecto cambió durante la inicialización
			this.applySceneStyle();
		}
	}

	/**
	 * Indica si una carga ya no es la vigente: se pidió otra posterior o el visor se liberó.
	 * @param content Contenido de la carga a comprobar.
	 */
	private isLoadObsolete(content: Blob): boolean {
		return this._Destroyed || content !== this._LoadingContent;
	}

	/**
	 * Carga el modelo en la escena y lo encuadra. Si mientras tanto llega una carga posterior, libera el modelo en vez de dejarlo.
	 * @param content Contenido del fichero IFC.
	 * @param initialView Vista en la que se coloca la cámara al terminar de cargar. Con `null` se queda en la vista por defecto.
	 */
	private async loadContent(content: Blob, initialView: BimViewerView | null): Promise<void> {
		await this.awaitReady();

		if (this.isLoadObsolete(content)) {
			// Se pidió otra carga posterior que sustituirá a esta
		} else {
			await this.disposeCurrentModel();

			const bytes: Uint8Array = new Uint8Array(await content.arrayBuffer());

			if (this.isLoadObsolete(content)) {
				// Llegó otra carga mientras se leía el contenido
			} else {
				// Un identificador distinto en cada carga, para que descartar un modelo obsoleto no toque el nuevo
				const modelId: string = `bim-model-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

				await this.loadModelIntoScene(bytes, modelId);

				if (this._Destroyed) {
					// Los componentes ya se han liberado y con ellos el modelo
				} else if (this.isLoadObsolete(content)) {
					// Llegó otra carga: este modelo no debe quedarse en la escena junto al nuevo
					await this._Components.get(OBC.FragmentsManager).core.disposeModel(modelId);
				} else {
					this._CurrentModelId = modelId;
					await this.frameModel();

					// Lo pedido manda sobre el encuadre automático: primero la vista por defecto y, encima, la inicial
					this._DefaultView = CheckUtils.IsNull(this._RequestedDefaultView) ? this._FramedView : this._RequestedDefaultView;

					if (!CheckUtils.IsNull(this._RequestedDefaultView)) {
						await this.moveCameraTo(this._RequestedDefaultView, false);
					} else {
						// Sin vista por defecto pedida: vale la del encuadre
					}

					if (!CheckUtils.IsNull(initialView)) {
						await this.moveCameraTo(initialView, false);
					} else {
						// Sin vista inicial: la cámara se queda en la vista por defecto
					}

					await this.refreshHighlight();
				}
			}
		}
	}

	/**
	 * Carga el IFC y espera a que el modelo esté añadido a la escena.
	 * @param bytes Contenido del fichero IFC.
	 * @param modelId Identificador con el que se registra el modelo.
	 */
	private async loadModelIntoScene(bytes: Uint8Array, modelId: string): Promise<void> {
		const fragments: OBC.FragmentsManager = this._Components.get(OBC.FragmentsManager);
		let resolveAdded: () => void = (): void => undefined;

		// La carga termina antes de que el modelo esté en la escena: se espera su evento aparte, registrado antes de cargar
		const modelAdded: Promise<void> = new Promise<void>((resolve: () => void): void => {
			resolveAdded = resolve;
		});
		const onModelAdded: (data: { key: string }) => void = (data: { key: string }): void => {
			if (data.key === modelId) {
				resolveAdded();
			} else {
				// No es el modelo que se espera
			}
		};
		// Al liberar el visor el evento ya no llegará: se desbloquea la espera
		const onDisposed: () => void = (): void => resolveAdded();

		fragments.list.onItemSet.add(onModelAdded);
		this._DisposeController.signal.addEventListener('abort', onDisposed);

		try {
			await this._Components.get(OBC.IfcLoader).load(bytes, true, modelId);
			await modelAdded;
		} finally {
			fragments.list.onItemSet.remove(onModelAdded);
			this._DisposeController.signal.removeEventListener('abort', onDisposed);
		}
	}

	/**
	 * Coloca la cámara en una vista.
	 * @param view Vista a la que se mueve la cámara.
	 * @param isAnimated `true` para moverla con una transición.
	 */
	private async moveCameraTo(view: BimViewerView, isAnimated: boolean): Promise<void> {
		if (CheckUtils.IsNull(this._World)) {
			console.warn('BimViewerEngine.moveCameraTo() => el visor no está inicializado');
		} else {
			await this._World.camera.controls.setLookAt(
				view.Position.X,
				view.Position.Y,
				view.Position.Z,
				view.Target.X,
				view.Target.Y,
				view.Target.Z,
				isAnimated
			);
		}
	}

	/**
	 * Busca lo que hay del modelo bajo el puntero y lo comunica a quien escuche, también si el clic cae fuera del modelo.
	 * @param clientX Posición horizontal del puntero en la ventana.
	 * @param clientY Posición vertical del puntero en la ventana.
	 */
	private async notifyPointClicked(clientX: number, clientY: number): Promise<void> {
		if (CheckUtils.IsNull(this.OnPointClicked)) {
			// Nadie a quien le interese el clic
		} else {
			const hit: BimViewerHit | null = await this.raycastModel(clientX, clientY, true);

			if (this._Destroyed) {
				// El visor se liberó mientras se resolvía el clic
			} else {
				this.OnPointClicked?.(hit);
			}
		}
	}

	/** Avisa de la vista actual de la cámara, si hay modelo cargado y alguien escucha. */
	private notifyViewChanged(): void {
		const onViewChanged: ((view: BimViewerView) => void) | null = this.OnViewChanged;
		const view: BimViewerView | null = CheckUtils.IsNull(onViewChanged) ? null : this.GetCurrentView();

		if (CheckUtils.IsNull(onViewChanged) || CheckUtils.IsNull(view)) {
			// Nadie escucha o aún no hay modelo cargado
		} else {
			onViewChanged(view);
		}
	}

	/**
	 * Busca lo que hay del modelo bajo el puntero.
	 * @param clientX Posición horizontal del puntero en la ventana.
	 * @param clientY Posición vertical del puntero en la ventana.
	 * @param withGuid `true` para pedir también el identificador global del elemento (es una consulta más al modelo).
	 * @returns El punto del mundo y el elemento alcanzados, o `null` si no hay modelo o el puntero no cae sobre él.
	 */
	private async raycastModel(clientX: number, clientY: number, withGuid: boolean): Promise<BimViewerHit | null> {
		let result: BimViewerHit | null = null;
		const model: FragmentsModel | undefined = this.getCurrentModel();

		if (CheckUtils.IsNull(this._World) || CheckUtils.IsNull(this._Canvas) || CheckUtils.IsUndefined(model)) {
			// No hay modelo cargado sobre el que buscar
		} else {
			const hit: RaycastResult | null = await model.raycast({
				camera: this._World.camera.three,
				mouse: new THREE.Vector2(clientX, clientY),
				dom: this._Canvas
			});

			if (!CheckUtils.IsNull(hit)) {
				const guids: (string | null)[] = withGuid ? await model.getGuidsByLocalIds([hit.localId]) : [];

				result = new BimViewerHit(
					new BimViewerPoint(hit.point.x, hit.point.y, hit.point.z),
					hit.localId,
					BimViewerEngine.toText(guids[0])
				);
			} else {
				// El puntero no cae sobre el modelo
			}
		}

		return result;
	}

	/**
	 * Pide que se actualice el resaltado. Las peticiones se ejecutan una tras otra, para que dos seguidas no se mezclen: cada
	 * una aplica el estado que haya cuando le toca.
	 */
	private refreshHighlight(): Promise<void> {
		const currentRefresh: Promise<void> = this._HighlightQueue.then((): Promise<void> => this.applyHighlight());

		// Si esta actualización falla, el error le llega a quien la pidió y la cola sigue para la siguiente
		this._HighlightQueue = currentRefresh.catch((): void => undefined);

		return currentRefresh;
	}

	/** Quita los escuchadores que se pusieron en la cámara y en el gestor de fragmentos. */
	private removeEngineListeners(): void {
		if (!CheckUtils.IsNull(this._World) && !CheckUtils.IsNull(this._OnCameraUpdate)) {
			this._World.camera.controls.removeEventListener('update', this._OnCameraUpdate);
		} else {
			// La cámara no se creó: no hay escuchador que quitar
		}

		if (!CheckUtils.IsNull(this._OnModelSet) && !this._IsComponentsDisposed) {
			this._Components.get(OBC.FragmentsManager).list.onItemSet.remove(this._OnModelSet);
		} else {
			// No se creó el escuchador, o los componentes ya se liberaron con él
		}

		this._OnCameraUpdate = null;
		this._OnModelSet = null;
	}

	/** Pide que se actualice el resaltado sin esperar a que termine; si falla, lo avisa por consola. */
	private requestHighlightRefresh(): void {
		this.refreshHighlight().catch((error: Error): void => {
			console.warn(`BimViewerEngine.refreshHighlight() => no se ha podido actualizar el resaltado: ${error.message}`);
		});
	}

	//#endregion PRIVATE METHODS

	//#region PRIVATE STATIC METHODS

	/**
	 * Lee un atributo de texto de los datos de un elemento.
	 * @param item Datos del elemento.
	 * @param name Nombre del atributo.
	 * @returns El texto del atributo, o una cadena vacía si el elemento no lo tiene o no es un texto.
	 */
	private static readTextAttribute(item: ItemData, name: string): string {
		const attribute: ItemAttribute | ItemData[] | undefined = item[name];
		let result: string = STRING_UNDEFINED;

		if (!CheckUtils.IsUndefined(attribute) && !Array.isArray(attribute) && typeof attribute.value === 'string') {
			result = attribute.value;
		} else {
			// El elemento no tiene el atributo o no es un texto
		}

		return result;
	}

	/**
	 * Convierte un texto que puede faltar en un texto, vacío si falta.
	 * @param value Texto o nada.
	 */
	private static toText(value: string | null | undefined): string {
		return CheckUtils.IsNullOrUndefined(value) ? STRING_UNDEFINED : value;
	}

	//#endregion PRIVATE STATIC METHODS
}

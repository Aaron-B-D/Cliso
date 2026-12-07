import * as THREE from 'three';

import {
	BIM_VIEWER_CLICK_MAX_MOVEMENT_PX,
	BimViewerMarkerLabelPosition,
	BimViewerWorld
} from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerMarkerPainter } from 'src/app/shared/components/bimViewer/utils/bimViewerMarkerPainter.utils';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/** Arrastre de un marcador en curso. */
type MarkerDragState = {
	HasMoved: boolean;
	MarkerId: string;
	StartX: number;
	StartY: number;
};

/**
 * Capa de marcadores del visor: pinta los marcadores sobre la escena, los agrupa cuando se juntan en pantalla y atiende al
 * puntero sobre ellos (pulsar, pasar por encima y arrastrar). No selecciona nada por sí misma: avisa y quien la usa decide.
 */
export class BimViewerMarkerLayer {
	//#region PRIVATE CONSTANTS

	/** Fracción de su opacidad con la que se pinta un marcador atenuado. */
	private static readonly _MARKER_DIM_FACTOR: number = 0.35;

	/** Distancia máxima, en píxeles de pantalla, entre dos marcadores para agruparlos. */
	private static readonly _MARKER_GROUP_DISTANCE_PX: number = 56;

	/** Distancia, en unidades del mundo, que se añade a la caja de un grupo al acercar la cámara a él. */
	private static readonly _MARKER_GROUP_FIT_MARGIN: number = 0.25;

	/** Número mínimo de marcadores que forman un grupo. */
	private static readonly _MARKER_GROUP_MIN_MEMBERS: number = 2;

	/** Tamaño de un grupo en pantalla, como fracción del tamaño de un marcador mediano. */
	private static readonly _MARKER_GROUP_SCALE: number = 0.8;

	/** Radio, en píxeles de la imagen del marcador, dentro del cual una pulsación cuenta como sobre el marcador. */
	private static readonly _MARKER_HIT_RADIUS: number = 56;

	/** Tamaño de un marcador mediano en pantalla, como fracción del alto del visor. Incluye el espacio del título. */
	private static readonly _MARKER_SIZE: number = 0.16;

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Se llama con el identificador de un marcador cuando se pulsa sobre él. */
	public OnMarkerClicked: ((markerId: string) => void) | null = null;

	/**
	 * Se llama con el identificador del marcador bajo el puntero, o `null` cuando el puntero deja de estar sobre un marcador,
	 * y con la posición del puntero relativa al visor, en píxeles.
	 */
	public OnMarkerHovered: ((markerId: string | null, x: number, y: number) => void) | null = null;

	/** Se llama con el identificador de un marcador y lo alcanzado en el modelo donde se suelta tras arrastrarlo. */
	public OnMarkerMoved: ((markerId: string, hit: BimViewerHit) => void) | null = null;

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Lienzo WebGL del visor. Es `null` hasta llamar a `Attach`. */
	private _Canvas: HTMLCanvasElement | null = null;

	/** Elemento donde se dibuja el visor. Es `null` hasta llamar a `Attach`. */
	private _Container: HTMLDivElement | null = null;

	/** `true` cuando la capa ya se ha liberado. */
	private _Destroyed: boolean = false;

	/** Búsqueda en curso del punto del modelo bajo el puntero durante un arrastre. Es `null` si no hay ninguna. */
	private _DragPromise: Promise<BimViewerHit | null> | null = null;

	/** Marcadores (posiciones en `_Markers`) que forman cada grupo pintado, en el mismo orden que `_GroupSprites`. */
	private _GroupMembers: number[][] = [];

	/** Identifica los grupos pintados: si no cambia, no hay que repintarlos. Es `null` si hay que repintarlos aunque no haya grupos. */
	private _GroupSignature: string | null = null;

	/** Figuras de la escena con las que se pintan los grupos de marcadores. */
	private _GroupSprites: THREE.Sprite[] = [];

	/** Imagen de los grupos ya creada, por número de marcadores del grupo. */
	private _GroupTextures: Map<number, THREE.CanvasTexture> = new Map<number, THREE.CanvasTexture>();

	/** Fotograma pedido para reagrupar los marcadores. Es `null` si no hay ninguno pendiente. */
	private _GroupUpdateFrame: number | null = null;

	/** Identificador del marcador bajo el puntero. Es `null` si no hay ninguno. */
	private _HoveredMarkerId: string | null = null;

	/** Arrastre de un marcador en curso. Es `null` si no hay ninguno. */
	private _MarkerDrag: MarkerDragState | null = null;

	/** Firma de la figura pintada de cada marcador, por su id: si no cambia, la figura se reutiliza. */
	private _MarkerSignaturesById: Map<string, string> = new Map<string, string>();

	/** Figuras de la escena con las que se pintan los marcadores, en el mismo orden que `_Markers`. */
	private _MarkerSprites: THREE.Sprite[] = [];

	/** Figura pintada de cada marcador, por su id. */
	private _MarkerSpritesById: Map<string, THREE.Sprite> = new Map<string, THREE.Sprite>();

	/** Marcadores que se pintan sobre el modelo. */
	private _Markers: BimViewerMarker[] = [];

	/** `true` si los marcadores se pueden arrastrar. */
	private _MarkersDraggable: boolean = false;

	/** Cuando el puntero sale del visor, ya no hay ningún marcador bajo él. */
	private readonly _OnContainerPointerLeave: () => void = (): void => {
		this.setHoveredMarker(null, 0, 0);
	};

	/** Sigue al puntero para saber qué marcador tiene debajo, si no se está pulsando nada. */
	private readonly _OnContainerPointerMove: (event: PointerEvent) => void = (event: PointerEvent): void => {
		let markerId: string | null = null;

		if (event.target === this._Canvas && event.buttons === 0 && CheckUtils.IsNull(this._MarkerDrag)) {
			const index: number = this.findSpriteAt(this._MarkerSprites, event.clientX, event.clientY);

			markerId = index >= 0 ? this._Markers[index].Id : null;
		} else {
			// El puntero no está libre sobre el lienzo: no hay marcador bajo él
		}

		this.setHoveredMarker(markerId, event.clientX, event.clientY);
	};

	/**
	 * Si se pulsa sobre un marcador, avisa y, si se puede arrastrar, empieza el arrastre; si se pulsa sobre un grupo, acerca la
	 * cámara a él. La pulsación no llega a la cámara ni cuenta como clic en el modelo.
	 */
	private readonly _OnContainerPointerDownCapture: (event: PointerEvent) => void = (event: PointerEvent): void => {
		if (event.target === this._Canvas && event.button === 0) {
			const index: number = this.findSpriteAt(this._MarkerSprites, event.clientX, event.clientY);
			const groupIndex: number = index >= 0 ? -1 : this.findSpriteAt(this._GroupSprites, event.clientX, event.clientY);

			if (groupIndex >= 0) {
				event.stopPropagation();
				this.focusGroup(groupIndex);
			} else if (index >= 0) {
				event.stopPropagation();
				this.OnMarkerClicked?.(this._Markers[index].Id);

				if (this._MarkersDraggable) {
					this._MarkerDrag = { HasMoved: false, MarkerId: this._Markers[index].Id, StartX: event.clientX, StartY: event.clientY };
					window.addEventListener('pointercancel', this._OnWindowPointerCancel);
					window.addEventListener('pointermove', this._OnWindowPointerMove);
					window.addEventListener('pointerup', this._OnWindowPointerUp);
				} else {
					// Los marcadores no se pueden arrastrar: la pulsación solo avisa
				}
			} else {
				// No hay ningún marcador bajo el puntero: sigue el curso normal (cámara y clic)
			}
		} else {
			// No es una pulsación con el botón principal sobre el lienzo
		}
	};

	/** Cancela el arrastre del marcador y lo devuelve a su sitio. */
	private readonly _OnWindowPointerCancel: () => void = (): void => {
		this.endMarkerDrag();
		this.applyMarkers();
	};

	/** Mientras se arrastra un marcador, lo lleva al punto del modelo bajo el puntero. */
	private readonly _OnWindowPointerMove: (event: PointerEvent) => void = (event: PointerEvent): void => {
		const drag: MarkerDragState | null = this._MarkerDrag;

		if (!CheckUtils.IsNull(drag)) {
			if (
				!drag.HasMoved &&
				Math.hypot(event.clientX - drag.StartX, event.clientY - drag.StartY) > BIM_VIEWER_CLICK_MAX_MOVEMENT_PX
			) {
				drag.HasMoved = true;
			} else {
				// Aún no se ha movido lo bastante para contarlo como arrastre, o ya está arrastrándose
			}

			// El marcador se busca por su id en cada uso: si la lista cambia durante el arrastre, no se mueve otro por error
			const index: number = this.findMarkerIndex(drag.MarkerId);

			// Con una búsqueda en curso no se lanza otra: la siguiente llegará con el siguiente movimiento
			if (drag.HasMoved && index >= 0 && CheckUtils.IsNull(this._DragPromise)) {
				this._DragPromise = this.moveDraggedMarker(index, event.clientX, event.clientY);
				this._DragPromise
					.catch((error: Error): void => {
						console.warn(`BimViewerMarkerLayer.moveDraggedMarker() => no se ha podido mover el marcador: ${error.message}`);
					})
					.finally((): void => {
						this._DragPromise = null;
					});
			} else {
				// No se ha movido o ya hay una búsqueda en curso
			}
		} else {
			// No hay ningún arrastre en curso
		}
	};

	/** Al soltar un marcador arrastrado, lo deja en el punto del modelo bajo el puntero y avisa. */
	private readonly _OnWindowPointerUp: (event: PointerEvent) => void = (event: PointerEvent): void => {
		const drag: MarkerDragState | null = this._MarkerDrag;

		this.endMarkerDrag();

		const index: number = CheckUtils.IsNull(drag) ? -1 : this.findMarkerIndex(drag.MarkerId);

		if (!CheckUtils.IsNull(drag) && drag.HasMoved && index >= 0) {
			this.dropMarker(index, event.clientX, event.clientY).catch((error: Error): void => {
				console.warn(`BimViewerMarkerLayer.dropMarker() => no se ha podido soltar el marcador: ${error.message}`);
			});
		} else {
			// Fue una pulsación sin arrastre, o el marcador ya no existe: ya se avisó al pulsar
		}
	};

	/** Posición del puntero en coordenadas normalizadas del lienzo; se reutiliza en cada búsqueda. */
	private readonly _Pointer: THREE.Vector2 = new THREE.Vector2();

	/** Busca lo que hay del modelo bajo el puntero. Es `null` hasta llamar a `Attach`. */
	private _RaycastModel: ((clientX: number, clientY: number, withGuid: boolean) => Promise<BimViewerHit | null>) | null = null;

	/** Rayo con el que se buscan las figuras bajo el puntero; se reutiliza en cada búsqueda. */
	private readonly _Raycaster: THREE.Raycaster = new THREE.Raycaster();

	/** Identificador del marcador seleccionado. Es `null` si no hay ninguno. */
	private _SelectedMarkerId: string | null = null;

	/** Mundo 3D donde se pintan los marcadores. Es `null` hasta llamar a `Attach`. */
	private _World: BimViewerWorld | null = null;

	//#endregion PRIVATE PROPERTIES

	//#region PUBLIC METHODS

	/**
	 * Engancha la capa al visor: empieza a escuchar al puntero y pinta los marcadores que ya tenga.
	 * @param container Elemento donde se dibuja el visor.
	 * @param canvas Lienzo WebGL del visor.
	 * @param world Mundo 3D donde se pintan los marcadores.
	 * @param raycastModel Busca lo que hay del modelo bajo el puntero (con su identificador global si se pide).
	 */
	public Attach(
		container: HTMLDivElement,
		canvas: HTMLCanvasElement,
		world: BimViewerWorld,
		raycastModel: (clientX: number, clientY: number, withGuid: boolean) => Promise<BimViewerHit | null>
	): void {
		if (this._Destroyed) {
			console.warn('BimViewerMarkerLayer.Attach() => la capa ya se ha liberado');
		} else {
			this._Canvas = canvas;
			this._Container = container;
			this._RaycastModel = raycastModel;
			this._World = world;
			// En captura, para atender antes que la cámara una pulsación sobre un marcador
			container.addEventListener('pointerdown', this._OnContainerPointerDownCapture, true);
			container.addEventListener('pointerleave', this._OnContainerPointerLeave);
			container.addEventListener('pointermove', this._OnContainerPointerMove);
			this.applyMarkers();
		}
	}

	/** Libera la capa: quita las figuras de la escena, sus imágenes y los escuchadores. No puede volver a usarse. */
	public Dispose(): void {
		this._Destroyed = true;
		this.endMarkerDrag();
		this.cancelGroupUpdate();

		for (const sprite of this._MarkerSprites) {
			this.disposeMarkerSprite(sprite);
		}

		this._MarkerSignaturesById.clear();
		this._MarkerSprites = [];
		this._MarkerSpritesById.clear();
		this.clearGroups();

		for (const texture of this._GroupTextures.values()) {
			texture.dispose();
		}

		this._GroupTextures.clear();
		this._Container?.removeEventListener('pointerdown', this._OnContainerPointerDownCapture, true);
		this._Container?.removeEventListener('pointerleave', this._OnContainerPointerLeave);
		this._Container?.removeEventListener('pointermove', this._OnContainerPointerMove);
		this._Canvas = null;
		this._Container = null;
		this._RaycastModel = null;
		this._World = null;
	}

	/** Pide reagrupar los marcadores según la vista de la cámara. Varias peticiones en el mismo fotograma se juntan en una. */
	public RequestGroupsUpdate(): void {
		if (this._Destroyed || !CheckUtils.IsNull(this._GroupUpdateFrame)) {
			// La capa ya no existe o ya hay un reagrupamiento pendiente para este fotograma
		} else {
			this._GroupUpdateFrame = window.requestAnimationFrame((): void => {
				this._GroupUpdateFrame = null;
				this.updateMarkerGroups();
			});
		}
	}

	/**
	 * Cambia los marcadores que se pintan y el seleccionado. Solo se vuelve a dibujar la figura de un marcador si ha cambiado
	 * cómo se ve; si solo cambia su posición o su tamaño, se recoloca.
	 * @param markers Marcadores a pintar.
	 * @param selectedMarkerId Identificador del marcador seleccionado. Con `null`, ninguno.
	 */
	public SetMarkers(markers: BimViewerMarker[], selectedMarkerId: string | null): void {
		this._Markers = markers;
		this._SelectedMarkerId = selectedMarkerId;
		this.applyMarkers();
	}

	/**
	 * Indica si los marcadores se pueden arrastrar con el puntero.
	 * @param draggable `true` para poder arrastrarlos.
	 */
	public SetMarkersDraggable(draggable: boolean): void {
		this._MarkersDraggable = draggable;
	}

	//#endregion PUBLIC METHODS

	//#region PUBLIC STATIC METHODS

	/**
	 * Agrupa los puntos de pantalla que quedan cerca unos de otros: cada punto sin grupo reúne a los siguientes que estén a
	 * menos de la distancia indicada de él.
	 * @param screenPoints Posición en pantalla de cada marcador, o `null` si no debe agruparse (no se ve o es fijo).
	 * @param maxDistance Distancia máxima, en píxeles, entre un punto y el primero de su grupo.
	 * @returns Los grupos de dos o más puntos, como posiciones en la lista recibida.
	 */
	public static ComputeGroups(screenPoints: (THREE.Vector2 | null)[], maxDistance: number): number[][] {
		const result: number[][] = [];
		const isAssigned: boolean[] = screenPoints.map((): boolean => false);
		// Se compara con el cuadrado de la distancia para no calcular raíces en cada pareja
		const maxDistanceSquared: number = maxDistance * maxDistance;

		for (let index: number = 0; index < screenPoints.length; ++index) {
			const seed: THREE.Vector2 | null = screenPoints[index];

			if (!isAssigned[index] && !CheckUtils.IsNull(seed)) {
				const members: number[] = [index];

				isAssigned[index] = true;

				for (let other: number = index + 1; other < screenPoints.length; ++other) {
					const point: THREE.Vector2 | null = screenPoints[other];

					if (!isAssigned[other] && !CheckUtils.IsNull(point) && seed.distanceToSquared(point) <= maxDistanceSquared) {
						members.push(other);
						isAssigned[other] = true;
					} else {
						// Ya está en un grupo, no se agrupa o queda lejos
					}
				}

				if (members.length >= BimViewerMarkerLayer._MARKER_GROUP_MIN_MEMBERS) {
					result.push(members);
				} else {
					// Un marcador solo no forma grupo
				}
			} else {
				// Ya está en un grupo o no se agrupa
			}
		}

		return result;
	}

	/**
	 * Resume en un texto los grupos calculados: si no cambia, no hay que repintarlos.
	 * @param groups Marcadores de cada grupo, como posiciones en la lista de marcadores.
	 * @returns La firma de los grupos.
	 */
	public static GetGroupSignature(groups: number[][]): string {
		return groups.map((members: number[]): string => members.join(',')).join('|');
	}

	/**
	 * Resume en un texto lo que determina la imagen y el material de la figura de un marcador: si no cambia, la figura se
	 * reutiliza. La posición, el tamaño y la opacidad no cuentan, porque se cambian sin volver a crearla.
	 * @param marker Marcador.
	 * @param isSelected `true` si el marcador está seleccionado.
	 * @returns La firma del marcador.
	 */
	public static GetMarkerSignature(marker: BimViewerMarker, isSelected: boolean): string {
		return JSON.stringify([
			marker.Id,
			marker.Color,
			marker.Icon,
			marker.Label,
			marker.LabelPosition,
			marker.TextColor,
			marker.VisibleThroughModel,
			isSelected
		]);
	}

	/**
	 * Indica si un punto de la imagen de una figura cae dentro del círculo del icono. El círculo está en el punto de anclaje de la
	 * figura; si esta es más ancha que alta, la distancia horizontal se escala.
	 * @param uvX Coordenada horizontal del punto en la imagen (de 0 a 1).
	 * @param uvY Coordenada vertical del punto en la imagen (de 0 a 1).
	 * @param centerX Coordenada horizontal del anclaje de la figura.
	 * @param centerY Coordenada vertical del anclaje de la figura.
	 * @param aspect Ancho de la figura dividido por su alto.
	 * @param maxDistance Radio del círculo, como fracción de la imagen.
	 * @returns `true` si el punto está dentro del círculo.
	 */
	public static IsInsideMarkerCircle(
		uvX: number,
		uvY: number,
		centerX: number,
		centerY: number,
		aspect: number,
		maxDistance: number
	): boolean {
		return Math.hypot((uvX - centerX) * aspect, uvY - centerY) <= maxDistance;
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PRIVATE METHODS

	/**
	 * Pinta los grupos indicados: oculta las figuras de sus marcadores y pone en el centro de cada grupo una figura con el número
	 * de marcadores que lo forman.
	 * @param groups Marcadores de cada grupo, como posiciones en la lista de marcadores.
	 */
	private applyMarkerGroups(groups: number[][]): void {
		const world: BimViewerWorld | null = this._World;

		this.clearGroups();

		for (const sprite of this._MarkerSprites) {
			sprite.visible = true;
		}

		if (CheckUtils.IsNull(world)) {
			// Aún no hay escena donde pintar los grupos
		} else {
			for (const members of groups) {
				const center: THREE.Vector3 = new THREE.Vector3();

				for (const index of members) {
					const position: BimViewerPoint = this._Markers[index].Position;

					this._MarkerSprites[index].visible = false;
					center.add(new THREE.Vector3(position.X, position.Y, position.Z));
				}

				center.divideScalar(members.length);

				const groupSprite: THREE.Sprite = this.createGroupSprite(members.length, center);

				world.scene.three.add(groupSprite);
				this._GroupSprites.push(groupSprite);
				this._GroupMembers.push(members);
			}
		}
	}

	/**
	 * Pinta en la escena los marcadores actuales. Reutiliza la figura de cada marcador cuyo aspecto no ha cambiado y libera las
	 * que sobran. Si aún no hay escena, se pintarán al enganchar la capa.
	 */
	private applyMarkers(): void {
		const world: BimViewerWorld | null = this._World;

		if (this._Destroyed || CheckUtils.IsNull(world)) {
			// Aún no hay escena (o ya no existe): se pintarán al enganchar la capa
		} else {
			const sprites: THREE.Sprite[] = [];
			const spritesById: Map<string, THREE.Sprite> = new Map<string, THREE.Sprite>();
			const signaturesById: Map<string, string> = new Map<string, string>();
			// Las figuras anteriores se buscan por el id del marcador; cada una se reutiliza una sola vez y las que sobran se liberan
			const pending: Map<string, THREE.Sprite> = new Map<string, THREE.Sprite>(this._MarkerSpritesById);

			for (const marker of this._Markers) {
				const signature: string = BimViewerMarkerLayer.GetMarkerSignature(marker, marker.Id === this._SelectedMarkerId);
				const previous: THREE.Sprite | undefined = pending.get(marker.Id);
				let sprite: THREE.Sprite | null = null;

				if (!CheckUtils.IsUndefined(previous) && this._MarkerSignaturesById.get(marker.Id) === signature) {
					sprite = previous;
					pending.delete(marker.Id);
				} else {
					// Sin figura anterior, o con otro aspecto: se crea una nueva; la anterior se libera al final
					sprite = this.createMarkerSprite(marker);
					world.scene.three.add(sprite);
				}

				this.placeMarkerSprite(sprite, marker);
				sprites.push(sprite);

				if (spritesById.has(marker.Id)) {
					// Id repetido: la figura se pinta, pero la primera es la que se reutilizará
				} else {
					spritesById.set(marker.Id, sprite);
					signaturesById.set(marker.Id, signature);
				}
			}

			// Se libera toda figura anterior que no se ha reutilizado
			const kept: Set<THREE.Sprite> = new Set<THREE.Sprite>(sprites);

			for (const sprite of this._MarkerSprites) {
				if (kept.has(sprite)) {
					// Se sigue usando
				} else {
					this.disposeMarkerSprite(sprite);
				}
			}

			this._MarkerSignaturesById = signaturesById;
			this._MarkerSprites = sprites;
			this._MarkerSpritesById = spritesById;
			this.refreshMarkerOpacity();
			// Las posiciones pueden haber cambiado: los grupos se recalculan aunque los forme el mismo conjunto de marcadores
			// (con `null` se repintan aunque ya no quede ningún grupo, para quitar los sprites de grupo antiguos)
			this._GroupSignature = null;
			this.updateMarkerGroups();
		}
	}

	/** Cancela el reagrupamiento pendiente, si lo hay. */
	private cancelGroupUpdate(): void {
		if (CheckUtils.IsNull(this._GroupUpdateFrame)) {
			// No hay ningún reagrupamiento pendiente
		} else {
			window.cancelAnimationFrame(this._GroupUpdateFrame);
			this._GroupUpdateFrame = null;
		}
	}

	/** Quita de la escena las figuras de los grupos. Su imagen se conserva para reutilizarla. */
	private clearGroups(): void {
		for (const sprite of this._GroupSprites) {
			this._World?.scene.three.remove(sprite);
			sprite.material.dispose();
		}

		this._GroupSprites = [];
		this._GroupMembers = [];
	}

	/**
	 * Calcula qué marcadores se agrupan: los que, vistos desde la cámara, quedan a menos de cierta distancia en pantalla. El
	 * marcador seleccionado y el que se arrastra no se agrupan.
	 * @returns Los grupos de dos o más marcadores, como posiciones en la lista de marcadores.
	 */
	private computeMarkerGroups(): number[][] {
		const result: number[][] = [];

		if (
			!CheckUtils.IsNull(this._World) &&
			!CheckUtils.IsNull(this._Canvas) &&
			this._Markers.length >= BimViewerMarkerLayer._MARKER_GROUP_MIN_MEMBERS
		) {
			const rect: DOMRect = this._Canvas.getBoundingClientRect();
			const camera: THREE.Camera = this._World.camera.three;
			const screenPoints: (THREE.Vector2 | null)[] = [];
			const projected: THREE.Vector3 = new THREE.Vector3();

			for (let index: number = 0; index < this._Markers.length; ++index) {
				const marker: BimViewerMarker = this._Markers[index];
				const isFixed: boolean = marker.Id === this._SelectedMarkerId || this._MarkerDrag?.MarkerId === marker.Id;

				projected.set(marker.Position.X, marker.Position.Y, marker.Position.Z).project(camera);

				const isInFront: boolean = projected.z >= -1 && projected.z <= 1;

				// Lo que no se ve (detrás de la cámara) o no debe agruparse queda fuera
				screenPoints.push(
					isInFront && !isFixed
						? new THREE.Vector2((projected.x * 0.5 + 0.5) * rect.width, (-projected.y * 0.5 + 0.5) * rect.height)
						: null
				);
			}

			result.push(...BimViewerMarkerLayer.ComputeGroups(screenPoints, BimViewerMarkerLayer._MARKER_GROUP_DISTANCE_PX));
		} else {
			// No hay escena, o no hay marcadores suficientes para formar un grupo
		}

		return result;
	}

	/**
	 * Crea la figura de un grupo: un círculo blanco con el número de marcadores.
	 * @param count Número de marcadores del grupo.
	 * @param position Coordenada del mundo donde se pinta.
	 */
	private createGroupSprite(count: number, position: THREE.Vector3): THREE.Sprite {
		const material: THREE.SpriteMaterial = new THREE.SpriteMaterial({
			depthTest: false,
			map: this.getGroupTexture(count),
			sizeAttenuation: false,
			transparent: true
		});
		const sprite: THREE.Sprite = new THREE.Sprite(material);
		const scale: number = BimViewerMarkerLayer._MARKER_SIZE * BimViewerMarkerLayer._MARKER_GROUP_SCALE;

		sprite.position.copy(position);
		sprite.scale.set(scale, scale, 1);
		sprite.renderOrder = 1;

		return sprite;
	}

	/**
	 * Crea la figura con la que se pinta un marcador: un círculo de su color con su icono y su título. Siempre mira a la cámara.
	 * Su posición y su tamaño se fijan aparte, al colocarla.
	 * @param marker Marcador a pintar.
	 */
	private createMarkerSprite(marker: BimViewerMarker): THREE.Sprite {
		const canvas: HTMLCanvasElement = BimViewerMarkerPainter.CreateMarkerCanvas(marker, marker.Id === this._SelectedMarkerId);
		const material: THREE.SpriteMaterial = new THREE.SpriteMaterial({
			// Si el marcador no se ve a través del modelo, los elementos que haya delante lo tapan
			depthTest: !marker.VisibleThroughModel,
			map: new THREE.CanvasTexture(canvas),
			opacity: this.getMarkerOpacity(marker),
			sizeAttenuation: false,
			transparent: true
		});
		const sprite: THREE.Sprite = new THREE.Sprite(material);

		// Se pinta la última, por encima del modelo
		sprite.renderOrder = 1;

		return sprite;
	}

	/**
	 * Quita de la escena la figura de un marcador y libera su imagen.
	 * @param sprite Figura del marcador.
	 */
	private disposeMarkerSprite(sprite: THREE.Sprite): void {
		this._World?.scene.three.remove(sprite);
		sprite.material.map?.dispose();
		sprite.material.dispose();
	}

	/**
	 * Suelta un marcador arrastrado en el punto del modelo bajo el puntero y avisa. Si el puntero no está sobre el modelo, el
	 * marcador vuelve a su sitio.
	 * @param index Posición del marcador en la lista de marcadores.
	 * @param clientX Posición horizontal del puntero en la ventana.
	 * @param clientY Posición vertical del puntero en la ventana.
	 */
	private async dropMarker(index: number, clientX: number, clientY: number): Promise<void> {
		// Se espera a la búsqueda del último movimiento para que no llegue después y pise la de aquí
		await this._DragPromise?.catch((): null => null);

		const marker: BimViewerMarker | undefined = this._Markers[index];
		const hit: BimViewerHit | null = await this.moveDraggedMarker(index, clientX, clientY, true);

		if (this._Destroyed || CheckUtils.IsUndefined(marker)) {
			// La capa se liberó, o los marcadores cambiaron, mientras se resolvía la suelta
		} else if (CheckUtils.IsNull(hit)) {
			this.applyMarkers();
		} else {
			this.OnMarkerMoved?.(marker.Id, hit);
		}
	}

	/** Termina el arrastre de un marcador, si lo hay, y deja de escuchar al puntero fuera del visor. */
	private endMarkerDrag(): void {
		this._MarkerDrag = null;
		window.removeEventListener('pointercancel', this._OnWindowPointerCancel);
		window.removeEventListener('pointermove', this._OnWindowPointerMove);
		window.removeEventListener('pointerup', this._OnWindowPointerUp);
	}

	/**
	 * Busca un marcador por su identificador.
	 * @param markerId Identificador del marcador.
	 * @returns La posición del marcador en la lista de marcadores, o -1 si ya no está.
	 */
	private findMarkerIndex(markerId: string): number {
		return this._Markers.findIndex((marker: BimViewerMarker): boolean => marker.Id === markerId);
	}

	/**
	 * Busca la posición, en una lista de figuras de marcadores o de grupos, de la que está bajo el puntero. Solo cuenta el círculo
	 * del icono, no el espacio del título, y se ignoran las figuras ocultas.
	 * @param sprites Figuras entre las que buscar.
	 * @param clientX Posición horizontal del puntero en la ventana.
	 * @param clientY Posición vertical del puntero en la ventana.
	 * @returns La posición de la figura en la lista, o -1 si no hay ninguna bajo el puntero.
	 */
	private findSpriteAt(sprites: THREE.Sprite[], clientX: number, clientY: number): number {
		let result: number = -1;

		if (!CheckUtils.IsNull(this._World) && !CheckUtils.IsNull(this._Canvas) && sprites.length > 0) {
			const rect: DOMRect = this._Canvas.getBoundingClientRect();
			const maxDistance: number = BimViewerMarkerLayer._MARKER_HIT_RADIUS / BimViewerMarkerPainter.TEXTURE_SIZE;

			// Se reutilizan el rayo y el puntero para no crear objetos nuevos con cada movimiento del puntero
			this._Pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
			this._Raycaster.setFromCamera(this._Pointer, this._World.camera.three);

			for (const intersection of this._Raycaster.intersectObjects(sprites)) {
				const sprite: THREE.Sprite = intersection.object as THREE.Sprite;

				if (result < 0 && sprite.visible && !CheckUtils.IsUndefined(intersection.uv)) {
					if (
						BimViewerMarkerLayer.IsInsideMarkerCircle(
							intersection.uv.x,
							intersection.uv.y,
							sprite.center.x,
							sprite.center.y,
							sprite.scale.x / sprite.scale.y,
							maxDistance
						)
					) {
						result = sprites.indexOf(sprite);
					} else {
						// El puntero cae fuera del círculo
					}
				} else {
					// Ya se encontró una, o esta figura está oculta
				}
			}
		} else {
			// No hay escena, o no hay figuras
		}

		return result;
	}

	/**
	 * Acerca la cámara a los marcadores de un grupo.
	 * @param groupIndex Posición del grupo en la lista de grupos pintados.
	 */
	private focusGroup(groupIndex: number): void {
		const members: number[] | undefined = this._GroupMembers[groupIndex];

		if (!CheckUtils.IsNull(this._World) && !CheckUtils.IsUndefined(members)) {
			const box: THREE.Box3 = new THREE.Box3();

			for (const index of members) {
				const position: BimViewerPoint = this._Markers[index].Position;

				box.expandByPoint(new THREE.Vector3(position.X, position.Y, position.Z));
			}

			// Se encuadra la esfera que envuelve al grupo, y no su caja: con la caja, mirando a lo largo de un grupo alargado la
			// cámara se quedaría pegada a él
			const sphere: THREE.Sphere = box.getBoundingSphere(new THREE.Sphere());

			sphere.radius += BimViewerMarkerLayer._MARKER_GROUP_FIT_MARGIN;
			this._World.camera.controls.fitToSphere(sphere, true).catch((error: Error): void => {
				console.warn(`BimViewerMarkerLayer.focusGroup() => no se ha podido acercar la cámara al grupo: ${error.message}`);
			});
		} else {
			// No hay escena o el grupo ya no existe
		}
	}

	/**
	 * Devuelve la imagen de un grupo, creándola la primera vez que se pide un número de marcadores.
	 * @param count Número de marcadores del grupo.
	 */
	private getGroupTexture(count: number): THREE.CanvasTexture {
		let result: THREE.CanvasTexture | undefined = this._GroupTextures.get(count);

		if (CheckUtils.IsUndefined(result)) {
			result = new THREE.CanvasTexture(BimViewerMarkerPainter.CreateGroupCanvas(count));
			this._GroupTextures.set(count, result);
		} else {
			// La imagen ya estaba creada
		}

		return result;
	}

	/**
	 * Calcula la opacidad con la que se pinta un marcador: la suya, atenuada si lo pide y el puntero no está encima de él. El
	 * marcador seleccionado no se atenúa.
	 * @param marker Marcador a pintar.
	 */
	private getMarkerOpacity(marker: BimViewerMarker): number {
		const isDimmed: boolean = marker.DimWhenIdle && marker.Id !== this._HoveredMarkerId && marker.Id !== this._SelectedMarkerId;

		return isDimmed ? marker.Opacity * BimViewerMarkerLayer._MARKER_DIM_FACTOR : marker.Opacity;
	}

	/**
	 * Lleva la figura de un marcador al punto del modelo bajo el puntero, sin tocar el marcador en sí.
	 * @param index Posición del marcador en la lista de marcadores.
	 * @param clientX Posición horizontal del puntero en la ventana.
	 * @param clientY Posición vertical del puntero en la ventana.
	 * @param withGuid `true` para que lo alcanzado traiga el identificador global del elemento.
	 * @returns Lo alcanzado bajo el puntero, o `null` si no cae sobre el modelo.
	 */
	private async moveDraggedMarker(
		index: number,
		clientX: number,
		clientY: number,
		withGuid: boolean = false
	): Promise<BimViewerHit | null> {
		const hit: BimViewerHit | null = CheckUtils.IsNull(this._RaycastModel)
			? null
			: await this._RaycastModel(clientX, clientY, withGuid);
		const sprite: THREE.Sprite | undefined = this._MarkerSprites[index];

		if (!CheckUtils.IsNull(hit) && !CheckUtils.IsUndefined(sprite)) {
			sprite.position.set(hit.Point.X, hit.Point.Y, hit.Point.Z);
		} else {
			// El puntero no está sobre el modelo, o los marcadores se repintaron mientras tanto
		}

		return hit;
	}

	/**
	 * Coloca la figura de un marcador en su posición y con su tamaño. Con el título a la derecha la figura es el doble de ancha y
	 * se ancla en el centro del círculo, para que este quede en la posición del marcador.
	 * @param sprite Figura del marcador.
	 * @param marker Marcador.
	 */
	private placeMarkerSprite(sprite: THREE.Sprite, marker: BimViewerMarker): void {
		const scale: number = BimViewerMarkerLayer._MARKER_SIZE * marker.Size;

		sprite.position.set(marker.Position.X, marker.Position.Y, marker.Position.Z);

		if (marker.LabelPosition === BimViewerMarkerLabelPosition.RIGHT) {
			sprite.scale.set(scale * BimViewerMarkerPainter.LABEL_RIGHT_WIDTH_FACTOR, scale, 1);
			sprite.center.set(0.5 / BimViewerMarkerPainter.LABEL_RIGHT_WIDTH_FACTOR, 0.5);
		} else {
			sprite.scale.set(scale, scale, 1);
			sprite.center.set(0.5, 0.5);
		}
	}

	/** Recalcula la opacidad de todas las figuras de marcadores, sin volver a crearlas. */
	private refreshMarkerOpacity(): void {
		for (let index: number = 0; index < this._MarkerSprites.length; ++index) {
			const marker: BimViewerMarker | undefined = this._Markers[index];

			if (CheckUtils.IsUndefined(marker)) {
				// Las figuras se están repintando: se calculará al crearlas
			} else {
				this._MarkerSprites[index].material.opacity = this.getMarkerOpacity(marker);
			}
		}
	}

	/**
	 * Anota el marcador que tiene el puntero encima, atenúa o recupera los marcadores que lo piden y avisa del cambio.
	 * @param markerId Identificador del marcador bajo el puntero. Con `null`, no hay ninguno.
	 * @param clientX Posición horizontal del puntero en la ventana.
	 * @param clientY Posición vertical del puntero en la ventana.
	 */
	private setHoveredMarker(markerId: string | null, clientX: number, clientY: number): void {
		if (markerId === this._HoveredMarkerId) {
			// El marcador bajo el puntero no ha cambiado
		} else {
			const rect: DOMRect | null = CheckUtils.IsNull(this._Container) ? null : this._Container.getBoundingClientRect();

			this._HoveredMarkerId = markerId;
			this.refreshMarkerOpacity();
			// La posición se da relativa al visor, que es lo que necesita quien coloque algo sobre él
			this.OnMarkerHovered?.(
				markerId,
				CheckUtils.IsNull(rect) ? clientX : clientX - rect.left,
				CheckUtils.IsNull(rect) ? clientY : clientY - rect.top
			);
		}
	}

	/** Reagrupa los marcadores según la vista actual de la cámara. Solo repinta si los grupos han cambiado. */
	private updateMarkerGroups(): void {
		if (this._Destroyed || CheckUtils.IsNull(this._World)) {
			// La capa ya no existe o aún no hay escena
		} else {
			const groups: number[][] = this.computeMarkerGroups();
			const signature: string = BimViewerMarkerLayer.GetGroupSignature(groups);

			if (signature === this._GroupSignature) {
				// Los grupos son los mismos: no hay nada que repintar
			} else {
				this._GroupSignature = signature;
				this.applyMarkerGroups(groups);
			}
		}
	}

	//#endregion PRIVATE METHODS
}

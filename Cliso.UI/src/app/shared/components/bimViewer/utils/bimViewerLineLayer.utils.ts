import * as OBC from '@thatopen/components';
import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

import {
	BIM_VIEWER_CLICK_MAX_MOVEMENT_PX,
	BimViewerLayerContext,
	IBimViewerLayer
} from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerLine } from 'src/app/shared/components/bimViewer/models/bimViewerLine.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerScreenLine } from 'src/app/shared/components/bimViewer/models/bimViewerScreenLine.models';
import { BimViewerScreenPoint } from 'src/app/shared/components/bimViewer/models/bimViewerScreenPoint.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/**
 * Capa del visor que pinta líneas quebradas (con sus puntos) sobre el modelo y avisa de cuál se pulsa. No sabe qué representa
 * cada línea: solo las pinta tal y como llegan con `SetLines`.
 */
export class BimViewerLineLayer implements IBimViewerLayer {
	//#region PRIVATE CONSTANTS

	/** Grosor extra, en píxeles, de la línea seleccionada. */
	private static readonly _SELECTED_EXTRA_WIDTH: number = 2;

	/** Distancia máxima, en píxeles, entre un clic y una línea para contarlo como pulsación sobre ella. */
	private static readonly _CLICK_TOLERANCE_PX: number = 8;

	/** Orden de pintado de las líneas que se ven a través del modelo: después de todo lo demás. */
	private static readonly _RENDER_ORDER: number = 999;

	/** Lado, en píxeles, del dibujo del punto redondo. */
	private static readonly _POINT_TEXTURE_SIZE: number = 64;

	/** Tamaño, en píxeles, de un punto de una línea no seleccionada. */
	private static readonly _POINT_SIZE: number = 6;

	/** Tamaño, en píxeles, de un punto de la línea seleccionada. */
	private static readonly _SELECTED_POINT_SIZE: number = 11;

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Se llama con el identificador de la línea que se pulsa. */
	public OnLineClicked: ((lineId: string) => void) | null = null;

	//#endregion PUBLIC PROPERTIES

	//#region PRIVATE PROPERTIES

	/** Contexto con el que se unió la capa al visor. Es `null` hasta que se une. */
	private _Context: BimViewerLayerContext | null = null;

	/** Dibujo del punto redondo, compartido por todos los puntos. Es `null` hasta que se crea. */
	private _DotTexture: THREE.CanvasTexture | null = null;

	/** Objeto con todo lo que pinta la capa. */
	private readonly _Group: THREE.Group = new THREE.Group();

	/** Líneas que se pintan. Se guardan por si llegan antes de que la capa esté unida al visor. */
	private _Lines: BimViewerLine[] = [];

	/** Materiales de línea creados, para ajustar su resolución y liberarlos. */
	private _LineMaterials: LineMaterial[] = [];

	/** Resumen de cómo se ven las líneas pintadas: si no cambia, no hace falta volver a crearlas. Es `null` si no hay ninguno. */
	private _LinesSignature: string | null = null;

	/** Guarda dónde se pulsó. */
	private readonly _OnPointerDown: (event: PointerEvent) => void = (event: PointerEvent): void => {
		this._PointerDownPosition = event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
	};

	/** Si el puntero casi no se ha movido desde que se pulsó, es un clic: se avisa de la línea pulsada, si la hay. */
	private readonly _OnPointerUp: (event: PointerEvent) => void = (event: PointerEvent): void => {
		const downPosition: { x: number; y: number } | null = this._PointerDownPosition;

		this._PointerDownPosition = null;

		if (!CheckUtils.IsNull(downPosition) && event.button === 0) {
			const movement: number = Math.hypot(event.clientX - downPosition.x, event.clientY - downPosition.y);

			if (movement <= BIM_VIEWER_CLICK_MAX_MOVEMENT_PX) {
				this.notifyClick(event.clientX, event.clientY);
			} else {
				// Es un arrastre de cámara, no un clic
			}
		} else {
			// No es un clic con el botón principal
		}
	};

	/** Posición en la que se pulsó el puntero. Es `null` si no hay una pulsación en curso. */
	private _PointerDownPosition: { x: number; y: number } | null = null;

	/** Observa el tamaño del contenedor para ajustar la resolución de las líneas. Es `null` si no se observa. */
	private _ResizeObserver: ResizeObserver | null = null;

	/** Tamaño del visor, reutilizado en cada ajuste de resolución para no crear uno nuevo cada vez. */
	private readonly _Size: THREE.Vector2 = new THREE.Vector2();

	//#endregion PRIVATE PROPERTIES

	//#region PUBLIC METHODS

	public Attach(context: BimViewerLayerContext): void {
		this._Context = context;
		context.World.scene.three.add(this._Group);
		context.Canvas.addEventListener('pointerdown', this._OnPointerDown);
		context.Canvas.addEventListener('pointerup', this._OnPointerUp);
		this._ResizeObserver = new ResizeObserver((): void => this.updateResolution());
		this._ResizeObserver.observe(context.Container);
		this.rebuild();
	}

	public Dispose(): void {
		if (!CheckUtils.IsNull(this._Context)) {
			this._Context.Canvas.removeEventListener('pointerdown', this._OnPointerDown);
			this._Context.Canvas.removeEventListener('pointerup', this._OnPointerUp);
			this._Context.World.scene.three.remove(this._Group);
		} else {
			// La capa no llegó a unirse al visor
		}

		this._ResizeObserver?.disconnect();
		this._ResizeObserver = null;
		this.clear();
		this._DotTexture?.dispose();
		this._DotTexture = null;
		this._LinesSignature = null;
		this._Context = null;
		this.OnLineClicked = null;
	}

	public OnCameraUpdated(): void {
		this.updateResolution();
	}

	/**
	 * Pone las líneas que se pintan, sustituyendo las anteriores. Solo se vuelven a crear las figuras si ha cambiado cómo se ven.
	 * @param lines Líneas a pintar.
	 */
	public SetLines(lines: BimViewerLine[]): void {
		const signature: string = BimViewerLineLayer.GetSignature(lines);
		const hasChanged: boolean = signature !== this._LinesSignature;

		this._Lines = lines;
		this._LinesSignature = signature;

		if (hasChanged) {
			this.rebuild();
		} else {
			// Se ven igual que las que ya están pintadas
		}
	}

	//#endregion PUBLIC METHODS

	//#region PUBLIC STATIC METHODS

	/**
	 * Calcula la distancia de un punto a un segmento.
	 * @param px Coordenada X del punto.
	 * @param py Coordenada Y del punto.
	 * @param ax Coordenada X del primer extremo del segmento.
	 * @param ay Coordenada Y del primer extremo del segmento.
	 * @param bx Coordenada X del segundo extremo del segmento.
	 * @param by Coordenada Y del segundo extremo del segmento.
	 * @returns La distancia al punto más cercano del segmento.
	 */
	public static GetDistanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
		const dx: number = bx - ax;
		const dy: number = by - ay;
		const lengthSquared: number = dx * dx + dy * dy;
		let ratio: number = 0;

		if (lengthSquared > 0) {
			// Proyección del punto sobre el segmento, limitada a sus extremos
			ratio = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
		} else {
			// El segmento es un punto: la distancia es la del primer extremo
		}

		return Math.hypot(px - (ax + ratio * dx), py - (ay + ratio * dy));
	}

	/**
	 * Resume cómo se ven las líneas: dos listas con el mismo resumen se pintan igual.
	 * @param lines Líneas a resumir.
	 * @returns El resumen.
	 */
	public static GetSignature(lines: BimViewerLine[]): string {
		return lines
			.map((line: BimViewerLine): string => {
				const points: string = line.Points.map((point: BimViewerPoint): string => `${point.X},${point.Y},${point.Z}`).join(' ');

				return `${line.Id}|${line.Color}|${line.Width}|${line.Opacity}|${line.VisibleThroughModel}|${line.IsSelected}|${points}`;
			})
			.join(';');
	}

	/**
	 * Proyecta las líneas a la pantalla para buscar cuál se pulsa. Una línea invisible no se puede pulsar, y una línea se parte donde
	 * un punto queda detrás de la cámara: ese tramo no se ve, así que tampoco se puede pulsar.
	 * @param lines Líneas a proyectar.
	 * @param project Lleva un punto del mundo a la pantalla. Devuelve `null` si el punto queda detrás de la cámara.
	 * @returns Los tramos de línea visibles en pantalla, cada uno con el identificador de su línea.
	 */
	public static ToScreenLines(
		lines: BimViewerLine[],
		project: (point: BimViewerPoint) => BimViewerScreenPoint | null
	): BimViewerScreenLine[] {
		const result: BimViewerScreenLine[] = [];

		lines.forEach((line: BimViewerLine): void => {
			if (line.Opacity > 0) {
				let run: BimViewerScreenPoint[] = [];

				line.Points.forEach((point: BimViewerPoint): void => {
					const projected: BimViewerScreenPoint | null = project(point);

					if (!CheckUtils.IsNull(projected)) {
						run.push(projected);
					} else {
						// El punto queda detrás de la cámara: corta el tramo
						if (run.length >= 2) {
							result.push(new BimViewerScreenLine(line.Id, run));
						} else {
							// Un solo punto no forma un tramo
						}

						run = [];
					}
				});

				if (run.length >= 2) {
					result.push(new BimViewerScreenLine(line.Id, run));
				} else {
					// Un solo punto no forma un tramo
				}
			} else {
				// Una línea invisible no se puede pulsar
			}
		});

		return result;
	}

	/**
	 * Busca la línea más cercana a un punto de la pantalla.
	 * @param lines Líneas ya proyectadas a la pantalla. Si dos están igual de cerca, gana la última (la pintada encima).
	 * @param x Coordenada X del punto.
	 * @param y Coordenada Y del punto.
	 * @param tolerance Distancia máxima a la que una línea cuenta como pulsada.
	 * @returns El identificador de la línea, o `null` si ninguna está a esa distancia.
	 */
	public static FindNearestLine(lines: BimViewerScreenLine[], x: number, y: number, tolerance: number): string | null {
		let result: string | null = null;
		let best: number = tolerance;

		lines.forEach((line: BimViewerScreenLine): void => {
			for (let index: number = 0; index < line.Points.length - 1; index++) {
				const first: BimViewerScreenPoint = line.Points[index];
				const second: BimViewerScreenPoint = line.Points[index + 1];
				const distance: number = BimViewerLineLayer.GetDistanceToSegment(x, y, first.X, first.Y, second.X, second.Y);

				if (distance <= best) {
					best = distance;
					result = line.Id;
				} else {
					// Esta línea queda más lejos que la mejor encontrada
				}
			}
		});

		return result;
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PRIVATE METHODS

	/** Quita de la escena todo lo pintado y libera sus recursos. */
	private clear(): void {
		this._Group.children.slice().forEach((child: THREE.Object3D): void => {
			this._Group.remove(child);

			if (child instanceof Line2) {
				child.geometry.dispose();
			} else if (child instanceof THREE.Points) {
				child.geometry.dispose();
				(child.material as THREE.Material).dispose();
			} else {
				// No hay otros objetos en el grupo
			}
		});
		this._LineMaterials.forEach((material: LineMaterial): void => material.dispose());
		this._LineMaterials = [];
	}

	/** Crea el dibujo del punto redondo la primera vez que hace falta. */
	private getDotTexture(): THREE.CanvasTexture {
		if (CheckUtils.IsNull(this._DotTexture)) {
			const size: number = BimViewerLineLayer._POINT_TEXTURE_SIZE;
			const canvas: HTMLCanvasElement = document.createElement('canvas');

			canvas.width = size;
			canvas.height = size;

			const context: CanvasRenderingContext2D | null = canvas.getContext('2d');

			if (!CheckUtils.IsNull(context)) {
				context.fillStyle = '#ffffff';
				context.beginPath();
				context.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
				context.fill();
			} else {
				// Sin contexto 2D los puntos se pintan como cuadrados
			}

			this._DotTexture = new THREE.CanvasTexture(canvas);
		} else {
			// El dibujo ya está creado
		}

		return this._DotTexture;
	}

	/**
	 * Avisa de la línea que hay bajo un clic, si la hay.
	 * @param clientX Coordenada X del clic, en la ventana.
	 * @param clientY Coordenada Y del clic, en la ventana.
	 */
	private notifyClick(clientX: number, clientY: number): void {
		if (!CheckUtils.IsNull(this._Context) && !CheckUtils.IsNull(this.OnLineClicked)) {
			const rect: DOMRect = this._Context.Canvas.getBoundingClientRect();
			const camera: THREE.Camera = this._Context.World.camera.three;
			const screenLines: BimViewerScreenLine[] = BimViewerLineLayer.ToScreenLines(
				this._Lines,
				(point: BimViewerPoint): BimViewerScreenPoint | null => {
					const projected: THREE.Vector3 = new THREE.Vector3(point.X, point.Y, point.Z).project(camera);
					// Tras proyectar, un punto delante de la cámara queda entre -1 y 1 en profundidad
					const isInFront: boolean = projected.z >= -1 && projected.z <= 1;

					return isInFront
						? new BimViewerScreenPoint(
								rect.left + ((projected.x + 1) / 2) * rect.width,
								rect.top + ((1 - projected.y) / 2) * rect.height
							)
						: null;
				}
			);
			const found: string | null = BimViewerLineLayer.FindNearestLine(
				screenLines,
				clientX,
				clientY,
				BimViewerLineLayer._CLICK_TOLERANCE_PX
			);

			if (!CheckUtils.IsNull(found)) {
				this.OnLineClicked(found);
			} else {
				// El clic no cae sobre ninguna línea
			}
		} else {
			// La capa no está unida al visor o nadie escucha los clics
		}
	}

	/** Vuelve a crear todo lo pintado a partir de las líneas. No hace nada mientras la capa no esté unida al visor. */
	private rebuild(): void {
		this.clear();

		if (!CheckUtils.IsNull(this._Context)) {
			this._Lines.forEach((line: BimViewerLine): void => {
				if (line.Points.length >= 2 && line.Opacity > 0) {
					this.addLine(line);
				} else {
					// Una línea sin al menos dos puntos, o invisible, no se pinta
				}
			});
			this.updateResolution();
		} else {
			// Se pintará al unir la capa al visor
		}
	}

	/**
	 * Crea los objetos de una línea (el trazo y sus puntos) y los añade al grupo.
	 * @param line Línea a pintar.
	 */
	private addLine(line: BimViewerLine): void {
		const positions: number[] = [];

		line.Points.forEach((point: BimViewerPoint): void => {
			positions.push(point.X, point.Y, point.Z);
		});

		const geometry: LineGeometry = new LineGeometry();

		geometry.setPositions(positions);

		const material: LineMaterial = new LineMaterial({
			color: new THREE.Color(line.Color).getHex(),
			depthTest: !line.VisibleThroughModel,
			linewidth: line.Width + (line.IsSelected ? BimViewerLineLayer._SELECTED_EXTRA_WIDTH : 0),
			opacity: line.Opacity,
			transparent: true
		});
		const stroke: Line2 = new Line2(geometry, material);

		stroke.renderOrder = BimViewerLineLayer._RENDER_ORDER;
		this._LineMaterials.push(material);
		this._Group.add(stroke);

		const pointsGeometry: THREE.BufferGeometry = new THREE.BufferGeometry();

		pointsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

		const pointsMaterial: THREE.PointsMaterial = new THREE.PointsMaterial({
			alphaTest: 0.5,
			color: new THREE.Color(line.Color),
			depthTest: !line.VisibleThroughModel,
			map: this.getDotTexture(),
			opacity: line.Opacity,
			size: line.IsSelected ? BimViewerLineLayer._SELECTED_POINT_SIZE : BimViewerLineLayer._POINT_SIZE,
			sizeAttenuation: false,
			transparent: true
		});
		const points: THREE.Points = new THREE.Points(pointsGeometry, pointsMaterial);

		points.renderOrder = BimViewerLineLayer._RENDER_ORDER;
		this._Group.add(points);
	}

	/** Ajusta la resolución de los materiales de línea al tamaño actual del visor, de la que depende su grosor. */
	private updateResolution(): void {
		const renderer: OBC.SimpleRenderer | null = CheckUtils.IsNull(this._Context) ? null : this._Context.World.renderer;

		if (!CheckUtils.IsNull(renderer)) {
			renderer.three.getSize(this._Size);

			this._LineMaterials.forEach((material: LineMaterial): void => {
				material.resolution.set(this._Size.x, this._Size.y);
			});
		} else {
			// La capa no está unida al visor o aún no tiene renderer
		}
	}

	//#endregion PRIVATE METHODS
}

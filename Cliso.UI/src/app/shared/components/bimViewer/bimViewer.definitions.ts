import * as OBC from '@thatopen/components';

import { BimViewerElement } from 'src/app/shared/components/bimViewer/models/bimViewerElement.models';
import { BimViewerHighlight } from 'src/app/shared/components/bimViewer/models/bimViewerHighlight.models';
import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerView } from 'src/app/shared/components/bimViewer/models/bimViewerView.models';

//#region ENUMS

/** Estado de la carga del modelo en el visor. */
enum BimViewerLoadState {
	EMPTY = 'EMPTY',
	ERROR = 'ERROR',
	PROCESSING = 'PROCESSING',
	READY = 'READY'
}

/** Iconos con los que se pinta un marcador. */
enum BimViewerMarkerIcon {
	CHECK = 'CHECK',
	FLAG = 'FLAG',
	INFO = 'INFO',
	PIN = 'PIN',
	WARNING = 'WARNING'
}

/** Dónde se escribe el título de un marcador respecto a su icono. */
enum BimViewerMarkerLabelPosition {
	ABOVE = 'ABOVE',
	BELOW = 'BELOW',
	HIDDEN = 'HIDDEN',
	RIGHT = 'RIGHT'
}

/** Dónde se abre el enlace de un marcador. */
enum BimViewerMarkerLinkTarget {
	CURRENT_TAB = 'CURRENT_TAB',
	NEW_WINDOW = 'NEW_WINDOW'
}

//#endregion ENUMS

//#region TYPES

/** Mundo 3D de ThatOpen con el que trabaja el visor: escena, cámara y renderer. */
type BimViewerWorld = OBC.SimpleWorld<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>;

/** Lo que el visor entrega a una capa al añadirla: el mundo 3D, el lienzo y su contenedor, y cómo buscar el modelo bajo el puntero. */
type BimViewerLayerContext = {
	Canvas: HTMLCanvasElement;
	Container: HTMLElement;
	Raycast: (clientX: number, clientY: number, withGuid: boolean) => Promise<BimViewerHit | null>;
	World: BimViewerWorld;
};

//#endregion TYPES

//#region INTERFACES

/**
 * Capa que pinta algo propio sobre el modelo (líneas, por ejemplo). El visor solo la conoce por este contrato: la une al mundo 3D,
 * le avisa de los cambios de cámara y la libera con él.
 */
interface IBimViewerLayer {
	/**
	 * Une la capa al mundo 3D del visor. Se llama una sola vez, cuando el mundo ya existe.
	 * @param context Mundo, lienzo y utilidades del visor.
	 */
	Attach(context: BimViewerLayerContext): void;

	/** Quita de la escena lo que la capa pintó y suelta sus recursos. */
	Dispose(): void;

	/** Avisa de que la cámara se ha movido. */
	OnCameraUpdated(): void;
}

/** Contrato con el que el visor 3D deja operar desde fuera: quien lo recibe al estar listo el visor puede pedirle acciones. */
interface IBimViewerAccess {
	/**
	 * Añade una capa al visor. Si el mundo 3D aún no existe, la une en cuanto exista.
	 * @param layer Capa a añadir.
	 */
	AddLayer(layer: IBimViewerLayer): void;

	/**
	 * Lleva la vista a un punto del modelo: la cámara se centra en él sin cambiar desde dónde mira ni a qué distancia.
	 * @param point Punto en coordenadas del mundo.
	 */
	FocusPoint(point: BimViewerPoint): Promise<void>;

	/**
	 * Lee la vista actual de la cámara.
	 * @returns La vista, o `null` si no hay modelo cargado.
	 */
	GetCurrentView(): BimViewerView | null;

	/**
	 * Calcula el centro de un elemento del modelo. Si hay una carga en curso, espera a que termine.
	 * @param localId Identificador local del elemento dentro del modelo.
	 * @returns El centro del elemento en coordenadas del mundo, o `null` si no hay modelo cargado o el elemento no tiene geometría.
	 */
	GetElementCenter(localId: number): Promise<BimViewerPoint | null>;

	/**
	 * Lista los elementos con geometría del modelo. Si hay una carga en curso, espera a que termine.
	 * @returns Los elementos. Vacío si no hay modelo cargado.
	 */
	GetElements(): Promise<BimViewerElement[]>;

	/**
	 * Quita una capa del visor y la libera.
	 * @param layer Capa a quitar.
	 */
	RemoveLayer(layer: IBimViewerLayer): void;

	/** Devuelve la cámara a la vista por defecto: la recibida en `DefaultView` o, sin ella, la del encuadre del modelo. */
	ResetView(): Promise<void>;

	/**
	 * Pone el modelo IFC que se muestra, sustituyendo el anterior. Termina cuando el modelo está cargado; si otra carga posterior
	 * la supera, termina sin más, y si falla, el visor queda en estado de error y se lanza el fallo.
	 * @param content Contenido del fichero IFC. Con `null`, el visor queda vacío.
	 * @param initialView Vista en la que se coloca la cámara al terminar de cargar. Con `null` se queda en la vista por defecto.
	 */
	SetContent(content: Blob | null, initialView: BimViewerView | null): Promise<void>;

	/**
	 * Pone un resaltado de selección: mientras lo haya, es el único que se ve, por encima de los recibidos en `Highlights`.
	 * @param highlight Elementos a resaltar y su color. Con `null`, vuelven a verse los recibidos en `Highlights`.
	 */
	SetSelectionHighlight(highlight: BimViewerHighlight | null): void;
}

//#endregion INTERFACES

//#region CONSTANTS

/** Desplazamiento máximo (en píxeles) del puntero entre pulsar y soltar para contarlo como clic y no como arrastre. */
const BIM_VIEWER_CLICK_MAX_MOVEMENT_PX: number = 4;

/** Carpeta, relativa a la base de la página, donde se sirven `web-ifc.wasm` y el worker de Fragments. */
const BIM_VIEWER_DEFAULT_ASSETS_FOLDER: string = 'thatopen/';

/** Nombre del fichero del worker de Fragments dentro de la carpeta de recursos. */
const BIM_VIEWER_WORKER_FILE: string = 'worker.mjs';

//#endregion CONSTANTS

export {
	BIM_VIEWER_CLICK_MAX_MOVEMENT_PX,
	BIM_VIEWER_DEFAULT_ASSETS_FOLDER,
	BIM_VIEWER_WORKER_FILE,
	BimViewerLoadState,
	BimViewerMarkerIcon,
	BimViewerMarkerLabelPosition,
	BimViewerMarkerLinkTarget,
	type BimViewerLayerContext,
	type BimViewerWorld,
	type IBimViewerAccess,
	type IBimViewerLayer
};

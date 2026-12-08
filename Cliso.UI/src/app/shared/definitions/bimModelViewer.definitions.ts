import { VisualizationPieceTooltip } from 'src/app/shared/definitions/visualization.definitions';
import { BimModel } from 'src/app/shared/models/bimModel/bimModel.models';
import { BimModelViewerConfiguration } from 'src/app/shared/models/bimModelViewer/bimModelViewerConfiguration.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';

//#region ENUMS

/** Estado de la descarga de un modelo: en curso, detenida (cancelada) o fallida. Con él el panel de descarga sabe qué y cómo mostrar. */
enum BimModelDownloadState {
	ERROR = 'ERROR',
	LOADING = 'LOADING',
	STOPPED = 'STOPPED'
}

/** Identificadores de los botones de la barra de herramientas del visor de modelos. */
enum BimModelViewerToolbarItemId {
	GRID = 'GRID',
	HIGHLIGHT = 'HIGHLIGHT',
	PANEL = 'PANEL',
	RESET_VIEW = 'RESET_VIEW',
	SET_DEFAULT_VIEW = 'SET_DEFAULT_VIEW'
}

//#endregion ENUMS

//#region TYPES

/**
 * Botón de la barra de herramientas del visor de modelos. `IsActive` es `null` si no es de dos estados; si lo es, dice si
 * está pulsado. `IsDisabled` indica si el botón no se puede pulsar.
 */
type BimModelViewerToolbarItem = {
	IconUrl: string;
	Id: BimModelViewerToolbarItemId;
	IsActive: boolean | null;
	IsDisabled: boolean;
	Text: string;
};

/** Valores del menú de estilos de la barra de herramientas: colores en hexadecimal y tamaños de las cuadrículas de la rejilla. */
type BimModelViewerToolbarStyle = {
	BackgroundColor: string;
	GridColor: string;
	GridPrimarySize: number;
	GridSecondarySize: number;
	HighlightColor: string;
};

//#endregion TYPES

//#region INTERFACES

/** Contrato con el que la información emergente de un marcador deja operar desde fuera. Se recibe en `compiled`. */
interface IBimMarkerTooltipAccess {
	/** Oculta la información pasado un momento, para dar tiempo a llevar el puntero hasta ella. */
	Hide(): void;

	/**
	 * Muestra la información de una pieza junto al puntero.
	 * @param tooltip Lo que se cuenta de la pieza bajo el puntero.
	 * @param x Posición horizontal del puntero, relativa a la zona sobre la que se coloca.
	 * @param y Posición vertical del puntero, relativa a la zona sobre la que se coloca.
	 */
	Show(tooltip: VisualizationPieceTooltip, x: number, y: number): void;
}

/**
 * Contrato con el que el espacio de trabajo del modelo deja operar desde fuera. Se recibe en `compiled`, cuando está listo. Poner
 * otro modelo, otro contenido u otras piezas sustituye a lo anterior y cancela lo que estuviera descargándose: quien lo pide no
 * tiene que recordar qué había antes.
 */
interface IBimModelWorkspaceAccess {
	/** Quita el modelo del visor y cancela lo que estuviera descargándose. No cambia las piezas. */
	ClearModel(): Promise<void>;

	/**
	 * Pone un fichero IFC que no es de ningún modelo guardado (por ejemplo, el que se acaba de elegir). No cambia las piezas.
	 * @param content Contenido del fichero IFC.
	 * @param configuration Aspecto y vistas con los que se muestra.
	 */
	SetContent(content: Blob, configuration: BimModelViewerConfiguration): Promise<void>;

	/**
	 * Pone un modelo guardado: lo descarga y lo muestra, con su panel de descarga. Si ya es el que está puesto, no se vuelve a
	 * descargar ni se pierde la cámara. Termina al acabar la descarga y la carga en el visor; si se pone otro antes, termina sin
	 * más. No cambia las piezas.
	 * @param model Modelo que se muestra.
	 * @param configuration Aspecto y vistas con los que se muestra. Si el modelo ya estaba puesto, no se tiene en cuenta.
	 */
	SetModel(model: BimModel, configuration: BimModelViewerConfiguration): Promise<void>;

	/**
	 * Pone la lista de piezas con la que se trabaja. Se cambia en su sitio (se añaden, quitan y mueven piezas) y se avisa con
	 * `changed`, para que quien la pasa conserve su copia de trabajo. La selección se limpia.
	 * @param pieces Piezas. Con `null` (aún no cargadas) no hay nada que mostrar ni cambiar.
	 */
	SetPieces(pieces: VisualizationPiece[] | null): Promise<void>;
}

//#endregion INTERFACES

//#region CONSTANTS

/** Porcentaje máximo de la descarga de un modelo. */
const BIM_MODEL_VIEWER_MAX_PROGRESS: number = 100;

//#endregion CONSTANTS

export {
	BIM_MODEL_VIEWER_MAX_PROGRESS,
	BimModelDownloadState,
	type BimModelViewerToolbarItem,
	BimModelViewerToolbarItemId,
	type BimModelViewerToolbarStyle,
	type IBimMarkerTooltipAccess,
	type IBimModelWorkspaceAccess
};

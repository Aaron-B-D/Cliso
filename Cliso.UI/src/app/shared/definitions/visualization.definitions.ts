import { IBimViewerAccess } from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerElement } from 'src/app/shared/components/bimViewer/models/bimViewerElement.models';
import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { VisualizationPieceDto } from 'src/app/shared/definitions/dtos.definitions';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { ValidationResult } from 'src/app/validators/common/validationResult/validationResult.models';

//#region ENUMS

/** Iconos de una pieza de marcador. Sus valores son los que usa el API. */
enum VisualizationMarkerIcon {
	CHECK = 'CHECK',
	FLAG = 'FLAG',
	INFO = 'INFO',
	PIN = 'PIN',
	WARNING = 'WARNING'
}

/** Dónde se abre el enlace de una pieza de marcador. Sus valores son los que usa el API. */
enum VisualizationMarkerLinkTarget {
	CURRENT_TAB = 'CURRENT_TAB',
	NEW_WINDOW = 'NEW_WINDOW'
}

/** Dónde se escribe el título de una pieza de marcador respecto a su icono. Sus valores son los que usa el API. */
enum VisualizationMarkerTitlePosition {
	ABOVE = 'ABOVE',
	BELOW = 'BELOW',
	HIDDEN = 'HIDDEN',
	RIGHT = 'RIGHT'
}

/** Tipos de pieza que puede llevar una visualización. Sus valores son los que usa el API. */
enum VisualizationPieceType {
	MARKER = 'MARKER',
	POLYLINE = 'POLYLINE'
}

//#endregion ENUMS

//#region TYPES

/** Ficha de una visualización en una lista, con lo que la plantilla necesita ya calculado. */
type VisualizationListItem = {
	IconText: string;
	IconUrl: string;
	IsSelected: boolean;
	Visualization: Visualization;
};

/** Pieza en la lista, con lo que la plantilla necesita ya calculado. */
type VisualizationPieceListItem = {
	IconText: string;
	IconUrl: string;
	Id: string;
	IsSelected: boolean;
	Name: string;
	TypeName: string;
};

/** Lo que muestra la información emergente al pasar el puntero por una pieza en el visor. */
type VisualizationPieceTooltip = {
	Description: string;
	Link: string;
	LinkTarget: VisualizationMarkerLinkTarget;
	Title: string;
};

/**
 * Cómo se presenta al usuario un tipo de pieza (su nombre, para qué sirve y su icono), cómo se crea una nueva con el título que
 * se le da por defecto (`hit` es donde se ha hecho clic en el modelo; es `null` si el tipo no se coloca con un clic), la capa
 * que la pinta en el visor, el mapper que la convierte con el API y cómo se valida al guardar (`null` si no tiene reglas propias).
 */
type VisualizationPieceTypeInfo = {
	Create: (hit: BimViewerHit | null, title: string) => VisualizationPiece;
	CreateLayer: () => Promise<IVisualizationPieceLayer>;
	Description: string;
	IconUrl: string;
	IsPlacedByClick: boolean;
	Mapper: IVisualizationPieceMapper;
	Name: string;
	Type: VisualizationPieceType;
	Validate: ((piece: VisualizationPiece) => ValidationResult) | null;
};

//#endregion TYPES

//#region INTERFACES

/**
 * Lo que el espacio de trabajo deja hacer a los paneles de detalle de las piezas con el modelo y con la pieza seleccionada. Cada
 * panel usa solo lo que su tipo de pieza necesita, así que un tipo nuevo no obliga a cambiar los componentes por los que pasa.
 */
interface IVisualizationPieceEditorAccess {
	/**
	 * Lleva la pieza seleccionada al centro de un elemento del modelo y la deja anclada a él.
	 * @param elementId Identificador local del elemento del modelo.
	 */
	AnchorSelectedPiece(elementId: number): Promise<void>;

	/** Devuelve los elementos del modelo que ya se han cargado. Es una lista vacía mientras no se han pedido. */
	GetLoadedModelElements(): BimViewerElement[];

	/** Devuelve los elementos del modelo, pidiéndolos al visor si aún no se han cargado. Solo los pide una vez por modelo. */
	GetModelElements(): Promise<BimViewerElement[]>;

	/**
	 * Activa o desactiva el modo en que cada clic en el modelo se entrega a quien lo pidió, en vez de solo mover el modelo.
	 * @param onPicked Se llama con lo alcanzado en cada clic. Con `null`, se sale del modo.
	 */
	SetPointPicking(onPicked: ((hit: BimViewerHit) => void) | null): void;
}

/** Lo que una capa de pieza avisa al espacio de trabajo de lo que ocurre en el visor con las piezas que pinta. */
interface IVisualizationPieceLayerEvents {
	/**
	 * Avisa de que se ha pulsado una pieza en el visor.
	 * @param localId Identificador local de la pieza.
	 */
	OnPieceClicked(localId: string): void;

	/**
	 * Avisa de que el puntero ha entrado en una pieza o ha salido de ella.
	 * @param localId Identificador local de la pieza bajo el puntero. Es `null` si el puntero ya no está sobre ninguna.
	 * @param x Posición horizontal del puntero, en píxeles, relativa al visor.
	 * @param y Posición vertical del puntero, en píxeles, relativa al visor.
	 */
	OnPieceHovered(localId: string | null, x: number, y: number): void;

	/**
	 * Avisa de que se ha soltado una pieza tras arrastrarla en el visor.
	 * @param localId Identificador local de la pieza movida.
	 * @param hit Punto del modelo y elemento donde se ha soltado.
	 */
	OnPieceMoved(localId: string, hit: BimViewerHit): void;
}

/**
 * Capa que traduce las piezas de un tipo a lo que pinta el visor. Hay una por tipo de pieza: recibe solo las de su tipo y no sabe
 * qué otros tipos existen ni quién le pide pintar.
 */
interface IVisualizationPieceLayer {
	/**
	 * Une la capa al visor.
	 * @param viewer Acceso al visor 3D.
	 * @param events Dónde avisar de lo que ocurre con las piezas en el visor.
	 */
	Attach(viewer: IBimViewerAccess, events: IVisualizationPieceLayerEvents): void;

	/** Quita la capa del visor y suelta sus recursos. */
	Dispose(): void;

	/**
	 * Indica si las piezas se pueden cambiar desde el visor (por ejemplo, arrastrándolas).
	 * @param editable `true` si se pueden cambiar.
	 */
	SetEditable(editable: boolean): void;

	/**
	 * Pone las piezas que se pintan, sustituyendo las anteriores.
	 * @param pieces Piezas del tipo de la capa.
	 * @param selectedLocalId Identificador local de la pieza seleccionada. Es `null` si no hay ninguna (o es de otro tipo).
	 */
	SetPieces(pieces: VisualizationPiece[], selectedLocalId: string | null): void;
}

/**
 * Lo que sabe hacer el mapper de un tipo de pieza: convertirla entre la clase del front y el DTO del API. El catálogo de tipos
 * guarda el mapper de cada tipo con esta forma, así que ni él ni nadie más maneja el DTO.
 */
interface IVisualizationPieceMapper {
	/**
	 * Convierte la pieza del front a la que entiende el API.
	 * @param piece Pieza del front.
	 */
	ToDto(piece: VisualizationPiece): VisualizationPieceDto;

	/**
	 * Convierte la pieza que envía el API a la del front.
	 * @param dto Pieza del API.
	 */
	ToModel(dto: VisualizationPieceDto): VisualizationPiece;
}

//#endregion INTERFACES

//#region CONSTANTS

/** Valor de `depth` para recuperar visualizaciones con sus piezas. */
const VISUALIZATION_DEPTH_WITH_PIECES: number = 1;

/** Valor de `depth` para recuperar visualizaciones sin sus piezas. */
const VISUALIZATION_DEPTH_WITHOUT_PIECES: number = 0;

/** Valor de `force` para borrar una visualización de forma lógica: se conservan sus datos. */
const VISUALIZATION_LOGICAL_DELETE: boolean = false;

//#endregion CONSTANTS

export {
	type IVisualizationPieceEditorAccess,
	type IVisualizationPieceLayer,
	type IVisualizationPieceLayerEvents,
	type IVisualizationPieceMapper,
	type VisualizationListItem,
	type VisualizationPieceListItem,
	type VisualizationPieceTooltip,
	type VisualizationPieceTypeInfo,
	VISUALIZATION_DEPTH_WITH_PIECES,
	VISUALIZATION_DEPTH_WITHOUT_PIECES,
	VISUALIZATION_LOGICAL_DELETE,
	VisualizationMarkerIcon,
	VisualizationMarkerLinkTarget,
	VisualizationMarkerTitlePosition,
	VisualizationPieceType
};

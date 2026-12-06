import { BimViewerElement } from 'src/app/shared/components/bimViewer/models/bimViewerElement.models';
import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { VisualizationPieceDto } from 'src/app/shared/definitions/dtos.definitions';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';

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
	MARKER = 'MARKER'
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

/**
 * Cómo se presenta al usuario un tipo de pieza (su nombre, para qué sirve y su icono) y cómo se crea una nueva donde se
 * hace clic en el modelo, con el título que se le da por defecto, y el mapper que la convierte con el API.
 */
type VisualizationPieceTypeInfo = {
	Create: (hit: BimViewerHit, title: string) => VisualizationPiece;
	Description: string;
	IconUrl: string;
	Mapper: IVisualizationPieceMapper;
	Name: string;
	Type: VisualizationPieceType;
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
	type IVisualizationPieceMapper,
	type VisualizationListItem,
	type VisualizationPieceListItem,
	type VisualizationPieceTypeInfo,
	VISUALIZATION_DEPTH_WITH_PIECES,
	VISUALIZATION_DEPTH_WITHOUT_PIECES,
	VISUALIZATION_LOGICAL_DELETE,
	VisualizationMarkerIcon,
	VisualizationMarkerLinkTarget,
	VisualizationMarkerTitlePosition,
	VisualizationPieceType
};

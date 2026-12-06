import {
	BimViewerMarkerIcon,
	BimViewerMarkerLabelPosition,
	BimViewerMarkerLinkTarget
} from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';

/**
 * Marcador que el visor pinta sobre el modelo: un icono de un color, con un título, en una coordenada del mundo. La
 * descripción y el enlace no los pinta el visor: los lleva para quien muestre la información del marcador.
 */
export class BimViewerMarker {
	//#region PRIVATE CONSTANTS

	/** Color del título por defecto: blanco. */
	private static readonly _DEFAULT_TEXT_COLOR: string = '#FFFFFF';

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Identificador local, dentro del modelo, del elemento al que está anclado el marcador. Es `null` si está libre. */
	public AnchorLocalId: number | null = null;

	/** Color del icono, en hexadecimal. */
	public Color: string;

	/** Descripción del marcador. */
	public Description: string = STRING_UNDEFINED;

	/** Indica si el marcador se atenúa mientras el puntero no está encima de él. */
	public DimWhenIdle: boolean = false;

	/** Indica si, mientras el marcador está seleccionado, se resalta con su color el elemento al que está anclado. */
	public HighlightAnchorWhenSelected: boolean = false;

	/** Icono del marcador. */
	public Icon: BimViewerMarkerIcon;

	/** Identificador con el que el visor avisa de este marcador. Lo elige quien crea el marcador. */
	public Id: string;

	/** Título del marcador. */
	public Label: string;

	/** Dónde se escribe el título respecto al icono. */
	public LabelPosition: BimViewerMarkerLabelPosition = BimViewerMarkerLabelPosition.BELOW;

	/** Enlace asociado al marcador. Vacío si no tiene. */
	public Link: string = STRING_UNDEFINED;

	/** Dónde se abre el enlace. */
	public LinkTarget: BimViewerMarkerLinkTarget = BimViewerMarkerLinkTarget.NEW_WINDOW;

	/** Opacidad del marcador, de 0 (invisible) a 1 (opaco). */
	public Opacity: number = 1;

	/** Coordenada del mundo donde se pinta el marcador. */
	public Position: BimViewerPoint;

	/** Tamaño del marcador, como factor del tamaño normal (1 es el normal). */
	public Size: number;

	/** Color del título, en hexadecimal. */
	public TextColor: string = BimViewerMarker._DEFAULT_TEXT_COLOR;

	/** Indica si el marcador se ve a través del modelo cuando hay elementos delante. */
	public VisibleThroughModel: boolean = true;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param id Identificador con el que el visor avisa de este marcador.
	 * @param position Coordenada del mundo donde se pinta el marcador.
	 * @param color Color del icono, en hexadecimal.
	 * @param icon Icono del marcador.
	 * @param size Tamaño del marcador, como factor del tamaño normal.
	 * @param label Título del marcador.
	 */
	constructor(id: string, position: BimViewerPoint, color: string, icon: BimViewerMarkerIcon, size: number, label: string) {
		this.Color = color;
		this.Icon = icon;
		this.Id = id;
		this.Label = label;
		this.Position = position;
		this.Size = size;
	}

	//#endregion CONSTRUCTOR
}

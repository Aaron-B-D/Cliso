import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';

/** Línea quebrada que el visor pinta sobre el modelo: una serie de puntos unidos en orden. */
export class BimViewerLine {
	//#region PUBLIC PROPERTIES

	/** Color de la línea y de sus puntos, en hexadecimal (`#RRGGBB`). */
	public Color: string;

	/** Identificador de la línea, opaco para el visor: lo elige quien la crea y vuelve en los avisos. */
	public Id: string;

	/** `true` si la línea está seleccionada: se pinta más gruesa y con sus puntos destacados. */
	public IsSelected: boolean = false;

	/** Opacidad de la línea, de 0 (invisible) a 1 (opaca). */
	public Opacity: number = 1;

	/** Puntos de la línea, en el orden en que se unen. */
	public Points: BimViewerPoint[];

	/** `true` si la línea se ve a través del modelo cuando hay elementos del modelo delante. */
	public VisibleThroughModel: boolean = true;

	/** Grosor de la línea, en píxeles. */
	public Width: number;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param id Identificador de la línea.
	 * @param points Puntos de la línea, en el orden en que se unen.
	 * @param color Color, en hexadecimal (`#RRGGBB`).
	 * @param width Grosor, en píxeles.
	 */
	constructor(id: string, points: BimViewerPoint[], color: string, width: number) {
		this.Color = color;
		this.Id = id;
		this.Points = points;
		this.Width = width;
	}

	//#endregion CONSTRUCTOR
}

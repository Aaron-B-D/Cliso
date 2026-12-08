import { ICloneable } from 'src/app/shared/interfaces/cloneable.interface';
import { Color } from 'src/app/shared/models/color/color.models';

/** Apariencia de una pieza que se pinta sobre el modelo BIM: su color, su opacidad y si se ve a través del modelo. */
export class VisualizationPieceAppearance implements ICloneable<VisualizationPieceAppearance> {
	//#region PUBLIC CONSTANTS

	/** Color por defecto de una pieza nueva, en hexadecimal. */
	public static readonly DEFAULT_COLOR: string = '#FF0000';

	/** Opacidad máxima en porcentaje (la opacidad va de 0 a 1). */
	public static readonly MAX_OPACITY_PERCENT: number = 100;

	/** Opacidad mínima en porcentaje. */
	public static readonly MIN_OPACITY_PERCENT: number = 0;

	//#endregion PUBLIC CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Color de la pieza. */
	public Color: Color;

	/** Opacidad de la pieza, de 0 (invisible) a 1 (opaca). */
	public Opacity: number = 1;

	/** Indica si la pieza se ve a través del modelo cuando hay elementos del modelo delante. */
	public VisibleThroughModel: boolean = true;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/** @param color Color de la pieza. */
	constructor(color: Color) {
		this.Color = color;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	/**
	 * Hace una copia de la apariencia para editarla sin tocar la original.
	 * @returns La copia.
	 */
	public Clone(): VisualizationPieceAppearance {
		const copy: VisualizationPieceAppearance = new VisualizationPieceAppearance(new Color(this.Color.HexColor));

		copy.Opacity = this.Opacity;
		copy.VisibleThroughModel = this.VisibleThroughModel;

		return copy;
	}

	//#endregion PUBLIC METHODS
}

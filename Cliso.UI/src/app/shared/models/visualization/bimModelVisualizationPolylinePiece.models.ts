import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { VisualizationPieceTooltip, VisualizationPieceType } from 'src/app/shared/definitions/visualization.definitions';
import { Color } from 'src/app/shared/models/color/color.models';
import { BimModelVisualizationPolylinePoint } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePoint.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/** Pieza de multilínea de una visualización: una serie de puntos del modelo BIM unidos en orden, como un recorrido. */
export class BimModelVisualizationPolylinePiece extends VisualizationPiece {
	//#region PRIVATE CONSTANTS

	/** Color con el que se crea una multilínea nueva. */
	private static readonly _DEFAULT_COLOR: string = '#FF0000';

	/** Grosor con el que se crea una multilínea nueva. */
	private static readonly _DEFAULT_WIDTH: number = 3;

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Color de la línea y de sus puntos. */
	public Color: Color;

	/** Descripción de la multilínea. */
	public Description: string = STRING_UNDEFINED;

	/** Opacidad de la línea, de 0 (invisible) a 1 (opaca). */
	public Opacity: number = 1;

	/** Puntos de la línea, en el orden en que se unen. */
	public Points: BimModelVisualizationPolylinePoint[];

	/** Título de la multilínea. */
	public Title: string;

	/** Indica si la línea se ve a través del modelo cuando hay elementos del modelo delante. */
	public VisibleThroughModel: boolean = true;

	/** Grosor de la línea, en píxeles. */
	public Width: number;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param id Identificador de la pieza.
	 * @param points Puntos de la línea, en el orden en que se unen.
	 * @param color Color de la línea.
	 * @param width Grosor de la línea, en píxeles.
	 * @param title Título de la multilínea.
	 */
	constructor(id: number, points: BimModelVisualizationPolylinePoint[], color: Color, width: number, title: string) {
		super(id, VisualizationPieceType.POLYLINE);

		this.Color = color;
		this.Points = points;
		this.Title = title;
		this.Width = width;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	/** Devuelve el centro de la línea (la media de sus puntos), o `null` si aún no tiene puntos. */
	public GetFocusPoint(): BimViewerPoint | null {
		let result: BimViewerPoint | null = null;

		if (this.Points.length > 0) {
			const count: number = this.Points.length;

			result = new BimViewerPoint(
				this.Points.reduce((sum: number, point: BimViewerPoint): number => sum + point.X, 0) / count,
				this.Points.reduce((sum: number, point: BimViewerPoint): number => sum + point.Y, 0) / count,
				this.Points.reduce((sum: number, point: BimViewerPoint): number => sum + point.Z, 0) / count
			);
		} else {
			// Sin puntos no hay lugar en el modelo
		}

		return result;
	}

	public GetLabel(): string {
		return this.Title;
	}

	public GetTooltip(): VisualizationPieceTooltip | null {
		// La multilínea no muestra información emergente al pasar el puntero
		return null;
	}

	/** Traslada toda la línea para que su centro quede en el punto indicado. Este tipo no se ancla a elementos del modelo. */
	public Move(point: BimViewerPoint): void {
		const center: BimViewerPoint | null = this.GetFocusPoint();

		if (CheckUtils.IsNull(center)) {
			// Sin puntos no hay nada que trasladar
		} else {
			const deltaX: number = point.X - center.X;
			const deltaY: number = point.Y - center.Y;
			const deltaZ: number = point.Z - center.Z;

			this.Points.forEach((item: BimModelVisualizationPolylinePoint): void => {
				item.X += deltaX;
				item.Y += deltaY;
				item.Z += deltaZ;
			});
		}
	}

	//#endregion PUBLIC METHODS

	//#region PUBLIC STATIC METHODS

	/**
	 * Crea una multilínea nueva, sin guardar y sin puntos: se rellena añadiéndole puntos.
	 * @param title Título de la multilínea.
	 * @returns La multilínea.
	 */
	public static CreateEmpty(title: string): BimModelVisualizationPolylinePiece {
		return new BimModelVisualizationPolylinePiece(
			ID_NUMERIC_UNDEFINED,
			[],
			new Color(BimModelVisualizationPolylinePiece._DEFAULT_COLOR),
			BimModelVisualizationPolylinePiece._DEFAULT_WIDTH,
			title
		);
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PROTECTED METHODS

	protected createCopy(): BimModelVisualizationPolylinePiece {
		const copy: BimModelVisualizationPolylinePiece = new BimModelVisualizationPolylinePiece(
			this.Id,
			this.Points.map((point: BimModelVisualizationPolylinePoint): BimModelVisualizationPolylinePoint => point.Clone()),
			new Color(this.Color.HexColor),
			this.Width,
			this.Title
		);

		copy.Description = this.Description;
		copy.Opacity = this.Opacity;
		copy.VisibleThroughModel = this.VisibleThroughModel;

		return copy;
	}

	//#endregion PROTECTED METHODS
}

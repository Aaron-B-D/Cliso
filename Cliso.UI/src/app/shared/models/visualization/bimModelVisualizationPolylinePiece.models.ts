import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { VisualizationPieceTooltip, VisualizationPieceType } from 'src/app/shared/definitions/visualization.definitions';
import { Color } from 'src/app/shared/models/color/color.models';
import { BimModelNamedPoint } from 'src/app/shared/models/visualization/bimModelNamedPoint.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { VisualizationPieceAppearance } from 'src/app/shared/models/visualization/visualizationPieceAppearance.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/** Pieza de multilínea de una visualización: una serie de puntos del modelo BIM unidos en orden, como un recorrido. */
export class BimModelVisualizationPolylinePiece extends VisualizationPiece {
	//#region PUBLIC CONSTANTS

	/** Longitud máxima de la descripción de una multilínea. */
	public static readonly MAX_DESCRIPTION_LENGTH: number = 1000;

	/** Grosor máximo de la línea, en píxeles. */
	public static readonly MAX_WIDTH: number = 10;

	/** Grosor mínimo de la línea, en píxeles. */
	public static readonly MIN_WIDTH: number = 0.5;

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	/** Grosor con el que se crea una multilínea nueva. */
	private static readonly _DEFAULT_WIDTH: number = 3;

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Apariencia de la línea y de sus puntos: su color, su opacidad y si se ve a través del modelo. */
	public Appearance: VisualizationPieceAppearance;

	/** Descripción de la multilínea. */
	public Description: string = STRING_UNDEFINED;

	/** Puntos de la línea, en el orden en que se unen. */
	public Points: BimModelNamedPoint[];

	/** Grosor de la línea, en píxeles. */
	public Width: number;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param id Identificador de la pieza.
	 * @param title Título de la multilínea.
	 * @param points Puntos de la línea, en el orden en que se unen.
	 * @param appearance Apariencia de la línea: su color, su opacidad y su visibilidad a través del modelo.
	 * @param width Grosor de la línea, en píxeles.
	 */
	constructor(id: number, title: string, points: BimModelNamedPoint[], appearance: VisualizationPieceAppearance, width: number) {
		super(id, VisualizationPieceType.POLYLINE, title);

		this.Appearance = appearance;
		this.Points = points;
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
				this.Points.reduce((sum: number, point: BimModelNamedPoint): number => sum + point.X, 0) / count,
				this.Points.reduce((sum: number, point: BimModelNamedPoint): number => sum + point.Y, 0) / count,
				this.Points.reduce((sum: number, point: BimModelNamedPoint): number => sum + point.Z, 0) / count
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

			this.Points.forEach((item: BimModelNamedPoint): void => {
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
			title,
			[],
			new VisualizationPieceAppearance(new Color(VisualizationPieceAppearance.DEFAULT_COLOR)),
			BimModelVisualizationPolylinePiece._DEFAULT_WIDTH
		);
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PROTECTED METHODS

	protected createCopy(): BimModelVisualizationPolylinePiece {
		const copy: BimModelVisualizationPolylinePiece = new BimModelVisualizationPolylinePiece(
			this.Id,
			this.Title,
			this.Points.map((point: BimModelNamedPoint): BimModelNamedPoint => point.Clone()),
			this.Appearance.Clone(),
			this.Width
		);

		copy.Description = this.Description;

		return copy;
	}

	//#endregion PROTECTED METHODS
}

import { IBimViewerAccess } from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerLine } from 'src/app/shared/components/bimViewer/models/bimViewerLine.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerLineLayer } from 'src/app/shared/components/bimViewer/utils/bimViewerLineLayer.utils';
import { IVisualizationPieceLayer, IVisualizationPieceLayerEvents } from 'src/app/shared/definitions/visualization.definitions';
import { BimModelNamedPoint } from 'src/app/shared/models/visualization/bimModelNamedPoint.models';
import { BimModelVisualizationPolylinePiece } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePiece.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

/**
 * Capa de las piezas de multilínea: las traduce a líneas de la capa de líneas del visor y le pasa al espacio de trabajo los clics
 * sobre ellas como clics sobre la pieza. El visor no sabe que son multilíneas ni de quién son.
 */
export class PolylinePieceLayer implements IVisualizationPieceLayer {
	//#region PRIVATE PROPERTIES

	/** Dónde avisar de lo que ocurre con las piezas. Es `null` hasta que se une la capa. */
	private _Events: IVisualizationPieceLayerEvents | null = null;

	/** Capa de líneas del visor con la que se pinta. Es `null` hasta que se une la capa. */
	private _LineLayer: BimViewerLineLayer | null = null;

	/** Acceso al visor al que está unida la capa. Es `null` hasta que se une. */
	private _Viewer: IBimViewerAccess | null = null;

	//#endregion PRIVATE PROPERTIES

	//#region PUBLIC METHODS

	public Attach(viewer: IBimViewerAccess, events: IVisualizationPieceLayerEvents): void {
		const lineLayer: BimViewerLineLayer = new BimViewerLineLayer();

		lineLayer.OnLineClicked = (lineId: string): void => this._Events?.OnPieceClicked(lineId);
		// La multilínea no tiene información emergente ni se arrastra desde el visor: no hay más avisos que dar
		this._Events = events;
		this._LineLayer = lineLayer;
		this._Viewer = viewer;
		viewer.AddLayer(lineLayer);
	}

	public Dispose(): void {
		if (!CheckUtils.IsNull(this._Viewer) && !CheckUtils.IsNull(this._LineLayer)) {
			this._Viewer.RemoveLayer(this._LineLayer);
		} else {
			// La capa no llegó a unirse al visor
		}

		this._Events = null;
		this._LineLayer = null;
		this._Viewer = null;
	}

	public SetEditable(): void {
		// Las multilíneas no se cambian desde el visor: se editan en su panel
	}

	public SetPieces(pieces: VisualizationPiece[], selectedLocalId: string | null): void {
		this._LineLayer?.SetLines(PolylinePieceLayer.ToViewerLines(pieces, selectedLocalId));
	}

	//#endregion PUBLIC METHODS

	//#region PUBLIC STATIC METHODS

	/**
	 * Traduce las multilíneas a las líneas con las que las pinta el visor. El identificador de cada línea es el local de su pieza.
	 * @param pieces Piezas de tipo multilínea.
	 * @param selectedLocalId Identificador local de la pieza seleccionada. Es `null` si no hay ninguna.
	 * @returns Las líneas, una por pieza.
	 */
	public static ToViewerLines(pieces: VisualizationPiece[], selectedLocalId: string | null): BimViewerLine[] {
		return pieces.map((piece: VisualizationPiece): BimViewerLine => {
			const polyline: BimModelVisualizationPolylinePiece = piece as BimModelVisualizationPolylinePiece;
			const line: BimViewerLine = new BimViewerLine(
				polyline.LocalId,
				polyline.Points.map((point: BimModelNamedPoint): BimViewerPoint => new BimViewerPoint(point.X, point.Y, point.Z)),
				polyline.Appearance.Color.HexColor,
				polyline.Width
			);

			line.IsSelected = polyline.LocalId === selectedLocalId;
			line.Opacity = polyline.Appearance.Opacity;
			line.VisibleThroughModel = polyline.Appearance.VisibleThroughModel;

			return line;
		});
	}

	//#endregion PUBLIC STATIC METHODS
}

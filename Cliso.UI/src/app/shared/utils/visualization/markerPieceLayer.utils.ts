import { IBimViewerAccess } from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerHighlight } from 'src/app/shared/components/bimViewer/models/bimViewerHighlight.models';
import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerMarkerLayer } from 'src/app/shared/components/bimViewer/utils/bimViewerMarkerLayer.utils';
import { IVisualizationPieceLayer, IVisualizationPieceLayerEvents } from 'src/app/shared/definitions/visualization.definitions';
import { BimModelVisualizationMarkerPiece } from 'src/app/shared/models/visualization/bimModelVisualizationMarkerPiece.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { BimModelViewerMarkerMapper } from 'src/app/shared/utils/mappers/bimModelViewerMarkerMapper.utils';

/**
 * Capa de las piezas de marcador: las traduce a marcadores de la capa de marcadores del visor y le pasa al espacio de trabajo lo
 * que ocurre con ellos (pulsarlos, pasar el puntero, arrastrarlos) como lo que ocurre con la pieza. El visor no sabe que son
 * marcadores de una visualización ni de quién son.
 */
export class MarkerPieceLayer implements IVisualizationPieceLayer {
	//#region PRIVATE PROPERTIES

	/** Dónde avisar de lo que ocurre con las piezas. Es `null` hasta que se une la capa. */
	private _Events: IVisualizationPieceLayerEvents | null = null;

	/** Capa de marcadores del visor con la que se pinta. Es `null` hasta que se une la capa. */
	private _MarkerLayer: BimViewerMarkerLayer | null = null;

	/** Acceso al visor al que está unida la capa. Es `null` hasta que se une. */
	private _Viewer: IBimViewerAccess | null = null;

	//#endregion PRIVATE PROPERTIES

	//#region PUBLIC METHODS

	public Attach(viewer: IBimViewerAccess, events: IVisualizationPieceLayerEvents): void {
		const markerLayer: BimViewerMarkerLayer = new BimViewerMarkerLayer();

		markerLayer.OnMarkerClicked = (markerId: string): void => this._Events?.OnPieceClicked(markerId);
		markerLayer.OnMarkerHovered = (markerId: string | null, x: number, y: number): void =>
			this._Events?.OnPieceHovered(markerId, x, y);
		markerLayer.OnMarkerMoved = (markerId: string, hit: BimViewerHit): void => this._Events?.OnPieceMoved(markerId, hit);
		this._Events = events;
		this._MarkerLayer = markerLayer;
		this._Viewer = viewer;
		viewer.AddLayer(markerLayer);
	}

	public Dispose(): void {
		if (!CheckUtils.IsNull(this._Viewer) && !CheckUtils.IsNull(this._MarkerLayer)) {
			this._Viewer.SetSelectionHighlight(null);
			this._Viewer.RemoveLayer(this._MarkerLayer);
		} else {
			// La capa no llegó a unirse al visor
		}

		this._Events = null;
		this._MarkerLayer = null;
		this._Viewer = null;
	}

	public SetEditable(editable: boolean): void {
		this._MarkerLayer?.SetMarkersDraggable(editable);
	}

	public SetPieces(pieces: VisualizationPiece[], selectedLocalId: string | null): void {
		const markers: BimViewerMarker[] = MarkerPieceLayer.ToViewerMarkers(pieces);

		this._MarkerLayer?.SetMarkers(markers, selectedLocalId);
		this._Viewer?.SetSelectionHighlight(MarkerPieceLayer.GetSelectionHighlight(markers, selectedLocalId));
	}

	//#endregion PUBLIC METHODS

	//#region PUBLIC STATIC METHODS

	/**
	 * Decide qué elemento del modelo se resalta por estar seleccionado un marcador: su anclaje, con el color del marcador, si el
	 * marcador lo pide.
	 * @param markers Marcadores que se pintan.
	 * @param selectedId Identificador del marcador seleccionado. Es `null` si no hay ninguno.
	 * @returns El resaltado, o `null` si no hay nada que resaltar.
	 */
	public static GetSelectionHighlight(markers: BimViewerMarker[], selectedId: string | null): BimViewerHighlight | null {
		const selected: BimViewerMarker | undefined = markers.find((marker: BimViewerMarker): boolean => marker.Id === selectedId);
		let result: BimViewerHighlight | null = null;

		if (!CheckUtils.IsUndefined(selected) && selected.HighlightAnchorWhenSelected && !CheckUtils.IsNull(selected.AnchorLocalId)) {
			result = new BimViewerHighlight([selected.AnchorLocalId], selected.Color);
		} else {
			// Ningún marcador seleccionado resalta su anclaje
		}

		return result;
	}

	/**
	 * Traduce las piezas de marcador a los marcadores con los que las pinta el visor. El identificador de cada marcador es el
	 * local de su pieza.
	 * @param pieces Piezas de tipo marcador.
	 * @returns Los marcadores, uno por pieza.
	 */
	public static ToViewerMarkers(pieces: VisualizationPiece[]): BimViewerMarker[] {
		return pieces.map(
			(piece: VisualizationPiece): BimViewerMarker =>
				BimModelViewerMarkerMapper.ToViewerMarker(piece as BimModelVisualizationMarkerPiece, piece.LocalId)
		);
	}

	//#endregion PUBLIC STATIC METHODS
}

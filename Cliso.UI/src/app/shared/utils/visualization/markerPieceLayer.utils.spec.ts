import { BimViewerMarkerIcon } from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerHighlight } from 'src/app/shared/components/bimViewer/models/bimViewerHighlight.models';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimModelVisualizationMarkerPiece } from 'src/app/shared/models/visualization/bimModelVisualizationMarkerPiece.models';
import { MarkerPieceLayer } from 'src/app/shared/utils/visualization/markerPieceLayer.utils';

function createMarker(id: string, anchorLocalId: number | null, highlightAnchor: boolean): BimViewerMarker {
	const marker: BimViewerMarker = new BimViewerMarker(
		id,
		new BimViewerPoint(0, 0, 0),
		'#00FF00',
		BimViewerMarkerIcon.PIN,
		1,
		'Marcador'
	);

	marker.AnchorLocalId = anchorLocalId;
	marker.HighlightAnchorWhenSelected = highlightAnchor;

	return marker;
}

describe('MarkerPieceLayer', (): void => {
	it('resalta el anclaje del marcador seleccionado con el color del marcador', (): void => {
		const highlight: BimViewerHighlight | null = MarkerPieceLayer.GetSelectionHighlight([createMarker('a', 7, true)], 'a');

		expect(highlight).not.toBeNull();
		expect(highlight?.LocalIds).toEqual([7]);
		expect(highlight?.Color).toBe('#00FF00');
	});

	it('no resalta nada si no hay selección', (): void => {
		expect(MarkerPieceLayer.GetSelectionHighlight([createMarker('a', 7, true)], null)).toBeNull();
	});

	it('no resalta nada si el marcador no lo pide o está libre', (): void => {
		expect(MarkerPieceLayer.GetSelectionHighlight([createMarker('a', 7, false)], 'a')).toBeNull();
		expect(MarkerPieceLayer.GetSelectionHighlight([createMarker('b', null, true)], 'b')).toBeNull();
	});

	it('traduce cada pieza a un marcador con su identificador local', (): void => {
		const first: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();
		const second: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();
		const markers: BimViewerMarker[] = MarkerPieceLayer.ToViewerMarkers([first, second]);

		expect(markers.map((marker: BimViewerMarker): string => marker.Id)).toEqual([first.LocalId, second.LocalId]);
	});

	it('sin piezas no produce marcadores', (): void => {
		expect(MarkerPieceLayer.ToViewerMarkers([])).toEqual([]);
	});
});

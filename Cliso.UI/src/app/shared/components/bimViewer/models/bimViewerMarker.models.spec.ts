import {
	BimViewerMarkerIcon,
	BimViewerMarkerLabelPosition,
	BimViewerMarkerLinkTarget
} from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';

describe('BimViewerMarker', () => {
	it('asigna los datos recibidos y deja el resto con sus valores por defecto', () => {
		const marker: BimViewerMarker = new BimViewerMarker(
			'id-1',
			new BimViewerPoint(1, 2, 3),
			'#FF0000',
			BimViewerMarkerIcon.INFO,
			1.5,
			'Etiqueta'
		);

		expect(marker.Id).toBe('id-1');
		expect(marker.Position.Y).toBe(2);
		expect(marker.Color).toBe('#FF0000');
		expect(marker.Icon).toBe(BimViewerMarkerIcon.INFO);
		expect(marker.Size).toBe(1.5);
		expect(marker.Label).toBe('Etiqueta');
		expect(marker.AnchorLocalId).toBeNull();
		expect(marker.Description).toBe(STRING_UNDEFINED);
		expect(marker.DimWhenIdle).toBeFalse();
		expect(marker.HighlightAnchorWhenSelected).toBeFalse();
		expect(marker.LabelPosition).toBe(BimViewerMarkerLabelPosition.BELOW);
		expect(marker.Link).toBe(STRING_UNDEFINED);
		expect(marker.LinkTarget).toBe(BimViewerMarkerLinkTarget.NEW_WINDOW);
		expect(marker.Opacity).toBe(1);
		expect(marker.TextColor).toBe('#FFFFFF');
		expect(marker.VisibleThroughModel).toBeTrue();
	});
});

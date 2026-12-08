import { BimViewerLine } from 'src/app/shared/components/bimViewer/models/bimViewerLine.models';
import { BimModelVisualizationPolylinePiece } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePiece.models';
import { BimModelVisualizationPolylinePoint } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePoint.models';
import { PolylinePieceLayer } from 'src/app/shared/utils/visualization/polylinePieceLayer.utils';

function createPiece(): BimModelVisualizationPolylinePiece {
	const piece: BimModelVisualizationPolylinePiece = BimModelVisualizationPolylinePiece.CreateEmpty('Ruta');

	piece.Points.push(new BimModelVisualizationPolylinePoint(1, 2, 3), new BimModelVisualizationPolylinePoint(4, 5, 6));
	piece.Opacity = 0.4;
	piece.VisibleThroughModel = false;
	piece.Width = 5;

	return piece;
}

describe('PolylinePieceLayer', (): void => {
	it('traduce cada multilínea a una línea con su identificador local, color, grosor y puntos', (): void => {
		const piece: BimModelVisualizationPolylinePiece = createPiece();
		const lines: BimViewerLine[] = PolylinePieceLayer.ToViewerLines([piece], null);

		expect(lines.length).toBe(1);
		expect(lines[0].Id).toBe(piece.LocalId);
		expect(lines[0].Color).toBe('#FF0000');
		expect(lines[0].Width).toBe(5);
		expect(lines[0].Opacity).toBe(0.4);
		expect(lines[0].VisibleThroughModel).toBeFalse();
		expect(lines[0].Points.map((point): number[] => [point.X, point.Y, point.Z])).toEqual([
			[1, 2, 3],
			[4, 5, 6]
		]);
	});

	it('marca como seleccionada solo la línea de la pieza seleccionada', (): void => {
		const first: BimModelVisualizationPolylinePiece = createPiece();
		const second: BimModelVisualizationPolylinePiece = createPiece();
		const lines: BimViewerLine[] = PolylinePieceLayer.ToViewerLines([first, second], second.LocalId);

		expect(lines[0].IsSelected).toBeFalse();
		expect(lines[1].IsSelected).toBeTrue();
	});

	it('no comparte los puntos con la pieza', (): void => {
		const piece: BimModelVisualizationPolylinePiece = createPiece();
		const lines: BimViewerLine[] = PolylinePieceLayer.ToViewerLines([piece], null);

		lines[0].Points[0].X = 99;

		expect(piece.Points[0].X).toBe(1);
	});

	it('sin piezas no produce líneas', (): void => {
		expect(PolylinePieceLayer.ToViewerLines([], null)).toEqual([]);
	});
});

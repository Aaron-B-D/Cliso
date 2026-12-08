import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { VisualizationPieceType } from 'src/app/shared/definitions/visualization.definitions';
import { BimModelVisualizationPolylinePiece } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePiece.models';
import { BimModelVisualizationPolylinePoint } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePoint.models';

function createPiece(): BimModelVisualizationPolylinePiece {
	const piece: BimModelVisualizationPolylinePiece = BimModelVisualizationPolylinePiece.CreateEmpty('Ruta');

	piece.Points.push(new BimModelVisualizationPolylinePoint(0, 0, 0), new BimModelVisualizationPolylinePoint(10, 20, 30));

	return piece;
}

describe('BimModelVisualizationPolylinePiece', (): void => {
	it('se crea vacía, sin guardar y del tipo multilínea', (): void => {
		const piece: BimModelVisualizationPolylinePiece = BimModelVisualizationPolylinePiece.CreateEmpty('Ruta');

		expect(piece.Id).toBe(ID_NUMERIC_UNDEFINED);
		expect(piece.Type).toBe(VisualizationPieceType.POLYLINE);
		expect(piece.Points.length).toBe(0);
		expect(piece.GetLabel()).toBe('Ruta');
	});

	it('no tiene punto de enfoque mientras no tiene puntos', (): void => {
		expect(BimModelVisualizationPolylinePiece.CreateEmpty('Ruta').GetFocusPoint()).toBeNull();
	});

	it('enfoca el centro de sus puntos', (): void => {
		const center: BimViewerPoint | null = createPiece().GetFocusPoint();

		expect(center?.X).toBe(5);
		expect(center?.Y).toBe(10);
		expect(center?.Z).toBe(15);
	});

	it('al moverse traslada todos sus puntos y conserva sus distancias', (): void => {
		const piece: BimModelVisualizationPolylinePiece = createPiece();

		piece.Move(new BimViewerPoint(105, 110, 115));

		expect(piece.Points[0].X).toBe(100);
		expect(piece.Points[0].Y).toBe(100);
		expect(piece.Points[0].Z).toBe(100);
		expect(piece.Points[1].X).toBe(110);
		expect(piece.Points[1].Y).toBe(120);
		expect(piece.Points[1].Z).toBe(130);
	});

	it('no muestra información emergente', (): void => {
		expect(createPiece().GetTooltip()).toBeNull();
	});

	it('al clonarse copia los puntos con su nombre y descripción, sin compartirlos con el original', (): void => {
		const piece: BimModelVisualizationPolylinePiece = createPiece();

		piece.Points[0].Name = 'Puerta';
		piece.Points[0].Description = 'Entrada';
		piece.Description = 'Recorrido';
		piece.Opacity = 0.5;

		const clone: BimModelVisualizationPolylinePiece = piece.Clone() as BimModelVisualizationPolylinePiece;

		clone.Points[0].Name = 'Otra';
		clone.Points.pop();
		clone.Color.HexColor = '#00FF00';

		expect(clone.LocalId).toBe(piece.LocalId);
		expect(clone.Description).toBe('Recorrido');
		expect(clone.Opacity).toBe(0.5);
		expect(piece.Points.length).toBe(2);
		expect(piece.Points[0].Name).toBe('Puerta');
		expect(piece.Points[0].Description).toBe('Entrada');
		expect(piece.Color.HexColor).toBe('#FF0000');
	});
});

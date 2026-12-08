import { BimViewerLine } from 'src/app/shared/components/bimViewer/models/bimViewerLine.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerScreenLine } from 'src/app/shared/components/bimViewer/models/bimViewerScreenLine.models';
import { BimViewerScreenPoint } from 'src/app/shared/components/bimViewer/models/bimViewerScreenPoint.models';
import { BimViewerLineLayer } from 'src/app/shared/components/bimViewer/utils/bimViewerLineLayer.utils';

describe('BimViewerLineLayer', (): void => {
	describe('GetDistanceToSegment', (): void => {
		it('mide la distancia perpendicular cuando el punto cae dentro del segmento', (): void => {
			expect(BimViewerLineLayer.GetDistanceToSegment(5, 3, 0, 0, 10, 0)).toBe(3);
		});

		it('mide la distancia al extremo más cercano cuando el punto cae fuera del segmento', (): void => {
			expect(BimViewerLineLayer.GetDistanceToSegment(13, 4, 0, 0, 10, 0)).toBe(5);
			expect(BimViewerLineLayer.GetDistanceToSegment(-3, 4, 0, 0, 10, 0)).toBe(5);
		});

		it('trata un segmento de longitud cero como un punto', (): void => {
			expect(BimViewerLineLayer.GetDistanceToSegment(3, 4, 0, 0, 0, 0)).toBe(5);
		});
	});

	describe('FindNearestLine', (): void => {
		const lines: BimViewerScreenLine[] = [
			new BimViewerScreenLine('a', [new BimViewerScreenPoint(0, 0), new BimViewerScreenPoint(100, 0)]),
			new BimViewerScreenLine('b', [new BimViewerScreenPoint(0, 20), new BimViewerScreenPoint(100, 20)])
		];

		it('devuelve la línea que cae dentro de la tolerancia', (): void => {
			expect(BimViewerLineLayer.FindNearestLine(lines, 50, 4, 8)).toBe('a');
		});

		it('devuelve la más cercana cuando hay varias dentro de la tolerancia', (): void => {
			expect(BimViewerLineLayer.FindNearestLine(lines, 50, 14, 8)).toBe('b');
		});

		it('devuelve null si ninguna está dentro de la tolerancia', (): void => {
			expect(BimViewerLineLayer.FindNearestLine(lines, 50, 100, 8)).toBeNull();
		});

		it('devuelve null si no hay líneas', (): void => {
			expect(BimViewerLineLayer.FindNearestLine([], 0, 0, 8)).toBeNull();
		});
	});

	describe('GetSignature', (): void => {
		function createLine(): BimViewerLine {
			return new BimViewerLine('a', [new BimViewerPoint(0, 0, 0), new BimViewerPoint(1, 2, 3)], '#FF0000', 2);
		}

		it('da el mismo resumen a líneas que se ven igual', (): void => {
			expect(BimViewerLineLayer.GetSignature([createLine()])).toBe(BimViewerLineLayer.GetSignature([createLine()]));
		});

		it('cambia si cambia cualquier cosa de cómo se ven', (): void => {
			const base: string = BimViewerLineLayer.GetSignature([createLine()]);
			const moved: BimViewerLine = createLine();
			const selected: BimViewerLine = createLine();
			const faded: BimViewerLine = createLine();
			const hidden: BimViewerLine = createLine();
			const recolored: BimViewerLine = createLine();
			const thicker: BimViewerLine = createLine();

			moved.Points[1].Z = 4;
			selected.IsSelected = true;
			faded.Opacity = 0.5;
			hidden.VisibleThroughModel = false;
			recolored.Color = '#00FF00';
			thicker.Width = 3;

			for (const changed of [moved, selected, faded, hidden, recolored, thicker]) {
				expect(BimViewerLineLayer.GetSignature([changed])).not.toBe(base);
			}
		});

		it('distingue una lista vacía de una con líneas', (): void => {
			expect(BimViewerLineLayer.GetSignature([])).not.toBe(BimViewerLineLayer.GetSignature([createLine()]));
		});
	});

	describe('ToScreenLines', (): void => {
		function project(point: BimViewerPoint): BimViewerScreenPoint | null {
			// Para el ejemplo, lo que tiene Z negativa queda detrás de la cámara
			return point.Z < 0 ? null : new BimViewerScreenPoint(point.X, point.Y);
		}

		it('proyecta cada línea a la pantalla con su identificador', (): void => {
			const line: BimViewerLine = new BimViewerLine(
				'a',
				[new BimViewerPoint(1, 2, 0), new BimViewerPoint(3, 4, 0)],
				'#FF0000',
				1
			);
			const result: BimViewerScreenLine[] = BimViewerLineLayer.ToScreenLines([line], project);

			expect(result.length).toBe(1);
			expect(result[0].Id).toBe('a');
			expect(result[0].Points.map((point: BimViewerScreenPoint): number[] => [point.X, point.Y])).toEqual([
				[1, 2],
				[3, 4]
			]);
		});

		it('no incluye las líneas invisibles', (): void => {
			const line: BimViewerLine = new BimViewerLine(
				'a',
				[new BimViewerPoint(0, 0, 0), new BimViewerPoint(1, 1, 0)],
				'#FF0000',
				1
			);

			line.Opacity = 0;

			expect(BimViewerLineLayer.ToScreenLines([line], project)).toEqual([]);
		});

		it('parte la línea donde un punto queda detrás de la cámara', (): void => {
			const line: BimViewerLine = new BimViewerLine(
				'a',
				[
					new BimViewerPoint(0, 0, 0),
					new BimViewerPoint(1, 0, 0),
					new BimViewerPoint(2, 0, -1),
					new BimViewerPoint(3, 0, 0),
					new BimViewerPoint(4, 0, 0)
				],
				'#FF0000',
				1
			);
			const result: BimViewerScreenLine[] = BimViewerLineLayer.ToScreenLines([line], project);

			expect(result.length).toBe(2);
			expect(result[0].Points.length).toBe(2);
			expect(result[1].Points.length).toBe(2);
			// El segmento entre el segundo y el cuarto punto no existe, así que no se puede pulsar
			expect(BimViewerLineLayer.FindNearestLine(result, 2, 0, 0.5)).toBeNull();
		});

		it('descarta un tramo de un solo punto', (): void => {
			const line: BimViewerLine = new BimViewerLine(
				'a',
				[new BimViewerPoint(0, 0, 0), new BimViewerPoint(1, 0, -1), new BimViewerPoint(2, 0, 0)],
				'#FF0000',
				1
			);

			expect(BimViewerLineLayer.ToScreenLines([line], project)).toEqual([]);
		});
	});
});

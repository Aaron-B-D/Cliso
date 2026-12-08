import { BimModelNamedPoint } from 'src/app/shared/models/visualization/bimModelNamedPoint.models';
import { BimModelPoint } from 'src/app/shared/models/visualization/bimModelPoint.models';

describe('BimModelPoint', (): void => {
	it('guarda sus tres coordenadas', (): void => {
		const point: BimModelPoint = new BimModelPoint(1, 2, 3);

		expect(point.X).toBe(1);
		expect(point.Y).toBe(2);
		expect(point.Z).toBe(3);
	});

	it('Clone hace una copia independiente', (): void => {
		const point: BimModelPoint = new BimModelPoint(1, 2, 3);

		const copy: BimModelPoint = point.Clone();
		copy.X = 9;

		expect(copy).not.toBe(point);
		expect(point.X).toBe(1);
		expect(copy.Y).toBe(2);
		expect(copy.Z).toBe(3);
	});

	it('un punto con nombre es un punto y su Clone conserva nombre y descripción', (): void => {
		const named: BimModelNamedPoint = new BimModelNamedPoint(1, 2, 3, 'Puerta', 'Entrada');

		const copy: BimModelNamedPoint = named.Clone();

		expect(named instanceof BimModelPoint).toBeTrue();
		expect(copy).not.toBe(named);
		expect(copy.X).toBe(1);
		expect(copy.Name).toBe('Puerta');
		expect(copy.Description).toBe('Entrada');
	});
});

import { Visualization } from 'src/app/shared/models/visualization/visualization.models';

describe('Visualization', () => {
	it('el constructor asigna cada campo a su propiedad', () => {
		const visualization: Visualization = new Visualization(5, 7, 9, 'Nombre', 'Descripción', 'Observaciones', true, null);

		expect(visualization.Id).toBe(5);
		expect(visualization.UserId).toBe(7);
		expect(visualization.BimModelId).toBe(9);
		expect(visualization.Name).toBe('Nombre');
		expect(visualization.Description).toBe('Descripción');
		expect(visualization.Observations).toBe('Observaciones');
		expect(visualization.IsPublic).toBeTrue();
		expect(visualization.Pieces).toBeNull();
	});

	it('conserva la lista de piezas recibida, aunque esté vacía', () => {
		const visualization: Visualization = new Visualization(1, 1, 1, '', '', '', false, []);

		expect(visualization.Pieces).toEqual([]);
	});
});

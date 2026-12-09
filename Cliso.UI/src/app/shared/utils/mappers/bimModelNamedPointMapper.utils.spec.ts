import { BimModelNamedPointDto } from 'src/app/shared/definitions/dtos.definitions';
import { BimModelNamedPoint } from 'src/app/shared/models/visualization/bimModelNamedPoint.models';
import { BimModelNamedPointMapper } from 'src/app/shared/utils/mappers/bimModelNamedPointMapper.utils';

describe('BimModelNamedPointMapper', (): void => {
	it('convierte el DTO a punto con nombre campo a campo', (): void => {
		const point: BimModelNamedPoint = BimModelNamedPointMapper.ToModel({
			description: 'Entrada',
			name: 'Puerta',
			x: 1,
			y: 2,
			z: 3
		});

		expect(point.Name).toBe('Puerta');
		expect(point.Description).toBe('Entrada');
		expect(point.X).toBe(1);
		expect(point.Y).toBe(2);
		expect(point.Z).toBe(3);
	});

	it('deja vacíos el nombre y la descripción que el API no envía', (): void => {
		const dto: unknown = { x: 1, y: 2, z: 3 };
		const point: BimModelNamedPoint = BimModelNamedPointMapper.ToModel(dto as BimModelNamedPointDto);

		expect(point.Name).toBe('');
		expect(point.Description).toBe('');
	});

	it('ida y vuelta conserva todos los datos', (): void => {
		const dto: BimModelNamedPointDto = { description: 'Entrada', name: 'Puerta', x: 1, y: 2, z: 3 };

		expect(BimModelNamedPointMapper.ToDto(BimModelNamedPointMapper.ToModel(dto))).toEqual(dto);
	});
});

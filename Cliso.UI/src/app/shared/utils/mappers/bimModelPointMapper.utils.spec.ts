import { BimModelPoint } from 'src/app/shared/models/visualization/bimModelPoint.models';
import { BimModelPointMapper } from 'src/app/shared/utils/mappers/bimModelPointMapper.utils';

describe('BimModelPointMapper', (): void => {
	it('convierte el DTO a punto', (): void => {
		const point: BimModelPoint = BimModelPointMapper.ToModel({ x: 1, y: 2, z: 3 });

		expect(point.X).toBe(1);
		expect(point.Y).toBe(2);
		expect(point.Z).toBe(3);
	});

	it('convierte el punto a DTO', (): void => {
		expect(BimModelPointMapper.ToDto(new BimModelPoint(4, 5, 6))).toEqual({ x: 4, y: 5, z: 6 });
	});
});

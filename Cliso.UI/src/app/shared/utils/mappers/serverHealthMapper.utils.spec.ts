import { ServerHealthDto } from 'src/app/shared/definitions/dtos.definitions';
import { ServerHealthCode, ServerHealthStatus } from 'src/app/shared/definitions/serverHealth.definitions';
import { ServerHealth } from 'src/app/shared/models/serverHealth/serverHealth.models';
import { ServerHealthMapper } from 'src/app/shared/utils/mappers/serverHealthMapper.utils';

describe('ServerHealthMapper', () => {
	it('convierte el código OK en un servidor saludable', () => {
		const dto: ServerHealthDto = { code: 'OK' };

		const model: ServerHealth = ServerHealthMapper.ToModel(dto);

		expect(model.Code).toBe(ServerHealthCode.OK);
		expect(model.Status).toBe(ServerHealthStatus.HEALTHY);
	});

	it('convierte cualquier otro código conocido en un servidor con problemas', () => {
		for (const code of [ServerHealthCode.DATABASE_SLOW, ServerHealthCode.DATABASE_UNREACHABLE, ServerHealthCode.LOW_DISK_SPACE]) {
			const model: ServerHealth = ServerHealthMapper.ToModel({ code });

			expect(model.Code).toBe(code);
			expect(model.Status).toBe(ServerHealthStatus.UNHEALTHY);
		}
	});

	it('lanza un error si el código no es de uno conocido', () => {
		expect(() => ServerHealthMapper.ToModel({ code: 'NO_EXISTE' })).toThrowError(/no admitido/);
	});
});

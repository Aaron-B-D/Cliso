import { BimModelNamedPointDto, BimModelPointDto } from 'src/app/shared/definitions/dtos.definitions';
import { BimModelNamedPoint } from 'src/app/shared/models/visualization/bimModelNamedPoint.models';
import { BimModelPoint } from 'src/app/shared/models/visualization/bimModelPoint.models';
import { BimModelPointMapper } from 'src/app/shared/utils/mappers/bimModelPointMapper.utils';

/** Convierte, campo a campo, entre un punto con nombre del front y el que envía y recibe el API. */
export class BimModelNamedPointMapper {
	//#region PUBLIC STATIC METHODS

	/**
	 * Convierte el punto del front al que entiende el API.
	 * @param point Punto del front.
	 * @returns El punto para el API.
	 */
	public static ToDto(point: BimModelNamedPoint): BimModelNamedPointDto {
		// x, y y z los convierte el mapper del punto base; aquí solo se añaden el nombre y la descripción
		const baseDto: BimModelPointDto = BimModelPointMapper.ToDto(point);

		return {
			...baseDto,
			description: point.Description,
			name: point.Name
		};
	}

	/**
	 * Convierte el punto que envía el API al del front.
	 * @param dto Punto del API.
	 * @returns El punto del front.
	 */
	public static ToModel(dto: BimModelNamedPointDto): BimModelNamedPoint {
		// x, y y z los convierte el mapper del punto base; aquí solo se añaden el nombre y la descripción
		const basePoint: BimModelPoint = BimModelPointMapper.ToModel(dto);

		return new BimModelNamedPoint(basePoint.X, basePoint.Y, basePoint.Z, dto.name, dto.description);
	}

	//#endregion PUBLIC STATIC METHODS
}

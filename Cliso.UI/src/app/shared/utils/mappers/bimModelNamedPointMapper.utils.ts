import { BimModelNamedPointDto } from 'src/app/shared/definitions/dtos.definitions';
import { BimModelNamedPoint } from 'src/app/shared/models/visualization/bimModelNamedPoint.models';

/** Convierte, campo a campo, entre un punto con nombre del front y el que envía y recibe el API. */
export class BimModelNamedPointMapper {
	//#region PUBLIC STATIC METHODS

	/**
	 * Convierte el punto del front al que entiende el API.
	 * @param point Punto del front.
	 * @returns El punto para el API.
	 */
	public static ToDto(point: BimModelNamedPoint): BimModelNamedPointDto {
		return {
			description: point.Description,
			name: point.Name,
			x: point.X,
			y: point.Y,
			z: point.Z
		};
	}

	/**
	 * Convierte el punto que envía el API al del front.
	 * @param dto Punto del API.
	 * @returns El punto del front.
	 */
	public static ToModel(dto: BimModelNamedPointDto): BimModelNamedPoint {
		return new BimModelNamedPoint(dto.x, dto.y, dto.z, dto.name, dto.description);
	}

	//#endregion PUBLIC STATIC METHODS
}

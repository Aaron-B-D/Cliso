import { VisualizationPieceDto } from 'src/app/shared/definitions/dtos.definitions';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { VisualizationPieceTypes } from 'src/app/shared/utils/visualization/visualizationPieceTypes.utils';

/** Convierte las piezas de una visualización entre el front y el API, preguntando al catálogo de tipos qué mapper usa cada una. */
export class VisualizationPieceMapper {
	//#region PUBLIC STATIC METHODS

	/**
	 * Convierte la pieza del front a la que entiende el API.
	 * @param piece Pieza del front, de cualquier tipo.
	 * @returns La pieza para el API. Lanza un error si el tipo no está en el catálogo.
	 */
	public static ToDto(piece: VisualizationPiece): VisualizationPieceDto {
		return VisualizationPieceTypes.Get(piece.Type).Mapper.ToDto(piece);
	}

	/**
	 * Convierte la pieza que envía el API a la del front, de la clase que indica su tipo.
	 * @param dto Pieza del API.
	 * @returns La pieza del front. Lanza un error si el tipo no está en el catálogo.
	 */
	public static ToModel(dto: VisualizationPieceDto): VisualizationPiece {
		return VisualizationPieceTypes.Get(dto.type).Mapper.ToModel(dto);
	}

	//#endregion PUBLIC STATIC METHODS
}

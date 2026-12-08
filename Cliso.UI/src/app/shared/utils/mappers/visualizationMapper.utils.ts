import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { VisualizationDto, VisualizationPieceDto } from 'src/app/shared/definitions/dtos.definitions';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { VisualizationPieceMapper } from 'src/app/shared/utils/mappers/visualizationPieceMapper.utils';
import { VisualizationPieceTypes } from 'src/app/shared/utils/visualization/visualizationPieceTypes.utils';

/** Convierte, campo a campo, entre la visualización del front y la que envía y recibe el API. */
export class VisualizationMapper {
	//#region PUBLIC STATIC METHODS

	/**
	 * Convierte la visualización del front a la que entiende el API. El API asigna el identificador y el propietario (lo toma de
	 * la sesión), así que no se envían.
	 * @param visualization Visualización del front.
	 * @returns La visualización para el API.
	 */
	public static ToDto(visualization: Visualization): VisualizationDto {
		let pieces: VisualizationPieceDto[] | null = null;

		if (!CheckUtils.IsNull(visualization.Pieces)) {
			pieces = visualization.Pieces.map((piece: VisualizationPiece): VisualizationPieceDto =>
				VisualizationPieceMapper.ToDto(piece)
			);
		} else {
			// Sin piezas: el API deja las guardadas como están
		}

		return {
			id: visualization.Id === ID_NUMERIC_UNDEFINED ? null : visualization.Id,
			user_id: null,
			bim_model_id: visualization.BimModelId,
			name: visualization.Name,
			description: visualization.Description,
			observations: visualization.Observations,
			is_public: visualization.IsPublic,
			pieces: pieces
		};
	}

	/**
	 * Convierte la visualización que envía el API a la del front.
	 * @param dto Visualización del API.
	 * @returns La visualización del front.
	 */
	public static ToModel(dto: VisualizationDto): Visualization {
		let pieces: VisualizationPiece[] | null = null;
		let skippedPiecesCount: number = 0;

		if (!CheckUtils.IsNull(dto.pieces)) {
			// Una pieza de un tipo que el front aún no conoce se salta (TryGet avisa por consola): no impide ver las demás
			pieces = dto.pieces
				.filter((piece: VisualizationPieceDto): boolean => VisualizationPieceTypes.TryGet(piece.type).Success)
				.map((piece: VisualizationPieceDto): VisualizationPiece => VisualizationPieceMapper.ToModel(piece));
			skippedPiecesCount = dto.pieces.length - pieces.length;
		} else {
			// El API no ha enviado las piezas (no se pidieron)
		}

		const result: Visualization = new Visualization(
			CheckUtils.IsNull(dto.id) ? ID_NUMERIC_UNDEFINED : dto.id,
			CheckUtils.IsNull(dto.user_id) ? ID_NUMERIC_UNDEFINED : dto.user_id,
			dto.bim_model_id,
			dto.name,
			dto.description,
			dto.observations,
			dto.is_public,
			pieces
		);

		result.SkippedPiecesCount = skippedPiecesCount;

		return result;
	}

	//#endregion PUBLIC STATIC METHODS
}

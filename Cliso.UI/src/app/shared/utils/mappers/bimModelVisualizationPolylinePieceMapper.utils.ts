import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { BimModelNamedPointDto, BimModelVisualizationPolylinePieceDto } from 'src/app/shared/definitions/dtos.definitions';
import { VisualizationPieceType } from 'src/app/shared/definitions/visualization.definitions';
import { BimModelNamedPoint } from 'src/app/shared/models/visualization/bimModelNamedPoint.models';
import { BimModelVisualizationPolylinePiece } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePiece.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { BimModelNamedPointMapper } from 'src/app/shared/utils/mappers/bimModelNamedPointMapper.utils';
import { VisualizationPieceAppearanceMapper } from 'src/app/shared/utils/mappers/visualizationPieceAppearanceMapper.utils';

/** Convierte, campo a campo, entre la pieza de multilínea del front y la que envía y recibe el API. */
export class BimModelVisualizationPolylinePieceMapper {
	//#region PRIVATE CONSTANTS

	/** Tipo que el API da a las piezas de multilínea. */
	private static readonly _POLYLINE_TYPE: string = VisualizationPieceType.POLYLINE;

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC STATIC METHODS

	/**
	 * Convierte la pieza del front a la que entiende el API. El API asigna el identificador, así que una pieza sin guardar va sin él.
	 * @param piece Pieza del front.
	 * @returns La pieza para el API.
	 */
	public static ToDto(piece: BimModelVisualizationPolylinePiece): BimModelVisualizationPolylinePieceDto {
		return {
			appearance: VisualizationPieceAppearanceMapper.ToDto(piece.Appearance),
			description: piece.Description,
			id: piece.Id === ID_NUMERIC_UNDEFINED ? null : piece.Id,
			layer_order: piece.LayerOrder,
			points: piece.Points.map(
				(point: BimModelNamedPoint): BimModelNamedPointDto => BimModelNamedPointMapper.ToDto(point)
			),
			title: piece.Title,
			type: BimModelVisualizationPolylinePieceMapper._POLYLINE_TYPE,
			width: piece.Width
		};
	}

	/**
	 * Convierte la pieza que envía el API a la del front.
	 * @param dto Pieza del API.
	 * @returns La pieza del front.
	 */
	public static ToModel(dto: BimModelVisualizationPolylinePieceDto): BimModelVisualizationPolylinePiece {
		const piece: BimModelVisualizationPolylinePiece = new BimModelVisualizationPolylinePiece(
			CheckUtils.IsNull(dto.id) ? ID_NUMERIC_UNDEFINED : dto.id,
			dto.title,
			dto.points.map(
				(pointDto: BimModelNamedPointDto): BimModelNamedPoint => BimModelNamedPointMapper.ToModel(pointDto)
			),
			VisualizationPieceAppearanceMapper.ToModel(dto.appearance),
			dto.width
		);

		piece.Description = CheckUtils.IsNullOrUndefined(dto.description) ? STRING_UNDEFINED : dto.description;
		piece.LayerOrder = dto.layer_order;

		return piece;
	}

	//#endregion PUBLIC STATIC METHODS
}

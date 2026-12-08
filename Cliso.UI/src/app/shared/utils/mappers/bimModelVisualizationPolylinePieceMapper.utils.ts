import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import {
	BimModelVisualizationPolylinePieceDto,
	BimModelVisualizationPolylinePointDto
} from 'src/app/shared/definitions/dtos.definitions';
import { VisualizationPieceType } from 'src/app/shared/definitions/visualization.definitions';
import { Color } from 'src/app/shared/models/color/color.models';
import { BimModelVisualizationPolylinePiece } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePiece.models';
import { BimModelVisualizationPolylinePoint } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePoint.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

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
			color: piece.Color.HexColor,
			description: piece.Description,
			id: piece.Id === ID_NUMERIC_UNDEFINED ? null : piece.Id,
			opacity: piece.Opacity,
			points: piece.Points.map(
				(point: BimModelVisualizationPolylinePoint): BimModelVisualizationPolylinePointDto => ({
					description: point.Description,
					name: point.Name,
					x: point.X,
					y: point.Y,
					z: point.Z
				})
			),
			title: piece.Title,
			type: BimModelVisualizationPolylinePieceMapper._POLYLINE_TYPE,
			visible_through_model: piece.VisibleThroughModel,
			width: piece.Width
		};
	}

	/**
	 * Convierte la pieza que envía el API a la del front. Un nombre o descripción que falte (piezas guardadas antes de existir) queda vacío.
	 * @param dto Pieza del API.
	 * @returns La pieza del front.
	 */
	public static ToModel(dto: BimModelVisualizationPolylinePieceDto): BimModelVisualizationPolylinePiece {
		const piece: BimModelVisualizationPolylinePiece = new BimModelVisualizationPolylinePiece(
			CheckUtils.IsNull(dto.id) ? ID_NUMERIC_UNDEFINED : dto.id,
			dto.points.map(
				(pointDto: BimModelVisualizationPolylinePointDto): BimModelVisualizationPolylinePoint =>
					new BimModelVisualizationPolylinePoint(
						pointDto.x,
						pointDto.y,
						pointDto.z,
						CheckUtils.IsNullOrUndefined(pointDto.name) ? STRING_UNDEFINED : pointDto.name,
						CheckUtils.IsNullOrUndefined(pointDto.description) ? STRING_UNDEFINED : pointDto.description
					)
			),
			new Color(dto.color),
			dto.width,
			dto.title
		);

		piece.Description = CheckUtils.IsNullOrUndefined(dto.description) ? STRING_UNDEFINED : dto.description;
		piece.Opacity = dto.opacity;
		piece.VisibleThroughModel = dto.visible_through_model;

		return piece;
	}

	//#endregion PUBLIC STATIC METHODS
}

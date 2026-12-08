import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { BimModelVisualizationMarkerPieceDto } from 'src/app/shared/definitions/dtos.definitions';
import {
	VisualizationMarkerIcon,
	VisualizationMarkerLinkTarget,
	VisualizationMarkerTitlePosition,
	VisualizationPieceType
} from 'src/app/shared/definitions/visualization.definitions';
import { Color } from 'src/app/shared/models/color/color.models';
import { BimModelVisualizationMarkerPiece } from 'src/app/shared/models/visualization/bimModelVisualizationMarkerPiece.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { BimModelPointMapper } from 'src/app/shared/utils/mappers/bimModelPointMapper.utils';
import { VisualizationPieceAppearanceMapper } from 'src/app/shared/utils/mappers/visualizationPieceAppearanceMapper.utils';

/** Convierte, campo a campo, entre la pieza de marcador del front y la que envía y recibe el API. */
export class BimModelVisualizationMarkerPieceMapper {
	//#region PRIVATE CONSTANTS

	/** Tipo que el API da a las piezas de marcador. */
	private static readonly _MARKER_TYPE: string = VisualizationPieceType.MARKER;

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC STATIC METHODS

	/**
	 * Convierte la pieza del front a la que entiende el API. El API asigna el identificador, así que una pieza sin guardar va sin él.
	 * @param piece Pieza del front.
	 * @returns La pieza para el API.
	 */
	public static ToDto(piece: BimModelVisualizationMarkerPiece): BimModelVisualizationMarkerPieceDto {
		return {
			anchor_id: piece.AnchorId,
			appearance: VisualizationPieceAppearanceMapper.ToDto(piece.Appearance),
			description: piece.Description,
			dim_when_idle: piece.DimWhenIdle,
			highlight_on_select: piece.HighlightOnSelect,
			icon: piece.Icon,
			id: piece.Id === ID_NUMERIC_UNDEFINED ? null : piece.Id,
			layer_order: piece.LayerOrder,
			link: piece.Link,
			link_target: piece.LinkTarget,
			position: BimModelPointMapper.ToDto(piece.Position),
			size: piece.Size,
			text_color: piece.TextColor.HexColor,
			title: piece.Title,
			title_position: piece.TitlePosition,
			type: BimModelVisualizationMarkerPieceMapper._MARKER_TYPE
		};
	}

	/**
	 * Convierte la pieza que envía el API a la del front. Un icono, posición del título o destino del enlace desconocidos
	 * toman el valor por defecto, con un aviso por consola (criterio común a los mappers: nunca se rompe la carga).
	 * @param dto Pieza del API.
	 * @returns La pieza del front.
	 */
	public static ToModel(dto: BimModelVisualizationMarkerPieceDto): BimModelVisualizationMarkerPiece {
		const piece: BimModelVisualizationMarkerPiece = new BimModelVisualizationMarkerPiece(
			CheckUtils.IsNull(dto.id) ? ID_NUMERIC_UNDEFINED : dto.id,
			dto.title,
			BimModelPointMapper.ToModel(dto.position),
			VisualizationPieceAppearanceMapper.ToModel(dto.appearance),
			BimModelVisualizationMarkerPieceMapper.toIcon(dto.icon),
			dto.size,
			dto.anchor_id
		);

		piece.Description = dto.description;
		piece.DimWhenIdle = dto.dim_when_idle;
		piece.HighlightOnSelect = dto.highlight_on_select;
		piece.LayerOrder = dto.layer_order;
		piece.Link = dto.link;
		piece.LinkTarget = BimModelVisualizationMarkerPieceMapper.toLinkTarget(dto.link_target);
		piece.TextColor = new Color(dto.text_color);
		piece.TitlePosition = BimModelVisualizationMarkerPieceMapper.toTitlePosition(dto.title_position);

		return piece;
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PRIVATE STATIC METHODS

	/**
	 * Convierte el icono que envía el API.
	 * @param value Icono del API.
	 * @returns El icono, o la chincheta si no es uno conocido.
	 */
	private static toIcon(value: string): VisualizationMarkerIcon {
		let result: VisualizationMarkerIcon | null = null;

		for (const icon of Object.values(VisualizationMarkerIcon)) {
			if (icon === value) {
				result = icon;
			} else {
				// No es este icono
			}
		}

		if (CheckUtils.IsNull(result)) {
			console.warn(`BimModelVisualizationMarkerPieceMapper.toIcon() => icono desconocido: ${value}`);
			result = VisualizationMarkerIcon.PIN;
		} else {
			// Es un icono conocido
		}

		return result;
	}

	/**
	 * Convierte el destino del enlace que envía el API.
	 * @param value Destino del API.
	 * @returns El destino, o una ventana nueva si no es uno conocido.
	 */
	private static toLinkTarget(value: string): VisualizationMarkerLinkTarget {
		let result: VisualizationMarkerLinkTarget | null = null;

		for (const target of Object.values(VisualizationMarkerLinkTarget)) {
			if (target === value) {
				result = target;
			} else {
				// No es este destino
			}
		}

		if (CheckUtils.IsNull(result)) {
			console.warn(`BimModelVisualizationMarkerPieceMapper.toLinkTarget() => destino desconocido: ${value}`);
			result = VisualizationMarkerLinkTarget.NEW_WINDOW;
		} else {
			// Es un destino conocido
		}

		return result;
	}

	/**
	 * Convierte la posición del título que envía el API.
	 * @param value Posición del API.
	 * @returns La posición, o debajo del icono si no es una conocida.
	 */
	private static toTitlePosition(value: string): VisualizationMarkerTitlePosition {
		let result: VisualizationMarkerTitlePosition | null = null;

		for (const position of Object.values(VisualizationMarkerTitlePosition)) {
			if (position === value) {
				result = position;
			} else {
				// No es esta posición
			}
		}

		if (CheckUtils.IsNull(result)) {
			console.warn(`BimModelVisualizationMarkerPieceMapper.toTitlePosition() => posición desconocida: ${value}`);
			result = VisualizationMarkerTitlePosition.BELOW;
		} else {
			// Es una posición conocida
		}

		return result;
	}

	//#endregion PRIVATE STATIC METHODS
}

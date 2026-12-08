import { VisualizationPieceAppearanceDto } from 'src/app/shared/definitions/dtos.definitions';
import { Color } from 'src/app/shared/models/color/color.models';
import { VisualizationPieceAppearance } from 'src/app/shared/models/visualization/visualizationPieceAppearance.models';

/** Convierte, campo a campo, entre la apariencia de una pieza del front y la que envía y recibe el API. */
export class VisualizationPieceAppearanceMapper {
	//#region PUBLIC STATIC METHODS

	/**
	 * Convierte la apariencia del front a la que entiende el API.
	 * @param appearance Apariencia del front.
	 * @returns La apariencia para el API.
	 */
	public static ToDto(appearance: VisualizationPieceAppearance): VisualizationPieceAppearanceDto {
		return {
			color: appearance.Color.HexColor,
			opacity: appearance.Opacity,
			visible_through_model: appearance.VisibleThroughModel
		};
	}

	/**
	 * Convierte la apariencia que envía el API a la del front.
	 * @param dto Apariencia del API.
	 * @returns La apariencia del front.
	 */
	public static ToModel(dto: VisualizationPieceAppearanceDto): VisualizationPieceAppearance {
		const appearance: VisualizationPieceAppearance = new VisualizationPieceAppearance(new Color(dto.color));

		appearance.Opacity = dto.opacity;
		appearance.VisibleThroughModel = dto.visible_through_model;

		return appearance;
	}

	//#endregion PUBLIC STATIC METHODS
}

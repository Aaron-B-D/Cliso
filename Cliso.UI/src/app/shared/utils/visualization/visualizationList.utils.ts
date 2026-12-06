import { IconName } from 'src/app/shared/definitions/icons.definitions';
import { VisualizationListItem } from 'src/app/shared/definitions/visualization.definitions';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { IconsUtils } from 'src/app/shared/utils/icons.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';

/** Prepara las fichas de las listas de visualizaciones, para que todas las pantallas las muestren igual. */
export class VisualizationListUtils {
	//#region PUBLIC STATIC METHODS

	/**
	 * Crea la ficha de una visualización: su icono dice si es pública (compartir) o privada (candado).
	 * @param visualization Visualización de la ficha.
	 * @param selectedId Identificador de la visualización seleccionada en la lista.
	 * @returns La ficha, con su icono, su texto y si está seleccionada.
	 */
	public static CreateItem(visualization: Visualization, selectedId: number): VisualizationListItem {
		return {
			IconText: LanguageManager.GetText(visualization.IsPublic ? 'WEB_VISUALIZATION_PUBLIC' : 'WEB_VISUALIZATION_PRIVATE'),
			IconUrl: IconsUtils.GetUrl(visualization.IsPublic ? IconName.SHARE : IconName.LOCK),
			IsSelected: visualization.Id === selectedId,
			Visualization: visualization
		};
	}

	//#endregion PUBLIC STATIC METHODS
}

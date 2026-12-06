import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerSceneStyle } from 'src/app/shared/components/bimViewer/models/bimViewerSceneStyle.models';
import { BimViewerView } from 'src/app/shared/components/bimViewer/models/bimViewerView.models';
import { BimModelViewerStyle } from 'src/app/shared/models/bimModelViewer/bimModelViewerStyle.models';
import { Color } from 'src/app/shared/models/color/color.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { ColorUtils } from 'src/app/shared/utils/color/color.utils';

/**
 * Traduce entre los datos de la aplicación y los del visor 3D: colores, aspecto de la escena y la serialización en JSON de
 * las vistas de la cámara.
 */
export class BimModelViewerMapper {
	//#region PUBLIC STATIC METHODS

	/**
	 * Traduce el aspecto del visor de modelos al de la escena del visor 3D. El resaltado no es parte de la escena.
	 * @param style Aspecto del visor de modelos.
	 * @returns El aspecto de la escena.
	 */
	public static ToSceneStyle(style: BimModelViewerStyle): BimViewerSceneStyle {
		return new BimViewerSceneStyle(
			BimModelViewerMapper.ToViewerColor(style.BackgroundColor),
			BimModelViewerMapper.ToViewerColor(style.GridColor),
			style.GridPrimarySize,
			style.GridSecondarySize,
			style.GridVisible
		);
	}

	/**
	 * Traduce un color al hexadecimal opaco (#RRGGBB) que entiende el visor 3D. El canal alfa, si lo hay, se descarta.
	 * @param color Color.
	 * @returns El color en hexadecimal.
	 */
	public static ToViewerColor(color: Color): string {
		return ColorUtils.RgbToHex(color.RgbColor);
	}

	/**
	 * Recupera una vista de la cámara a partir de su serialización en JSON.
	 * @param obj Objeto leído del JSON.
	 * @returns La vista, o `null` si falta o la posición o el punto de mira no son válidos.
	 */
	public static ViewFromJson(obj: Partial<BimViewerView> | null | undefined): BimViewerView | null {
		let result: BimViewerView | null = null;
		const position: BimViewerPoint | null = BimModelViewerMapper.pointFromJson(obj?.Position);
		const target: BimViewerPoint | null = BimModelViewerMapper.pointFromJson(obj?.Target);

		if (!CheckUtils.IsNull(position) && !CheckUtils.IsNull(target)) {
			result = new BimViewerView(position, target);
		} else {
			// Sin vista guardada o no válida
		}

		return result;
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PRIVATE STATIC METHODS

	/**
	 * Recupera un punto a partir de su serialización en JSON.
	 * @param obj Objeto leído del JSON.
	 * @returns El punto, o `null` si falta o alguna coordenada no es un número finito.
	 */
	private static pointFromJson(obj: Partial<BimViewerPoint> | null | undefined): BimViewerPoint | null {
		let result: BimViewerPoint | null = null;

		if (
			typeof obj?.X === 'number' &&
			typeof obj.Y === 'number' &&
			typeof obj.Z === 'number' &&
			Number.isFinite(obj.X) &&
			Number.isFinite(obj.Y) &&
			Number.isFinite(obj.Z)
		) {
			result = new BimViewerPoint(obj.X, obj.Y, obj.Z);
		} else {
			// Sin punto guardado o no válido
		}

		return result;
	}

	//#endregion PRIVATE STATIC METHODS
}

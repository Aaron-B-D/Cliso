import { BimViewerView } from 'src/app/shared/components/bimViewer/models/bimViewerView.models';
import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { BimModelViewerStyle } from 'src/app/shared/models/bimModelViewer/bimModelViewerStyle.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { BimModelViewerMapper } from 'src/app/shared/utils/mappers/bimModelViewerMapper.utils';

/**
 * Configuración con la que se muestra un modelo en el visor: qué modelo es, qué visualización lleva elegida, su aspecto y las
 * vistas de la cámara. Su JSON es la propia clase (`JSON.stringify`) y `Convert` hace el camino inverso, para conservarla
 * entre sesiones.
 */
export class BimModelViewerConfiguration {
	//#region PUBLIC PROPERTIES

	/** Última posición de la cámara, a la que se vuelve al reabrir el modelo. Es `null` si aún no se ha movido. */
	public CurrentView: BimViewerView | null;

	/** Vista a la que vuelve la cámara al restaurar la vista. Es `null` si se usa la del encuadre automático del modelo. */
	public DefaultView: BimViewerView | null;

	/** Identificador del modelo BIM mostrado. */
	public ModelId: number;

	/** Aspecto del visor. */
	public Style: BimModelViewerStyle;

	/** Identificador de la visualización elegida. Es el identificador sin definir si no hay ninguna (modelo general). */
	public VisualizationId: number;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param modelId Identificador del modelo BIM mostrado.
	 * @param style Aspecto del visor.
	 * @param defaultView Vista a la que vuelve la cámara al restaurar la vista. `null` si se usa la del encuadre automático.
	 * @param currentView Última posición de la cámara. `null` si aún no se ha movido.
	 * @param visualizationId Identificador de la visualización elegida. Sin definir si no hay ninguna.
	 */
	constructor(
		modelId: number,
		style: BimModelViewerStyle = new BimModelViewerStyle(),
		defaultView: BimViewerView | null = null,
		currentView: BimViewerView | null = null,
		visualizationId: number = ID_NUMERIC_UNDEFINED
	) {
		this.CurrentView = currentView;
		this.DefaultView = defaultView;
		this.ModelId = modelId;
		this.Style = style;
		this.VisualizationId = visualizationId;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	/**
	 * Hace una copia de la configuración, para cambiarla sin tocar la original. Las vistas no se copian: no se modifican, se
	 * sustituyen.
	 * @returns La copia.
	 */
	public Clone(): BimModelViewerConfiguration {
		return new BimModelViewerConfiguration(
			this.ModelId,
			this.Style.Clone(),
			this.DefaultView,
			this.CurrentView,
			this.VisualizationId
		);
	}

	//#endregion PUBLIC METHODS

	//#region PUBLIC STATIC METHODS

	/**
	 * Recupera la configuración a partir de su serialización en JSON. Lo que falte en el aspecto, o no sea válido, toma el valor
	 * por defecto; una vista no válida queda en `null` y una visualización que falte, sin definir.
	 * @param obj Objeto leído del JSON.
	 * @returns La configuración, o `null` si no dice de qué modelo es.
	 */
	public static Convert(obj: Partial<BimModelViewerConfiguration> | null | undefined): BimModelViewerConfiguration | null {
		let result: BimModelViewerConfiguration | null = null;

		if (!CheckUtils.IsNullOrUndefined(obj) && CheckUtils.IsNumber(obj.ModelId)) {
			result = new BimModelViewerConfiguration(
				obj.ModelId,
				BimModelViewerStyle.Convert(obj.Style),
				BimModelViewerMapper.ViewFromJson(obj.DefaultView),
				BimModelViewerMapper.ViewFromJson(obj.CurrentView),
				CheckUtils.IsNumber(obj.VisualizationId) ? obj.VisualizationId : ID_NUMERIC_UNDEFINED
			);
		} else {
			console.warn('BimModelViewerConfiguration.Convert() => la configuración no indica el modelo');
		}

		return result;
	}

	//#endregion PUBLIC STATIC METHODS
}

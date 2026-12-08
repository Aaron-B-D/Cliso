//#region INTERFACES

/** Acciones que la pantalla de inicio deja hacer desde fuera. */
interface IHomeAccess {
	/**
	 * Vuelve a pedir los modelos y las visualizaciones.
	 * @param reopen `true` para reabrir con los datos nuevos el modelo que hubiera abierto en el visor; `false` si a continuación se va a
	 * mostrar otra cosa y reabrirlo sería cargarlo en balde.
	 */
	Refresh(reopen: boolean): Promise<void>;

	/**
	 * Abre un modelo en el visor, con todas sus visualizaciones.
	 * @param modelId Identificador del modelo.
	 */
	ShowModel(modelId: number): void;

	/**
	 * Abre una visualización en el visor, sola sobre su modelo.
	 * @param visualizationId Identificador de la visualización.
	 */
	ShowVisualization(visualizationId: number): void;
}

//#endregion INTERFACES

export { type IHomeAccess };

/** Resaltado de elementos del modelo: qué elementos se pintan y de qué color. */
export class BimViewerHighlight {
	//#region PUBLIC PROPERTIES

	/** Color del resaltado, en hexadecimal. */
	public Color: string;

	/** Identificadores locales, dentro del modelo, de los elementos resaltados. */
	public LocalIds: number[];

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param localIds Identificadores locales de los elementos resaltados.
	 * @param color Color del resaltado, en hexadecimal.
	 */
	constructor(localIds: number[], color: string) {
		this.Color = color;
		this.LocalIds = localIds;
	}

	//#endregion CONSTRUCTOR
}

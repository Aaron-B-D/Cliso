/** Punto en coordenadas de pantalla, en píxeles. */
export class BimViewerScreenPoint {
	//#region PUBLIC PROPERTIES

	/** Posición horizontal, en píxeles. */
	public X: number;

	/** Posición vertical, en píxeles. */
	public Y: number;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param x Posición horizontal, en píxeles.
	 * @param y Posición vertical, en píxeles.
	 */
	constructor(x: number, y: number) {
		this.X = x;
		this.Y = y;
	}

	//#endregion CONSTRUCTOR
}

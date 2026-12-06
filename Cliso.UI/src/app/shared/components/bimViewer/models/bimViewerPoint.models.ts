/** Punto del espacio 3D, en coordenadas del mundo. */
export class BimViewerPoint {
	//#region PUBLIC PROPERTIES

	/** Coordenada X. */
	public X: number;

	/** Coordenada Y. */
	public Y: number;

	/** Coordenada Z. */
	public Z: number;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param x Coordenada X.
	 * @param y Coordenada Y.
	 * @param z Coordenada Z.
	 */
	constructor(x: number, y: number, z: number) {
		this.X = x;
		this.Y = y;
		this.Z = z;
	}

	//#endregion CONSTRUCTOR
}

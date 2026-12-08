import { ICloneable } from 'src/app/shared/interfaces/cloneable.interface';

/** Punto del modelo BIM: una coordenada en el espacio 3D, en coordenadas del mundo. */
export class BimModelPoint implements ICloneable<BimModelPoint> {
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

	//#region PUBLIC METHODS

	/**
	 * Hace una copia del punto para editarla sin tocar el original.
	 * @returns La copia.
	 */
	public Clone(): BimModelPoint {
		return new BimModelPoint(this.X, this.Y, this.Z);
	}

	//#endregion PUBLIC METHODS
}

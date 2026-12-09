import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { ICloneable } from 'src/app/shared/interfaces/cloneable.interface';
import { BimModelPoint } from 'src/app/shared/models/visualization/bimModelPoint.models';

/** Punto con nombre del modelo BIM: una coordenada con un nombre y una descripción propios, para distinguirlo de los demás de su pieza. */
export class BimModelNamedPoint extends BimModelPoint implements ICloneable<BimModelNamedPoint> {
	//#region PUBLIC CONSTANTS

	/** Longitud máxima de la descripción de un punto. */
	public static readonly MAX_DESCRIPTION_LENGTH: number = 1000;

	/** Longitud máxima del nombre de un punto. */
	public static readonly MAX_NAME_LENGTH: number = 100;

	//#endregion PUBLIC CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Descripción del punto. Vacía si no tiene. */
	public Description: string;

	/** Nombre del punto, para distinguirlo en la lista. Vacío si no tiene. */
	public Name: string;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param x Coordenada X.
	 * @param y Coordenada Y.
	 * @param z Coordenada Z.
	 * @param name Nombre del punto. Si no se da, vacío.
	 * @param description Descripción del punto. Si no se da, vacía.
	 */
	constructor(x: number, y: number, z: number, name: string = STRING_UNDEFINED, description: string = STRING_UNDEFINED) {
		super(x, y, z);
		this.Description = description;
		this.Name = name;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	/**
	 * Hace una copia del punto para editarla sin tocar el original.
	 * @returns La copia.
	 */
	public override Clone(): BimModelNamedPoint {
		return new BimModelNamedPoint(this.X, this.Y, this.Z, this.Name, this.Description);
	}

	//#endregion PUBLIC METHODS
}

import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';

/** Punto de una multilínea: una coordenada del modelo BIM con un nombre y una descripción propios. */
export class BimModelVisualizationPolylinePoint extends BimViewerPoint {
	//#region PUBLIC PROPERTIES

	/** Descripción del punto. Vacía si no tiene. */
	public Description: string;

	/** Nombre del punto, para distinguirlo en la lista. Vacío si no tiene (se muestra «Punto N»). */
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
	public Clone(): BimModelVisualizationPolylinePoint {
		return new BimModelVisualizationPolylinePoint(this.X, this.Y, this.Z, this.Name, this.Description);
	}

	//#endregion PUBLIC METHODS
}

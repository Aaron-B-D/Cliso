import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';

/** Lo que hay bajo el puntero en el modelo: el punto del mundo y el elemento del modelo al que pertenece. */
export class BimViewerHit {
	//#region PUBLIC PROPERTIES

	/** Identificador global (GlobalId del IFC) del elemento alcanzado. Vacío si el elemento no lo tiene. */
	public Guid: string;

	/** Identificador local, dentro del modelo, del elemento alcanzado. */
	public LocalId: number;

	/** Coordenada del mundo alcanzada. */
	public Point: BimViewerPoint;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param point Coordenada del mundo alcanzada.
	 * @param localId Identificador local, dentro del modelo, del elemento alcanzado.
	 * @param guid Identificador global del elemento alcanzado. Vacío si no lo tiene.
	 */
	constructor(point: BimViewerPoint, localId: number, guid: string) {
		this.Guid = guid;
		this.LocalId = localId;
		this.Point = point;
	}

	//#endregion CONSTRUCTOR
}

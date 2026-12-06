import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';

/** Vista de la cámara: dónde está y hacia qué punto mira, en coordenadas del mundo. */
export class BimViewerView {
	//#region PUBLIC PROPERTIES

	/** Dónde está la cámara. */
	public Position: BimViewerPoint;

	/** Punto hacia el que mira la cámara. */
	public Target: BimViewerPoint;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param position Dónde está la cámara.
	 * @param target Punto hacia el que mira la cámara.
	 */
	constructor(position: BimViewerPoint, target: BimViewerPoint) {
		this.Position = position;
		this.Target = target;
	}

	//#endregion CONSTRUCTOR
}

import { BimViewerScreenPoint } from 'src/app/shared/components/bimViewer/models/bimViewerScreenPoint.models';

/** Línea ya proyectada a la pantalla: lo que hace falta para saber si un clic cae sobre ella. */
export class BimViewerScreenLine {
	//#region PUBLIC PROPERTIES

	/** Identificador de la línea que se ha proyectado. */
	public Id: string;

	/** Puntos de la línea en pantalla, en el orden en que se unen. */
	public Points: BimViewerScreenPoint[];

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param id Identificador de la línea.
	 * @param points Puntos de la línea en pantalla, en el orden en que se unen.
	 */
	constructor(id: string, points: BimViewerScreenPoint[]) {
		this.Id = id;
		this.Points = points;
	}

	//#endregion CONSTRUCTOR
}

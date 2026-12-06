import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { VisualizationPieceType } from 'src/app/shared/definitions/visualization.definitions';

/**
 * Pieza de una visualización: lo que se muestra sobre el modelo BIM. Establece el contrato común de todos los tipos de
 * pieza; cada tipo lo implementa con sus datos, de modo que quien trabaja con piezas no necesita distinguir de qué tipo es cada una.
 */
export abstract class VisualizationPiece {
	//#region PUBLIC PROPERTIES

	/** Identificador de la pieza. Es el identificador sin definir mientras la pieza no se ha guardado. */
	public Id: number;

	/**
	 * Identificador de la pieza mientras se edita, distinto del `Id` del API (que una pieza nueva aún no tiene) y prácticamente
	 * único (hora y número al azar). Es el que usan las listas y el visor para saber de qué pieza hablan; sus copias lo conservan.
	 */
	public LocalId: string;

	/** Tipo de la pieza. */
	public readonly Type: VisualizationPieceType;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param id Identificador de la pieza.
	 * @param type Tipo de la pieza.
	 */
	constructor(id: number, type: VisualizationPieceType) {
		this.Id = id;
		this.LocalId = VisualizationPiece.createLocalId();
		this.Type = type;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	/**
	 * Hace una copia de la pieza, de su mismo tipo, para editarla sin tocar la original. La copia conserva el identificador local.
	 * @returns La copia.
	 */
	public Clone(): VisualizationPiece {
		const clone: VisualizationPiece = this.createCopy();

		clone.LocalId = this.LocalId;

		return clone;
	}

	/**
	 * Devuelve el punto del modelo al que llevar la vista para encontrar la pieza.
	 * @returns El punto, en coordenadas del mundo, o `null` si la pieza no tiene un lugar en el modelo.
	 */
	public abstract GetFocusPoint(): BimViewerPoint | null;

	/**
	 * Devuelve el nombre propio de la pieza, con el que se muestra en las listas.
	 * @returns El nombre, o una cadena vacía si la pieza no tiene.
	 */
	public abstract GetLabel(): string;

	/**
	 * Devuelve cómo se pinta la pieza en el visor 3D. El visor avisa de ella con su `LocalId` al seleccionarla o moverla.
	 * @returns Los marcadores con los que se pinta; vacío si este tipo de pieza no se pinta en el visor.
	 */
	public abstract GetViewerMarkers(): BimViewerMarker[];

	/**
	 * Lleva la pieza a un punto del modelo, tras arrastrarla o al recolocarla sobre otro elemento del modelo.
	 * @param point Punto del modelo, en coordenadas del mundo.
	 * @param elementId Identificador local del elemento del modelo que hay en ese punto.
	 */
	public abstract Move(point: BimViewerPoint, elementId: number): void;

	//#endregion PUBLIC METHODS

	//#region PROTECTED METHODS

	/**
	 * Crea una copia de los datos propios del tipo de pieza. El identificador local lo copia `Clone`.
	 * @returns La copia, con otro identificador local.
	 */
	protected abstract createCopy(): VisualizationPiece;

	//#endregion PROTECTED METHODS

	//#region PRIVATE STATIC METHODS

	/**
	 * Crea un identificador local nuevo: la hora y un número al azar en base 36, que no se repite entre las piezas de una sesión.
	 * @returns El identificador.
	 */
	private static createLocalId(): string {
		return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
	}

	//#endregion PRIVATE STATIC METHODS
}

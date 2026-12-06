import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import {
	VisualizationPieceListItem,
	VisualizationPieceType,
	VisualizationPieceTypeInfo
} from 'src/app/shared/definitions/visualization.definitions';
import { TryGetResult } from 'src/app/shared/models/common/tryGetResult.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { StringUtils } from 'src/app/shared/utils/string.utils';
import { VisualizationPieceTypes } from 'src/app/shared/utils/visualization/visualizationPieceTypes.utils';

/**
 * Sesión de trabajo con las piezas de una visualización: la lista con la que se trabaja y la pieza seleccionada. Añade, mueve y
 * quita piezas sobre esa lista y calcula lo que se muestra de ella (fichas y marcadores del visor). No sabe de pantallas ni de
 * permisos: quien la usa decide cuándo se puede cambiar.
 */
class VisualizationPiecesSession {
	//#region PRIVATE CONSTANTS

	/** Nombre por defecto de una pieza, con el nombre de su tipo en `{0}` y su número en `{1}`. */
	private readonly _DEFAULT_NAME_TEXT: string = LanguageManager.GetText('BMW_DEFAULT_NAME');

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Piezas con las que se trabaja. Es `null` mientras no están cargadas: no hay nada que mostrar ni cambiar. */
	public Pieces: VisualizationPiece[] | null = null;

	/** Identificador local (`LocalId`) de la pieza seleccionada. Es `null` si no hay ninguna. */
	public SelectedPieceId: string | null = null;

	//#endregion PUBLIC PROPERTIES

	//#region PUBLIC METHODS

	/**
	 * Crea una pieza del tipo elegido donde se ha hecho clic en el modelo, la añade a la lista y la selecciona.
	 * @param type Tipo de la pieza a crear. Con `null`, no se crea ninguna.
	 * @param hit Lo alcanzado en el modelo con el clic.
	 * @returns La pieza creada, o `null` si no hay lista de piezas o no se sabe crear el tipo.
	 */
	public Add(type: VisualizationPieceType | null, hit: BimViewerHit): VisualizationPiece | null {
		const info: VisualizationPieceTypeInfo | null = CheckUtils.IsNull(type) ? null : this.getTypeInfo(type);
		let result: VisualizationPiece | null = null;

		if (!CheckUtils.IsNull(this.Pieces) && !CheckUtils.IsNull(info)) {
			// El título por defecto es el nombre del tipo con el primer número que no esté ya en uso
			result = info.Create(hit, this.getFreeDefaultName(info.Name, this.Pieces));
			this.Pieces.push(result);
			this.SelectedPieceId = result.LocalId;
		} else {
			// No hay piezas con las que trabajar o no se está colocando ningún tipo
		}

		return result;
	}

	/**
	 * Quita de la lista la pieza seleccionada.
	 * @returns `true` si se ha quitado alguna.
	 */
	public DeleteSelected(): boolean {
		const index: number = this.findSelectedIndex();
		let result: boolean = false;

		if (!CheckUtils.IsNull(this.Pieces) && index >= 0) {
			this.Pieces.splice(index, 1);
			this.SelectedPieceId = null;
			result = true;
		} else {
			// No hay ninguna pieza seleccionada que quitar
		}

		return result;
	}

	/**
	 * Busca una pieza por su identificador local, que es también el del marcador con el que se pinta en el visor.
	 * @param localId Identificador local de la pieza.
	 * @returns La pieza, o `undefined` si no hay ninguna con ese identificador.
	 */
	public Find(localId: string): VisualizationPiece | undefined {
		const result: VisualizationPiece | undefined = this.Pieces?.find(
			(piece: VisualizationPiece): boolean => piece.LocalId === localId
		);

		if (CheckUtils.IsUndefined(result)) {
			console.warn(`VisualizationPiecesSession.Find() => identificador de pieza desconocido: ${localId}`);
		} else {
			// La pieza existe
		}

		return result;
	}

	/** Devuelve las fichas de las piezas para su lista. */
	public GetItems(): VisualizationPieceListItem[] {
		const pieces: VisualizationPiece[] = CheckUtils.IsNull(this.Pieces) ? [] : this.Pieces;

		return pieces.map((piece: VisualizationPiece, index: number): VisualizationPieceListItem => {
			const info: VisualizationPieceTypeInfo | null = this.getTypeInfo(piece.Type);
			const typeName: string = CheckUtils.IsNull(info) ? piece.Type : info.Name;

			return {
				IconText: typeName,
				IconUrl: CheckUtils.IsNull(info) ? STRING_UNDEFINED : info.IconUrl,
				Id: piece.LocalId,
				IsSelected: piece.LocalId === this.SelectedPieceId,
				Name: this.getPieceName(piece, index),
				TypeName: typeName
			};
		});
	}

	/** Devuelve los marcadores con los que se pintan las piezas en el visor; las que no se pintan no aportan ninguno. */
	public GetMarkers(): BimViewerMarker[] {
		const pieces: VisualizationPiece[] = CheckUtils.IsNull(this.Pieces) ? [] : this.Pieces;
		const result: BimViewerMarker[] = [];

		pieces.forEach((piece: VisualizationPiece): void => {
			result.push(...piece.GetViewerMarkers());
		});

		return result;
	}

	/** Devuelve la pieza seleccionada, o `null` si no hay ninguna. */
	public GetSelected(): VisualizationPiece | null {
		const pieces: VisualizationPiece[] = CheckUtils.IsNull(this.Pieces) ? [] : this.Pieces;

		return pieces.find((piece: VisualizationPiece): boolean => piece.LocalId === this.SelectedPieceId) ?? null;
	}

	/** `true` si hay una lista de piezas con la que trabajar. */
	public HasPieces(): boolean {
		return !CheckUtils.IsNull(this.Pieces);
	}

	/**
	 * Mueve una pieza a otro punto del modelo.
	 * @param localId Identificador local de la pieza.
	 * @param point Punto del mundo al que se lleva.
	 * @param anchorId Identificador local del elemento al que queda anclada.
	 * @returns `true` si la pieza existe y se ha movido.
	 */
	public Move(localId: string, point: BimViewerPoint, anchorId: number): boolean {
		const piece: VisualizationPiece | undefined = this.Find(localId);
		let result: boolean = false;

		if (CheckUtils.IsUndefined(piece)) {
			// La pieza ya no existe
		} else {
			piece.Move(point, anchorId);
			result = true;
		}

		return result;
	}

	/**
	 * Selecciona una pieza.
	 * @param localId Identificador local de la pieza. Con `null`, no queda ninguna seleccionada.
	 */
	public Select(localId: string | null): void {
		this.SelectedPieceId = localId;
	}

	/**
	 * Pone la lista de piezas con la que se trabaja: se parte de cero y sin selección.
	 * @param pieces Piezas. Con `null` (aún no cargadas) no hay nada que mostrar ni cambiar.
	 */
	public SetPieces(pieces: VisualizationPiece[] | null): void {
		this.Pieces = pieces;
		this.SelectedPieceId = null;
	}

	//#endregion PUBLIC METHODS

	//#region PRIVATE METHODS

	/** Devuelve la posición de la pieza seleccionada en la lista, o -1 si no hay ninguna. */
	private findSelectedIndex(): number {
		const selectedId: string | null = this.SelectedPieceId;

		return CheckUtils.IsNull(this.Pieces) || CheckUtils.IsNull(selectedId)
			? -1
			: this.Pieces.findIndex((piece: VisualizationPiece): boolean => piece.LocalId === selectedId);
	}

	/**
	 * Devuelve el nombre por defecto de una pieza: el nombre de su tipo con el número que le toca en la lista.
	 * @param typeName Nombre del tipo de la pieza.
	 * @param index Posición de la pieza en la lista.
	 */
	private getDefaultName(typeName: string, index: number): string {
		return StringUtils.Format(this._DEFAULT_NAME_TEXT, [typeName, String(index + 1)]);
	}

	/**
	 * Devuelve el primer nombre por defecto que no lleva ya ninguna pieza, para que al borrar una no nazca otra con el mismo nombre.
	 * @param typeName Nombre del tipo de la pieza.
	 * @param pieces Piezas de la lista.
	 */
	private getFreeDefaultName(typeName: string, pieces: VisualizationPiece[]): string {
		let index: number = pieces.length;
		let result: string = this.getDefaultName(typeName, index);

		while (pieces.some((piece: VisualizationPiece): boolean => piece.GetLabel() === result)) {
			index++;
			result = this.getDefaultName(typeName, index);
		}

		return result;
	}

	/**
	 * Devuelve el nombre con el que se muestra una pieza en la lista.
	 * @param piece Pieza.
	 * @param index Posición de la pieza en la lista.
	 */
	private getPieceName(piece: VisualizationPiece, index: number): string {
		const info: VisualizationPieceTypeInfo | null = this.getTypeInfo(piece.Type);
		let result: string = piece.GetLabel();

		if (CheckUtils.IsEmptyString(result)) {
			// Sin nombre propio, el nombre es el del tipo con su número
			result = this.getDefaultName(CheckUtils.IsNull(info) ? piece.Type : info.Name, index);
		} else {
			// La pieza tiene su propio nombre
		}

		return result;
	}

	/**
	 * Busca el registro de un tipo de pieza en el catálogo.
	 * @param type Tipo de la pieza.
	 * @returns El registro del tipo, o `null` si no está en el catálogo (la pieza se muestra con el texto del tipo).
	 */
	private getTypeInfo(type: string): VisualizationPieceTypeInfo | null {
		const found: TryGetResult<VisualizationPieceTypeInfo> = VisualizationPieceTypes.TryGet(type);

		return found.Success ? (found.Result as VisualizationPieceTypeInfo) : null;
	}

	//#endregion PRIVATE METHODS
}

export { VisualizationPiecesSession };

import { BimModelVisualizationPolylinePiece } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePiece.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { StringUtils } from 'src/app/shared/utils/string.utils';
import { ValidationResult } from 'src/app/validators/common/validationResult/validationResult.models';
import { ValidatorBase } from 'src/app/validators/common/validatorBase/validatorBase.validator';

/** Valida una pieza de multilínea al guardar. */
export class PolylinePieceValidator extends ValidatorBase {
	//#region PUBLIC CONSTANTS

	/** Identificador del campo de los puntos. */
	public static readonly POINTS: string = 'Points';

	/** Máximo de puntos de una multilínea (el que admite el API). */
	public static readonly MAX_POINTS: number = 500;

	/** Mínimo de puntos de una multilínea: con uno solo no hay línea. */
	public static readonly MIN_POINTS: number = 2;

	//#endregion PUBLIC CONSTANTS

	//#region PRIVATE CONSTANTS

	/** Nombre del campo de los puntos, como lo ve el usuario, cuando la multilínea no tiene título. */
	private readonly _POINTS_TEXT: string = LanguageManager.GetText('WEB_POINTS');

	/** Nombre del campo de los puntos con el título de la multilínea en `{0}`, para distinguirla de las demás. */
	private readonly _POINTS_OF_PIECE_TEXT: string = LanguageManager.GetText('VLP_POINTS_OF_PIECE');

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC METHODS

	/**
	 * Valida la multilínea.
	 * @param piece Pieza de tipo multilínea.
	 * @returns Las reglas rotas: debe tener entre 2 y 500 puntos.
	 */
	public Validate(piece: VisualizationPiece): ValidationResult {
		const result: ValidationResult = new ValidationResult();
		const polyline: BimModelVisualizationPolylinePiece = piece as BimModelVisualizationPolylinePiece;
		const fieldText: string = CheckUtils.IsEmptyString(polyline.Title)
			? this._POINTS_TEXT
			: StringUtils.Format(this._POINTS_OF_PIECE_TEXT, [polyline.Title]);

		this.checkRange(
			result,
			PolylinePieceValidator.POINTS,
			fieldText,
			PolylinePieceValidator.MIN_POINTS,
			PolylinePieceValidator.MAX_POINTS,
			polyline.Points.length
		);

		return result;
	}

	//#endregion PUBLIC METHODS
}

import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { BimModel } from 'src/app/shared/models/bimModel/bimModel.models';

/** Operaciones comunes con modelos BIM que no pertenecen a la propia clase. */
export class BimModelUtils {
	//#region PUBLIC STATIC METHODS

	/**
	 * Crea un modelo sin guardar, sin datos y sin fichero.
	 * @returns El modelo vacío.
	 */
	public static CreateEmpty(): BimModel {
		return new BimModel(ID_NUMERIC_UNDEFINED, STRING_UNDEFINED, STRING_UNDEFINED, STRING_UNDEFINED, STRING_UNDEFINED, 0);
	}

	//#endregion PUBLIC STATIC METHODS
}

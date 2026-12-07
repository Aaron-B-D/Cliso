import { PasswordRequirement } from 'src/app/shared/definitions/user.definitions';

/** Requisitos de la contraseña que el API ha dicho que no se cumplen. */
export class PasswordRequirements {
	//#region PUBLIC PROPERTIES

	/** Requisitos incumplidos. Vacío si el rechazo no fue por la contraseña. */
	public Unmet: PasswordRequirement[];

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param unmet Requisitos incumplidos.
	 */
	constructor(unmet: PasswordRequirement[]) {
		this.Unmet = unmet;
	}

	//#endregion CONSTRUCTOR
}

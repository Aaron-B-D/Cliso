import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { StringUtils } from 'src/app/shared/utils/string.utils';
import { BrokenRule } from 'src/app/validators/common/brokenRule/brokenRule.models';
import { BrokenRuleType } from 'src/app/validators/common/validation.definitions';

/** Regla rota: un fichero supera el tamaño máximo. El mensaje dice qué fichero era y cuál es el máximo, en megabytes. */
export class FileTooLargeBrokenRule extends BrokenRule {
	//#region PUBLIC PROPERTIES

	/** Nombre del fichero rechazado. */
	public FileName: string;

	/** Tamaño máximo permitido, en megabytes. */
	public MaxMegabytes: number;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param field Identificador del campo del formulario al que afecta.
	 * @param fileName Nombre del fichero rechazado.
	 * @param maxMegabytes Tamaño máximo permitido, en megabytes.
	 */
	constructor(field: string, fileName: string, maxMegabytes: number) {
		// El mensaje habla del fichero, no del campo: no necesita el nombre del campo
		super(BrokenRuleType.FILE_TOO_LARGE, field, STRING_UNDEFINED);

		this.FileName = fileName;
		this.MaxMegabytes = maxMegabytes;
	}

	//#endregion CONSTRUCTOR

	//#region PUBLIC METHODS

	public GetMessage(): string {
		return StringUtils.Format(LanguageManager.GetText('VALIDATION_FILE_TOO_LARGE'), [this.FileName, String(this.MaxMegabytes)]);
	}

	//#endregion PUBLIC METHODS
}

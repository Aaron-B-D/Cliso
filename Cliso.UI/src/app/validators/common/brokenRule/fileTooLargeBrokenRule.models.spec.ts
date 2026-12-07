import { FileTooLargeBrokenRule } from 'src/app/validators/common/brokenRule/fileTooLargeBrokenRule.models';
import { BrokenRuleType } from 'src/app/validators/common/validation.definitions';

describe('FileTooLargeBrokenRule', () => {
	it('tiene el tipo FILE_TOO_LARGE', () => {
		const rule: FileTooLargeBrokenRule = new FileTooLargeBrokenRule('file', 'modelo.ifc', 10240);

		expect(rule.Type).toBe(BrokenRuleType.FILE_TOO_LARGE);
	});

	it('genera el mensaje con el nombre del fichero y el máximo en megabytes en castellano', () => {
		const rule: FileTooLargeBrokenRule = new FileTooLargeBrokenRule('file', 'modelo.ifc', 10240);

		expect(rule.GetMessage()).toBe('El fichero «modelo.ifc» supera el tamaño máximo permitido (10240 MB)');
	});
});

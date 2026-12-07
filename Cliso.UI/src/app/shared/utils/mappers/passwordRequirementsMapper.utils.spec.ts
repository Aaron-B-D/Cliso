import { PasswordRequirement } from 'src/app/shared/definitions/user.definitions';
import { PasswordRequirements } from 'src/app/shared/models/user/passwordRequirements.models';
import { PasswordRequirementsMapper } from 'src/app/shared/utils/mappers/passwordRequirementsMapper.utils';

describe('PasswordRequirementsMapper.ToModel', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	it('convierte los códigos conocidos', () => {
		const result: PasswordRequirements = PasswordRequirementsMapper.ToModel({ requirements: ['DIGIT', 'MIN_LENGTH'] });

		expect(result.Unmet).toEqual([PasswordRequirement.DIGIT, PasswordRequirement.MIN_LENGTH]);
	});

	it('descarta un código desconocido con un aviso', () => {
		const result: PasswordRequirements = PasswordRequirementsMapper.ToModel({ requirements: ['SYMBOL', 'OTRO'] });

		expect(result.Unmet).toEqual([PasswordRequirement.SYMBOL]);
		expect(console.warn).toHaveBeenCalledTimes(1);
	});

	it('devuelve vacío si el cuerpo no trae la lista', () => {
		expect(PasswordRequirementsMapper.ToModel({ detail: 'x' }).Unmet).toEqual([]);
		expect(PasswordRequirementsMapper.ToModel({ requirements: 'DIGIT' }).Unmet).toEqual([]);
		expect(PasswordRequirementsMapper.ToModel(null).Unmet).toEqual([]);
		expect(PasswordRequirementsMapper.ToModel('texto').Unmet).toEqual([]);
	});
});

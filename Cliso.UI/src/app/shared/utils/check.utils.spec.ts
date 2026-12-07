import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { CheckUtils } from 'src/app/shared/utils/check.utils';

describe('CheckUtils', () => {
	describe('IsEmptyString', () => {
		it('es true con el texto vacío y con solo espacios o tabuladores', () => {
			expect(CheckUtils.IsEmptyString('')).toBeTrue();
			expect(CheckUtils.IsEmptyString('   ')).toBeTrue();
			expect(CheckUtils.IsEmptyString('\t\n')).toBeTrue();
		});

		it('es false si hay algún carácter visible', () => {
			expect(CheckUtils.IsEmptyString('a')).toBeFalse();
			expect(CheckUtils.IsEmptyString(' a ')).toBeFalse();
			expect(CheckUtils.IsEmptyString('0')).toBeFalse();
		});
	});

	describe('IsNull, IsUndefined e IsNullOrUndefined', () => {
		it('IsNull solo es true con null', () => {
			expect(CheckUtils.IsNull(null)).toBeTrue();
			expect(CheckUtils.IsNull(undefined)).toBeFalse();
			expect(CheckUtils.IsNull(0)).toBeFalse();
			expect(CheckUtils.IsNull('')).toBeFalse();
		});

		it('IsUndefined solo es true con undefined', () => {
			expect(CheckUtils.IsUndefined(undefined)).toBeTrue();
			expect(CheckUtils.IsUndefined(null)).toBeFalse();
			expect(CheckUtils.IsUndefined(0)).toBeFalse();
		});

		it('IsNullOrUndefined es true con null y undefined, y false con valores "falsos" como 0, "" o false', () => {
			expect(CheckUtils.IsNullOrUndefined(null)).toBeTrue();
			expect(CheckUtils.IsNullOrUndefined(undefined)).toBeTrue();
			expect(CheckUtils.IsNullOrUndefined(0)).toBeFalse();
			expect(CheckUtils.IsNullOrUndefined('')).toBeFalse();
			expect(CheckUtils.IsNullOrUndefined(false)).toBeFalse();
		});
	});

	describe('IsNullOrUndefinedArray', () => {
		it('es true con null y con undefined', () => {
			expect(CheckUtils.IsNullOrUndefinedArray(null, false)).toBeTrue();
			expect(CheckUtils.IsNullOrUndefinedArray(undefined, false)).toBeTrue();
		});

		it('una lista vacía cuenta como nula solo si se pide', () => {
			expect(CheckUtils.IsNullOrUndefinedArray([], true)).toBeTrue();
			expect(CheckUtils.IsNullOrUndefinedArray([], false)).toBeFalse();
		});

		it('una lista con elementos nunca es nula', () => {
			expect(CheckUtils.IsNullOrUndefinedArray([1], true)).toBeFalse();
			expect(CheckUtils.IsNullOrUndefinedArray([1], false)).toBeFalse();
		});
	});

	describe('IsNullOrUndefinedNumber', () => {
		it('es true con null y con undefined', () => {
			expect(CheckUtils.IsNullOrUndefinedNumber(null, true)).toBeTrue();
			expect(CheckUtils.IsNullOrUndefinedNumber(undefined, true)).toBeTrue();
		});

		it('el cero cuenta como nulo solo si no se tolera', () => {
			expect(CheckUtils.IsNullOrUndefinedNumber(0, false)).toBeTrue();
			expect(CheckUtils.IsNullOrUndefinedNumber(0, true)).toBeFalse();
		});

		it('un número distinto de cero (también negativo) nunca es nulo', () => {
			expect(CheckUtils.IsNullOrUndefinedNumber(5, false)).toBeFalse();
			expect(CheckUtils.IsNullOrUndefinedNumber(-1, false)).toBeFalse();
		});
	});

	describe('IsNullOrUndefinedString', () => {
		it('es true con null y con undefined', () => {
			expect(CheckUtils.IsNullOrUndefinedString(null, true)).toBeTrue();
			expect(CheckUtils.IsNullOrUndefinedString(undefined, true)).toBeTrue();
		});

		it('el texto vacío cuenta como nulo solo si no se tolera', () => {
			expect(CheckUtils.IsNullOrUndefinedString('', false)).toBeTrue();
			expect(CheckUtils.IsNullOrUndefinedString('', true)).toBeFalse();
		});

		it('un texto con espacios no se considera vacío', () => {
			expect(CheckUtils.IsNullOrUndefinedString(' ', false)).toBeFalse();
		});

		it('un texto con contenido nunca es nulo', () => {
			expect(CheckUtils.IsNullOrUndefinedString('a', false)).toBeFalse();
		});
	});

	describe('IsNumber', () => {
		it('es true con números, incluidos 0, negativos y decimales', () => {
			expect(CheckUtils.IsNumber(0)).toBeTrue();
			expect(CheckUtils.IsNumber(-3.5)).toBeTrue();
			expect(CheckUtils.IsNumber(Infinity)).toBeTrue();
		});

		it('es false con NaN', () => {
			expect(CheckUtils.IsNumber(NaN)).toBeFalse();
		});

		it('es false con textos numéricos y con otros tipos', () => {
			expect(CheckUtils.IsNumber('5')).toBeFalse();
			expect(CheckUtils.IsNumber(null)).toBeFalse();
			expect(CheckUtils.IsNumber(undefined)).toBeFalse();
			expect(CheckUtils.IsNumber(true)).toBeFalse();
		});
	});

	describe('IsValidNumericId', () => {
		it('es true con un número distinto del identificador sin definir', () => {
			expect(CheckUtils.IsValidNumericId(1)).toBeTrue();
			expect(CheckUtils.IsValidNumericId(0)).toBeTrue();
		});

		it('es false con el identificador sin definir', () => {
			expect(CheckUtils.IsValidNumericId(ID_NUMERIC_UNDEFINED)).toBeFalse();
		});

		it('es false con lo que no es un número', () => {
			expect(CheckUtils.IsValidNumericId(NaN)).toBeFalse();
			expect(CheckUtils.IsValidNumericId('1')).toBeFalse();
			expect(CheckUtils.IsValidNumericId(null)).toBeFalse();
			expect(CheckUtils.IsValidNumericId(undefined)).toBeFalse();
		});
	});
});

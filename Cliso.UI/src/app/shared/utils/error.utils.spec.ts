import { ErrorUtils } from 'src/app/shared/utils/error.utils';

describe('ErrorUtils.GetMessage', () => {
	it('devuelve el mensaje de un Error', () => {
		expect(ErrorUtils.GetMessage(new Error('fallo'))).toBe('fallo');
	});

	it('devuelve el mensaje de una subclase de Error', () => {
		expect(ErrorUtils.GetMessage(new TypeError('tipo'))).toBe('tipo');
	});

	it('devuelve el mensaje de un objeto que no es un Error pero tiene message', () => {
		expect(ErrorUtils.GetMessage({ message: 'http 500', status: 500 })).toBe('http 500');
	});

	it('convierte a texto el message si no es un texto', () => {
		expect(ErrorUtils.GetMessage({ message: 42 })).toBe('42');
	});

	it('convierte a texto un valor que no es un objeto', () => {
		expect(ErrorUtils.GetMessage('texto suelto')).toBe('texto suelto');
		expect(ErrorUtils.GetMessage(7)).toBe('7');
		expect(ErrorUtils.GetMessage(undefined)).toBe('undefined');
	});

	it('convierte a texto null (que es de tipo object pero no tiene message)', () => {
		expect(ErrorUtils.GetMessage(null)).toBe('null');
	});

	it('convierte a texto un objeto sin message', () => {
		expect(ErrorUtils.GetMessage({ code: 1 })).toBe('[object Object]');
	});
});

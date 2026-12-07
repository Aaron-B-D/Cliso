import { StringUtils } from 'src/app/shared/utils/string.utils';

describe('StringUtils.Format', () => {
	it('sustituye un marcador por su valor', () => {
		expect(StringUtils.Format('Mostrar {0}', ['modelos'])).toBe('Mostrar modelos');
	});

	it('sustituye varios marcadores por orden de índice, no de aparición', () => {
		expect(StringUtils.Format('{1} y {0}', ['a', 'b'])).toBe('b y a');
	});

	it('sustituye todas las apariciones de un mismo marcador', () => {
		expect(StringUtils.Format('{0}-{0}', ['x'])).toBe('x-x');
	});

	it('no vuelve a sustituir un marcador que viene dentro de un valor', () => {
		expect(StringUtils.Format('{0} {1}', ['{1}', 'b'])).toBe('{1} b');
	});

	it('deja el texto igual si no tiene marcadores', () => {
		expect(StringUtils.Format('Sin marcadores', ['a'])).toBe('Sin marcadores');
	});

	it('deja un marcador sin valor tal cual y avisa por consola', () => {
		const warnSpy: jasmine.Spy = spyOn(console, 'warn');

		expect(StringUtils.Format('{0} {1}', ['a'])).toBe('a {1}');
		expect(warnSpy).toHaveBeenCalledTimes(1);
	});

	it('admite un texto vacío y una lista de valores vacía', () => {
		expect(StringUtils.Format('', [])).toBe('');
	});

	it('no toca las llaves que no son un marcador numérico', () => {
		expect(StringUtils.Format('{a} {} {0}', ['v'])).toBe('{a} {} v');
	});

	it('admite un valor vacío', () => {
		expect(StringUtils.Format('[{0}]', [''])).toBe('[]');
	});
});

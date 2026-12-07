import { RgbChannels } from 'src/app/shared/definitions/color.definitions';
import { ColorUtils } from 'src/app/shared/utils/color/color.utils';

describe('ColorUtils', () => {
	describe('ExpandShorthandHex', () => {
		it('expande #RGB y #RGBA', () => {
			expect(ColorUtils.ExpandShorthandHex('#abc')).toBe('#aabbcc');
			expect(ColorUtils.ExpandShorthandHex('#abcd')).toBe('#aabbccdd');
		});

		it('deja tal cual lo que no es abreviado', () => {
			expect(ColorUtils.ExpandShorthandHex('#AABBCC')).toBe('#AABBCC');
			expect(ColorUtils.ExpandShorthandHex('rojo')).toBe('rojo');
		});
	});

	describe('IsHexColor', () => {
		it('acepta 3, 4, 6 y 8 dígitos, en mayúsculas o minúsculas y con espacios por los extremos', () => {
			expect(ColorUtils.IsHexColor('#FFF')).toBeTrue();
			expect(ColorUtils.IsHexColor('#fff8')).toBeTrue();
			expect(ColorUtils.IsHexColor('#a1B2c3')).toBeTrue();
			expect(ColorUtils.IsHexColor('#a1B2c3d4')).toBeTrue();
			expect(ColorUtils.IsHexColor('  #FFF  ')).toBeTrue();
		});

		it('rechaza otras longitudes, la falta de # y los dígitos no hexadecimales', () => {
			expect(ColorUtils.IsHexColor('#FF')).toBeFalse();
			expect(ColorUtils.IsHexColor('#FFFFF')).toBeFalse();
			expect(ColorUtils.IsHexColor('#FFFFFFF')).toBeFalse();
			expect(ColorUtils.IsHexColor('FFFFFF')).toBeFalse();
			expect(ColorUtils.IsHexColor('#GGGGGG')).toBeFalse();
			expect(ColorUtils.IsHexColor('')).toBeFalse();
		});
	});

	describe('IsRgbColor e IsRgbaColor', () => {
		it('IsRgbColor acepta la sintaxis con comas y la moderna', () => {
			expect(ColorUtils.IsRgbColor('rgb(255, 0, 10)')).toBeTrue();
			expect(ColorUtils.IsRgbColor('rgb(255 0 10)')).toBeTrue();
			expect(ColorUtils.IsRgbColor(' rgb(0,0,0) ')).toBeTrue();
		});

		it('IsRgbColor rechaza canales mayores de 255 y formatos incorrectos', () => {
			expect(ColorUtils.IsRgbColor('rgb(256, 0, 0)')).toBeFalse();
			expect(ColorUtils.IsRgbColor('rgb(0, 0)')).toBeFalse();
			expect(ColorUtils.IsRgbColor('rgb(-1, 0, 0)')).toBeFalse();
			expect(ColorUtils.IsRgbColor('rgba(0, 0, 0, 1)')).toBeFalse();
		});

		it('IsRgbaColor acepta alfa decimal, porcentual y la sintaxis moderna', () => {
			expect(ColorUtils.IsRgbaColor('rgba(1, 2, 3, 0.5)')).toBeTrue();
			expect(ColorUtils.IsRgbaColor('rgba(1, 2, 3, 50%)')).toBeTrue();
			expect(ColorUtils.IsRgbaColor('rgba(255 255 255 / 50%)')).toBeTrue();
		});

		it('IsRgbaColor rechaza el alfa fuera de [0, 1] y los canales mayores de 255', () => {
			expect(ColorUtils.IsRgbaColor('rgba(1, 2, 3, 1.5)')).toBeFalse();
			expect(ColorUtils.IsRgbaColor('rgba(1, 2, 3, 150%)')).toBeFalse();
			expect(ColorUtils.IsRgbaColor('rgba(256, 2, 3, 1)')).toBeFalse();
			expect(ColorUtils.IsRgbaColor('rgba(1, 2, 3)')).toBeFalse();
		});
	});

	describe('IsHslColor e IsHslaColor', () => {
		it('IsHslColor acepta comas, la sintaxis moderna y unidades de ángulo', () => {
			expect(ColorUtils.IsHslColor('hsl(120, 100%, 50%)')).toBeTrue();
			expect(ColorUtils.IsHslColor('hsl(120deg 100% 50%)')).toBeTrue();
			expect(ColorUtils.IsHslColor('hsl(0.5turn, 50%, 50%)')).toBeTrue();
		});

		it('IsHslColor rechaza saturación o luminosidad por encima de 100% y los formatos incorrectos', () => {
			expect(ColorUtils.IsHslColor('hsl(120, 101%, 50%)')).toBeFalse();
			expect(ColorUtils.IsHslColor('hsl(120, 100%, 101%)')).toBeFalse();
			expect(ColorUtils.IsHslColor('hsl(120, 100, 50)')).toBeFalse();
			expect(ColorUtils.IsHslColor('hsl(120, 100%)')).toBeFalse();
		});

		it('IsHslaColor valida el alfa', () => {
			expect(ColorUtils.IsHslaColor('hsla(120, 100%, 50%, 0.5)')).toBeTrue();
			expect(ColorUtils.IsHslaColor('hsla(120deg 100% 50% / 50%)')).toBeTrue();
			expect(ColorUtils.IsHslaColor('hsla(120, 100%, 50%, 2)')).toBeFalse();
			expect(ColorUtils.IsHslaColor('hsla(120, 100%, 150%, 1)')).toBeFalse();
		});
	});

	describe('ExtractRgbChannels', () => {
		it('saca los tres canales', () => {
			const channels: RgbChannels = ColorUtils.ExtractRgbChannels('rgb(10, 20, 30)');

			expect(channels).toEqual({ Blue: 30, Green: 20, Red: 10 });
		});

		it('lanza un error si el formato no es válido o un canal se sale de rango', () => {
			expect(() => ColorUtils.ExtractRgbChannels('rojo')).toThrowError(/ExtractRgbChannels/);
			expect(() => ColorUtils.ExtractRgbChannels('rgb(300, 0, 0)')).toThrowError(/ExtractRgbChannels/);
		});
	});

	describe('HexToRgb', () => {
		it('convierte hexadecimales completos y abreviados', () => {
			expect(ColorUtils.HexToRgb('#FF8000')).toBe('rgb(255,128,0)');
			expect(ColorUtils.HexToRgb('#fff')).toBe('rgb(255,255,255)');
		});

		it('ignora el alfa y admite que falte la almohadilla', () => {
			expect(ColorUtils.HexToRgb('#FF800080')).toBe('rgb(255,128,0)');
			expect(ColorUtils.HexToRgb('FF8000')).toBe('rgb(255,128,0)');
		});

		it('devuelve negro si el formato no se reconoce', () => {
			expect(ColorUtils.HexToRgb('#12')).toBe('rgb(0,0,0)');
			expect(ColorUtils.HexToRgb('nada')).toBe('rgb(0,0,0)');
		});
	});

	describe('HexToRgba', () => {
		it('sin alfa o con alfa FF da opacidad 1', () => {
			expect(ColorUtils.HexToRgba('#FF8000')).toBe('rgba(255,128,0,1)');
			expect(ColorUtils.HexToRgba('#FF8000FF')).toBe('rgba(255,128,0,1)');
			expect(ColorUtils.HexToRgba('#f80f')).toBe('rgba(255,136,0,1)');
		});

		it('con alfa convierte a decimal con dos cifras', () => {
			expect(ColorUtils.HexToRgba('#FF000080')).toBe('rgba(255,0,0,0.50)');
			expect(ColorUtils.HexToRgba('#FF000000')).toBe('rgba(255,0,0,0.00)');
		});

		it('devuelve negro opaco si el formato no se reconoce', () => {
			expect(ColorUtils.HexToRgba('#12')).toBe('rgba(0,0,0,1)');
		});
	});

	describe('HexToHsl y HexToHsla', () => {
		it('convierte los colores primarios', () => {
			expect(ColorUtils.HexToHsl('#FF0000')).toBe('hsl(0, 100%, 50%)');
			expect(ColorUtils.HexToHsl('#00FF00')).toBe('hsl(120, 100%, 50%)');
			expect(ColorUtils.HexToHsl('#0000FF')).toBe('hsl(240, 100%, 50%)');
		});

		it('convierte blanco, negro y grises sin matiz ni saturación', () => {
			expect(ColorUtils.HexToHsl('#FFF')).toBe('hsl(0, 0%, 100%)');
			expect(ColorUtils.HexToHsl('#000000')).toBe('hsl(0, 0%, 0%)');
			expect(ColorUtils.HexToHsl('#808080')).toBe('hsl(0, 0%, 50%)');
		});

		it('HexToHsl ignora el alfa', () => {
			expect(ColorUtils.HexToHsl('#FF000080')).toBe('hsl(0, 100%, 50%)');
		});

		it('HexToHsla usa alfa 1 si el hexadecimal no lo trae y lo convierte si lo trae', () => {
			expect(ColorUtils.HexToHsla('#FF0000')).toBe('hsla(0, 100%, 50%, 1.00)');
			expect(ColorUtils.HexToHsla('#00FF0080')).toBe('hsla(120, 100%, 50%, 0.50)');
		});
	});

	describe('RgbToHex y RgbaToHex', () => {
		it('RgbToHex da mayúsculas y rellena con ceros', () => {
			expect(ColorUtils.RgbToHex('rgb(255, 128, 0)')).toBe('#FF8000');
			expect(ColorUtils.RgbToHex('rgb(0, 0, 0)')).toBe('#000000');
			expect(ColorUtils.RgbToHex('rgb(1, 2, 3)')).toBe('#010203');
		});

		it('RgbToHex lanza un error con un formato inválido', () => {
			expect(() => ColorUtils.RgbToHex('rgb(256, 0, 0)')).toThrowError(/ExtractRgbChannels/);
		});

		it('RgbaToHex incluye el alfa, con número o porcentaje', () => {
			expect(ColorUtils.RgbaToHex('rgba(255, 0, 0, 1)')).toBe('#FF0000FF');
			expect(ColorUtils.RgbaToHex('rgba(255, 0, 0, 0.5)')).toBe('#FF000080');
			expect(ColorUtils.RgbaToHex('rgba(255, 0, 0, 50%)')).toBe('#FF000080');
			expect(ColorUtils.RgbaToHex('rgba(255 0 0 / 0)')).toBe('#FF000000');
		});

		it('RgbaToHex lanza un error con alfa fuera de rango o formato inválido', () => {
			expect(() => ColorUtils.RgbaToHex('rgba(255, 0, 0, 2)')).toThrowError(/RgbaToHex/);
			expect(() => ColorUtils.RgbaToHex('rgb(255, 0, 0)')).toThrowError(/RgbaToHex/);
		});
	});

	describe('HslToHex y HslaToHex', () => {
		it('HslToHex convierte los colores primarios', () => {
			expect(ColorUtils.HslToHex('hsl(0, 100%, 50%)')).toBe('#FF0000');
			expect(ColorUtils.HslToHex('hsl(120, 100%, 50%)')).toBe('#00FF00');
			expect(ColorUtils.HslToHex('hsl(240, 100%, 50%)')).toBe('#0000FF');
		});

		it('HslToHex convierte grises, blanco y negro', () => {
			expect(ColorUtils.HslToHex('hsl(0, 0%, 100%)')).toBe('#FFFFFF');
			expect(ColorUtils.HslToHex('hsl(0, 0%, 0%)')).toBe('#000000');
			expect(ColorUtils.HslToHex('hsl(200, 0%, 50%)')).toBe('#808080');
		});

		it('HslToHex entiende las unidades de ángulo y la sintaxis moderna', () => {
			expect(ColorUtils.HslToHex('hsl(120deg 100% 50%)')).toBe('#00FF00');
			expect(ColorUtils.HslToHex('hsl(0.5turn, 100%, 50%)')).toBe('#00FFFF');
			expect(ColorUtils.HslToHex('hsl(200grad, 100%, 50%)')).toBe('#00FFFF');
			expect(ColorUtils.HslToHex('hsl(3.141592653589793rad, 100%, 50%)')).toBe('#00FFFF');
		});

		it('HslToHex trata 360 grados igual que 0', () => {
			expect(ColorUtils.HslToHex('hsl(360, 100%, 50%)')).toBe('#FF0000');
		});

		it('HslToHex lanza un error con un formato inválido', () => {
			expect(() => ColorUtils.HslToHex('hsl(0, 101%, 50%)')).toThrowError(/HslToHex/);
			expect(() => ColorUtils.HslToHex('verde')).toThrowError(/HslToHex/);
		});

		it('HslaToHex incluye el alfa', () => {
			expect(ColorUtils.HslaToHex('hsla(0, 100%, 50%, 1)')).toBe('#FF0000FF');
			expect(ColorUtils.HslaToHex('hsla(0, 100%, 50%, 50%)')).toBe('#FF000080');
			expect(ColorUtils.HslaToHex('hsla(120deg 100% 50% / 0)')).toBe('#00FF0000');
		});

		it('HslaToHex lanza un error con alfa fuera de rango o formato inválido', () => {
			expect(() => ColorUtils.HslaToHex('hsla(0, 100%, 50%, 2)')).toThrowError(/HslaToHex/);
			expect(() => ColorUtils.HslaToHex('hsl(0, 100%, 50%)')).toThrowError(/HslaToHex/);
		});
	});

	describe('ida y vuelta', () => {
		it('hexadecimal -> rgb -> hexadecimal devuelve el mismo color', () => {
			const hexColors: string[] = ['#000000', '#FFFFFF', '#FF8000', '#123456', '#ABCDEF'];

			for (const hex of hexColors) {
				expect(ColorUtils.RgbToHex(ColorUtils.HexToRgb(hex))).toBe(hex);
			}
		});

		it('hexadecimal -> hsl -> hexadecimal devuelve el mismo color en los colores puros', () => {
			const hexColors: string[] = ['#FF0000', '#00FF00', '#0000FF', '#FFFFFF', '#000000', '#808080'];

			for (const hex of hexColors) {
				expect(ColorUtils.HslToHex(ColorUtils.HexToHsl(hex))).toBe(hex);
			}
		});

		it('hexadecimal con alfa -> rgba -> hexadecimal devuelve el mismo color', () => {
			expect(ColorUtils.RgbaToHex(ColorUtils.HexToRgba('#FF000080'))).toBe('#FF000080');
		});
	});
});

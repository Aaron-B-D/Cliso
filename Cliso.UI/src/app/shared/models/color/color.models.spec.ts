import { Color } from 'src/app/shared/models/color/color.models';

describe('Color', () => {
	describe('constructor y HexColor', () => {
		it('guarda el hexadecimal en mayúsculas', () => {
			const color: Color = new Color('#aabbcc');

			expect(color.HexColor).toBe('#AABBCC');
		});

		it('expande el hexadecimal abreviado', () => {
			const color: Color = new Color('#abc');

			expect(color.HexColor).toBe('#AABBCC');
		});

		it('admite un hexadecimal con alfa', () => {
			const color: Color = new Color('#11223344');

			expect(color.HexColor).toBe('#11223344');
		});

		it('ignora los espacios alrededor del valor', () => {
			const color: Color = new Color('  #ffffff ');

			expect(color.HexColor).toBe('#FFFFFF');
		});

		it('lanza un error con un texto que no es hexadecimal', () => {
			expect(() => new Color('rojo')).toThrowError(/hexadecimal válido/);
		});

		it('lanza un error con dígitos fuera de rango o longitud incorrecta', () => {
			expect(() => new Color('#GGGGGG')).toThrowError();
			expect(() => new Color('#12345')).toThrowError();
			expect(() => new Color('')).toThrowError();
		});

		it('al asignar un valor no válido lanza un error y conserva el anterior', () => {
			const color: Color = new Color('#000000');

			expect(() => (color.HexColor = 'xyz')).toThrowError();
			expect(color.HexColor).toBe('#000000');
		});
	});

	describe('FromString', () => {
		it('reconoce el formato hexadecimal', () => {
			expect(Color.FromString('#ff0000').HexColor).toBe('#FF0000');
		});

		it('reconoce el formato rgb', () => {
			expect(Color.FromString('rgb(255, 0, 0)').HexColor).toBe('#FF0000');
		});

		it('lanza un error con un formato desconocido', () => {
			expect(() => Color.FromString('azul')).toThrowError(/no es un color válido/);
		});

		it('lanza un error con un canal rgb fuera de rango', () => {
			expect(() => Color.FromString('rgb(256, 0, 0)')).toThrowError();
		});
	});

	describe('conversiones entre formatos', () => {
		it('lleva un color a rgb y vuelve al mismo hexadecimal', () => {
			const color: Color = new Color('#3366CC');
			const back: Color = Color.FromRgb(color.RgbColor);

			expect(back.HexColor).toBe('#3366CC');
		});

		it('lleva un color a hsl y vuelve al mismo hexadecimal', () => {
			const color: Color = new Color('#FFFFFF');
			const back: Color = Color.FromHsl(color.HslColor);

			expect(back.HexColor).toBe('#FFFFFF');
		});

		it('asignar RgbColor cambia el hexadecimal', () => {
			const color: Color = new Color('#000000');

			color.RgbColor = 'rgb(0, 255, 0)';

			expect(color.HexColor).toBe('#00FF00');
		});

		it('asignar un rgb no válido lanza un error', () => {
			const color: Color = new Color('#000000');

			expect(() => (color.RgbColor = 'rgb(1, 2)')).toThrowError(/RGB válido/);
		});

		it('asignar un hsl no válido lanza un error', () => {
			const color: Color = new Color('#000000');

			expect(() => (color.HslColor = 'hsl(10, 200%, 50%)')).toThrowError(/HSL válido/);
		});
	});

	describe('Equals', () => {
		it('considera iguales dos colores con el mismo valor aunque se escriban distinto', () => {
			expect(new Color('#abc').Equals(new Color('#AABBCC'))).toBeTrue();
		});

		it('considera distintos dos colores con diferente valor', () => {
			expect(new Color('#000000').Equals(new Color('#000001'))).toBeFalse();
		});

		it('distingue el alfa', () => {
			expect(new Color('#000000').Equals(new Color('#000000FF'))).toBeFalse();
		});
	});

	describe('toJSON y Convert', () => {
		it('serializa solo el hexadecimal', () => {
			expect(JSON.stringify(new Color('#abc'))).toBe('{"HexColor":"#AABBCC"}');
		});

		it('recupera el mismo color de su serialización', () => {
			const color: Color = new Color('#12345678');
			const parsed: Partial<Color> = JSON.parse(JSON.stringify(color)) as Partial<Color>;
			const result: Color | null = Color.Convert(parsed);

			expect(result).not.toBeNull();
			expect(color.Equals(result as Color)).toBeTrue();
		});

		it('devuelve null si el objeto es null o undefined', () => {
			expect(Color.Convert(null)).toBeNull();
			expect(Color.Convert(undefined)).toBeNull();
		});

		it('devuelve null si falta HexColor', () => {
			expect(Color.Convert({})).toBeNull();
		});

		it('devuelve null si HexColor no es un texto', () => {
			const obj: Partial<Color> = JSON.parse('{"HexColor":123}') as Partial<Color>;

			expect(Color.Convert(obj)).toBeNull();
		});

		it('devuelve null si HexColor no es un hexadecimal válido', () => {
			expect(Color.Convert({ HexColor: 'rgb(1, 2, 3)' })).toBeNull();
		});
	});
});

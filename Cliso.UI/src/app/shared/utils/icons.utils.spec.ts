import { IconName } from 'src/app/shared/definitions/icons.definitions';
import { IconsUtils } from 'src/app/shared/utils/icons.utils';

describe('IconsUtils.GetUrl', () => {
	it('devuelve la ruta del SVG con el nombre del icono', () => {
		expect(IconsUtils.GetUrl(IconName.HOME)).toBe('img/icons/home.svg');
		expect(IconsUtils.GetUrl(IconName.ARROW_BACK)).toBe('img/icons/arrow-back.svg');
	});

	it('todos los iconos dan una ruta con la carpeta, sin espacios y con la extensión .svg', () => {
		for (const name of Object.values(IconName)) {
			const url: string = IconsUtils.GetUrl(name);

			expect(url.startsWith(IconsUtils.PATH + '/')).toBeTrue();
			expect(url.endsWith('.svg')).toBeTrue();
			expect(url.includes(' ')).toBeFalse();
		}
	});

	it('no hay dos iconos con el mismo fichero', () => {
		const urls: string[] = Object.values(IconName).map((name: IconName): string => IconsUtils.GetUrl(name));

		expect(new Set<string>(urls).size).toBe(urls.length);
	});
});

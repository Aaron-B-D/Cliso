import { LanguageCode, LanguageOption } from 'src/app/shared/definitions/language.definitions';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';

describe('LanguageManager', () => {
	const originalLang: string = document.documentElement.lang;
	const originalTitle: string = document.title;

	beforeEach(() => {
		LanguageManager.SetLanguage(LanguageCode.ES_ES);
	});

	afterEach(() => {
		LanguageManager.SetLanguage(LanguageCode.ES_ES);
		document.documentElement.lang = originalLang;
		document.title = originalTitle;
	});

	describe('SetLanguage y GetCode', () => {
		it('cambia el idioma actual', () => {
			LanguageManager.SetLanguage(LanguageCode.EN_GB);

			expect(LanguageManager.GetCode()).toBe(LanguageCode.EN_GB);

			LanguageManager.SetLanguage(LanguageCode.GL_ES);

			expect(LanguageManager.GetCode()).toBe(LanguageCode.GL_ES);
		});

		it('un idioma no admitido avisa y deja el castellano', () => {
			const warnSpy: jasmine.Spy = spyOn(console, 'warn');

			LanguageManager.SetLanguage(LanguageCode.EN_GB);
			LanguageManager.SetLanguage('fr-FR' as LanguageCode);

			expect(LanguageManager.GetCode()).toBe(LanguageCode.ES_ES);
			expect(LanguageManager.GetText('WEB_HOME')).toBe('Inicio');
			expect(warnSpy).toHaveBeenCalled();
		});
	});

	describe('GetText', () => {
		it('devuelve el texto en el idioma actual', () => {
			expect(LanguageManager.GetText('WEB_HOME')).toBe('Inicio');

			LanguageManager.SetLanguage(LanguageCode.EN_GB);

			expect(LanguageManager.GetText('WEB_HOME')).toBe('Home');
		});

		it('devuelve el texto en el idioma indicado sin cambiar el actual', () => {
			expect(LanguageManager.GetText('WEB_HOME', LanguageCode.EN_GB)).toBe('Home');
			expect(LanguageManager.GetCode()).toBe(LanguageCode.ES_ES);
		});

		it('un idioma indicado no admitido usa el castellano y avisa', () => {
			const warnSpy: jasmine.Spy = spyOn(console, 'warn');

			expect(LanguageManager.GetText('WEB_HOME', 'fr-FR' as LanguageCode)).toBe('Inicio');
			expect(warnSpy).toHaveBeenCalled();
		});
	});

	describe('GetOptions', () => {
		it('ofrece un elemento por idioma, con su nombre en el propio idioma, sea cual sea el idioma actual', () => {
			LanguageManager.SetLanguage(LanguageCode.EN_GB);

			const options: LanguageOption[] = LanguageManager.GetOptions();

			expect(options).toEqual([
				{ Code: LanguageCode.ES_ES, Name: 'Castellano' },
				{ Code: LanguageCode.GL_ES, Name: 'Galego' },
				{ Code: LanguageCode.EN_GB, Name: 'English' }
			]);
		});
	});

	describe('GetBrowserLanguage', () => {
		function setBrowserLanguages(languages: string[]): void {
			spyOnProperty(window.navigator, 'languages', 'get').and.returnValue(languages);
		}

		it('elige el primer idioma admitido por orden de preferencia', () => {
			setBrowserLanguages(['fr-FR', 'gl', 'es-ES']);

			expect(LanguageManager.GetBrowserLanguage()).toBe(LanguageCode.GL_ES);
		});

		it('acepta cualquier región y no distingue mayúsculas', () => {
			setBrowserLanguages(['ES-mx']);

			expect(LanguageManager.GetBrowserLanguage()).toBe(LanguageCode.ES_ES);
		});

		it('traduce el inglés de cualquier región al inglés admitido', () => {
			setBrowserLanguages(['en-US']);

			expect(LanguageManager.GetBrowserLanguage()).toBe(LanguageCode.EN_GB);
		});

		it('devuelve inglés si no hay ningún idioma admitido o la lista está vacía', () => {
			setBrowserLanguages(['fr-FR', 'de']);

			expect(LanguageManager.GetBrowserLanguage()).toBe(LanguageCode.EN_GB);
		});

		it('devuelve inglés con una lista vacía', () => {
			setBrowserLanguages([]);

			expect(LanguageManager.GetBrowserLanguage()).toBe(LanguageCode.EN_GB);
		});
	});
});

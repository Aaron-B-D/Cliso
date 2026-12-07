import { ApplicationSettingsParameter } from 'src/app/shared/definitions/applicationSettings.definitions';
import { LanguageCode } from 'src/app/shared/definitions/language.definitions';
import { BimModelsDirectorySettingsParameter } from 'src/app/shared/models/applicationSettings/bimModelsDirectorySettingsParameter.models';
import { BimModelMaxFileSizeSettingsParameter } from 'src/app/shared/models/applicationSettings/bimModelMaxFileSizeSettingsParameter.models';
import { BimModelsRefreshIntervalSettingsParameter } from 'src/app/shared/models/applicationSettings/bimModelsRefreshIntervalSettingsParameter.models';
import { LanguageSettingsParameter } from 'src/app/shared/models/applicationSettings/languageSettingsParameter.models';
import { SessionTimeoutSettingsParameter } from 'src/app/shared/models/applicationSettings/sessionTimeoutSettingsParameter.models';

describe('BimModelsDirectorySettingsParameter', () => {
	it('identifica su parámetro y guarda los valores', () => {
		const parameter: BimModelsDirectorySettingsParameter = new BimModelsDirectorySettingsParameter('data/models', 'D:/modelos');

		expect(parameter.Parameter).toBe(ApplicationSettingsParameter.BIM_MODELS_DIRECTORY);
		expect(parameter.DefaultValue).toBe('data/models');
		expect(parameter.Value).toBe('D:/modelos');
	});

	it('GetValue devuelve el texto tal cual, incluso vacío', () => {
		expect(new BimModelsDirectorySettingsParameter('a', 'D:/modelos').GetValue()).toBe('D:/modelos');
		expect(new BimModelsDirectorySettingsParameter('a', '').GetValue()).toBe('');
	});

	it('devuelve nombre, descripción y observaciones no vacíos en cada idioma', () => {
		const parameter: BimModelsDirectorySettingsParameter = new BimModelsDirectorySettingsParameter('a', 'b');
		const languages: LanguageCode[] = [LanguageCode.ES_ES, LanguageCode.GL_ES, LanguageCode.EN_GB];

		for (const language of languages) {
			expect(parameter.GetName(language).length).toBeGreaterThan(0);
			expect(parameter.GetDescription(language).length).toBeGreaterThan(0);
			expect(parameter.GetObservations(language).length).toBeGreaterThan(0);
		}
	});
});

describe('BimModelMaxFileSizeSettingsParameter', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	it('identifica su parámetro', () => {
		const parameter: BimModelMaxFileSizeSettingsParameter = new BimModelMaxFileSizeSettingsParameter('10240', '500');

		expect(parameter.Parameter).toBe(ApplicationSettingsParameter.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES);
	});

	it('devuelve el valor si es igual o mayor que el mínimo, sin máximo', () => {
		expect(new BimModelMaxFileSizeSettingsParameter('10240', '500').GetValue()).toBe(500);
		expect(new BimModelMaxFileSizeSettingsParameter('10240', '1').GetValue()).toBe(1);
		expect(new BimModelMaxFileSizeSettingsParameter('10240', '1000000').GetValue()).toBe(1000000);
	});

	it('usa el valor por defecto con decimales, cero, negativos o un texto que no es un número', () => {
		expect(new BimModelMaxFileSizeSettingsParameter('10240', '1.5').GetValue()).toBe(10240);
		expect(new BimModelMaxFileSizeSettingsParameter('10240', '0').GetValue()).toBe(10240);
		expect(new BimModelMaxFileSizeSettingsParameter('10240', '-5').GetValue()).toBe(10240);
		expect(new BimModelMaxFileSizeSettingsParameter('10240', 'grande').GetValue()).toBe(10240);
		expect(new BimModelMaxFileSizeSettingsParameter('10240', '').GetValue()).toBe(10240);
	});

	it('usa 10240 y avisa si el valor por defecto tampoco es un número válido', () => {
		expect(new BimModelMaxFileSizeSettingsParameter('abc', 'grande').GetValue()).toBe(10240);
		expect(new BimModelMaxFileSizeSettingsParameter('2.5', '0').GetValue()).toBe(10240);
		expect(console.warn).toHaveBeenCalledTimes(4);
	});

	it('avisa por consola cuando el valor no es válido', () => {
		new BimModelMaxFileSizeSettingsParameter('10240', '0').GetValue();

		expect(console.warn).toHaveBeenCalledTimes(1);
	});

	it('devuelve nombre, descripción y observaciones no vacíos en cada idioma', () => {
		const parameter: BimModelMaxFileSizeSettingsParameter = new BimModelMaxFileSizeSettingsParameter('10240', '500');
		const languages: LanguageCode[] = [LanguageCode.ES_ES, LanguageCode.GL_ES, LanguageCode.EN_GB];

		for (const language of languages) {
			expect(parameter.GetName(language).length).toBeGreaterThan(0);
			expect(parameter.GetDescription(language).length).toBeGreaterThan(0);
			expect(parameter.GetObservations(language).length).toBeGreaterThan(0);
		}
	});
});

describe('BimModelsRefreshIntervalSettingsParameter', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	it('identifica su parámetro', () => {
		const parameter: BimModelsRefreshIntervalSettingsParameter = new BimModelsRefreshIntervalSettingsParameter('60000', '10000');

		expect(parameter.Parameter).toBe(ApplicationSettingsParameter.BIM_MODELS_REFRESH_INTERVAL);
	});

	it('devuelve el valor si es un número dentro del rango', () => {
		expect(new BimModelsRefreshIntervalSettingsParameter('60000', '10000').GetValue()).toBe(10000);
	});

	it('acepta los dos límites del rango', () => {
		const min: string = String(BimModelsRefreshIntervalSettingsParameter.MIN_VALUE);
		const max: string = String(BimModelsRefreshIntervalSettingsParameter.MAX_VALUE);

		expect(new BimModelsRefreshIntervalSettingsParameter('60000', min).GetValue()).toBe(5000);
		expect(new BimModelsRefreshIntervalSettingsParameter('60000', max).GetValue()).toBe(86400000);
	});

	it('usa el valor por defecto justo por debajo del mínimo o por encima del máximo', () => {
		expect(new BimModelsRefreshIntervalSettingsParameter('60000', '4999').GetValue()).toBe(60000);
		expect(new BimModelsRefreshIntervalSettingsParameter('60000', '86400001').GetValue()).toBe(60000);
	});

	it('usa el valor por defecto si no es un número', () => {
		expect(new BimModelsRefreshIntervalSettingsParameter('60000', 'abc').GetValue()).toBe(60000);
		expect(new BimModelsRefreshIntervalSettingsParameter('60000', 'Infinity').GetValue()).toBe(60000);
		expect(new BimModelsRefreshIntervalSettingsParameter('60000', 'NaN').GetValue()).toBe(60000);
	});

	it('usa el valor por defecto con un texto vacío (Number("") es 0, fuera del rango)', () => {
		expect(new BimModelsRefreshIntervalSettingsParameter('60000', '').GetValue()).toBe(60000);
	});

	it('avisa por consola cuando el valor no es válido', () => {
		new BimModelsRefreshIntervalSettingsParameter('60000', '1').GetValue();

		expect(console.warn).toHaveBeenCalledTimes(1);
	});
});

describe('SessionTimeoutSettingsParameter', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	it('identifica su parámetro', () => {
		const parameter: SessionTimeoutSettingsParameter = new SessionTimeoutSettingsParameter('3600000', '1000');

		expect(parameter.Parameter).toBe(ApplicationSettingsParameter.SESSION_TIMEOUT_MILLISECONDS);
	});

	it('devuelve el valor si está dentro del rango', () => {
		expect(new SessionTimeoutSettingsParameter('3600000', '1800000').GetValue()).toBe(1800000);
	});

	it('acepta los dos límites del rango', () => {
		expect(new SessionTimeoutSettingsParameter('3600000', '1').GetValue()).toBe(1);
		expect(new SessionTimeoutSettingsParameter('3600000', '31536000000').GetValue()).toBe(31536000000);
	});

	it('usa el valor por defecto con cero, negativos o por encima del máximo', () => {
		expect(new SessionTimeoutSettingsParameter('3600000', '0').GetValue()).toBe(3600000);
		expect(new SessionTimeoutSettingsParameter('3600000', '-5').GetValue()).toBe(3600000);
		expect(new SessionTimeoutSettingsParameter('3600000', '31536000001').GetValue()).toBe(3600000);
	});

	it('usa el valor por defecto si no es un número', () => {
		expect(new SessionTimeoutSettingsParameter('3600000', 'mucho').GetValue()).toBe(3600000);
	});

	it('avisa por consola cuando el valor no es válido', () => {
		new SessionTimeoutSettingsParameter('3600000', '0').GetValue();

		expect(console.warn).toHaveBeenCalledTimes(1);
	});
});

describe('LanguageSettingsParameter', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	it('identifica su parámetro', () => {
		const parameter: LanguageSettingsParameter = new LanguageSettingsParameter('es-ES', 'en-GB');

		expect(parameter.Parameter).toBe(ApplicationSettingsParameter.LANGUAGE);
	});

	it('devuelve cada idioma admitido', () => {
		expect(new LanguageSettingsParameter('es-ES', 'es-ES').GetValue()).toBe(LanguageCode.ES_ES);
		expect(new LanguageSettingsParameter('es-ES', 'gl-ES').GetValue()).toBe(LanguageCode.GL_ES);
		expect(new LanguageSettingsParameter('es-ES', 'en-GB').GetValue()).toBe(LanguageCode.EN_GB);
	});

	it('recurre al castellano y avisa con un idioma no admitido', () => {
		expect(new LanguageSettingsParameter('en-GB', 'fr-FR').GetValue()).toBe(LanguageCode.ES_ES);
		expect(console.warn).toHaveBeenCalledTimes(1);
	});

	it('distingue mayúsculas y minúsculas en el código', () => {
		expect(new LanguageSettingsParameter('es-ES', 'EN-GB').GetValue()).toBe(LanguageCode.ES_ES);
	});

	it('recurre al castellano con un texto vacío', () => {
		expect(new LanguageSettingsParameter('es-ES', '').GetValue()).toBe(LanguageCode.ES_ES);
	});
});

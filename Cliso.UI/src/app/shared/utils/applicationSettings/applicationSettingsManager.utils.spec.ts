import { ApplicationSettingsParameter } from 'src/app/shared/definitions/applicationSettings.definitions';
import { LanguageCode } from 'src/app/shared/definitions/language.definitions';
import { ApplicationSettingsParameterBase } from 'src/app/shared/models/applicationSettings/applicationSettingsParameterBase.models';
import { BimModelsRefreshIntervalSettingsParameter } from 'src/app/shared/models/applicationSettings/bimModelsRefreshIntervalSettingsParameter.models';
import { ApplicationSettingsManager } from 'src/app/shared/utils/applicationSettings/applicationSettingsManager.utils';

describe('ApplicationSettingsManager', (): void => {
	// El manager guarda su estado en estáticos: se anota lo que hay antes de cada prueba y se restaura después
	let originalParameters: ApplicationSettingsParameterBase[] = [];
	let originalValues: string[] = [];

	beforeEach((): void => {
		originalParameters = [];
		originalValues = [];

		for (const parameter of Object.values(ApplicationSettingsParameter)) {
			const item: ApplicationSettingsParameterBase | null = ApplicationSettingsManager.GetParameter(parameter);

			if (item !== null) {
				originalParameters.push(item);
				originalValues.push(item.Value);
			}
		}
	});

	afterEach((): void => {
		ApplicationSettingsManager.SetParameters(originalParameters);

		for (let index: number = 0; index < originalParameters.length; index++) {
			originalParameters[index].Value = originalValues[index];
		}
	});

	it('tiene un parámetro por cada valor del enumerado', (): void => {
		for (const parameter of Object.values(ApplicationSettingsParameter)) {
			const item: ApplicationSettingsParameterBase | null = ApplicationSettingsManager.GetParameter(parameter);

			expect(item).not.toBeNull();
			expect(item?.Parameter).toBe(parameter);
		}
	});

	it('arranca con los valores por defecto', (): void => {
		expect(ApplicationSettingsManager.GetBimModelsDirectory()).toBe('data/models');
		expect(ApplicationSettingsManager.GetBimModelsRefreshInterval()).toBe(30000);
		expect(ApplicationSettingsManager.GetBimModelMaxFileSizeMegabytes()).toBe(10240);
		expect(ApplicationSettingsManager.GetLanguage()).toBe(LanguageCode.ES_ES);
	});

	it('SetValue cambia el valor que devuelven los métodos Get', (): void => {
		ApplicationSettingsManager.SetValue(ApplicationSettingsParameter.BIM_MODELS_DIRECTORY, 'otra/carpeta');
		ApplicationSettingsManager.SetValue(ApplicationSettingsParameter.BIM_MODELS_REFRESH_INTERVAL, '60000');
		ApplicationSettingsManager.SetValue(ApplicationSettingsParameter.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES, '2048');

		expect(ApplicationSettingsManager.GetBimModelsDirectory()).toBe('otra/carpeta');
		expect(ApplicationSettingsManager.GetBimModelsRefreshInterval()).toBe(60000);
		expect(ApplicationSettingsManager.GetBimModelMaxFileSizeMegabytes()).toBe(2048);
	});

	it('SetValue sobre un parámetro que no existe avisa y no cambia nada', (): void => {
		const warn: jasmine.Spy = spyOn(console, 'warn');

		ApplicationSettingsManager.SetValue('NO_EXISTE' as ApplicationSettingsParameter, '1');

		expect(warn).toHaveBeenCalledTimes(1);
		expect(ApplicationSettingsManager.GetBimModelsRefreshInterval()).toBe(30000);
	});

	it('GetParameter devuelve null si el parámetro no existe', (): void => {
		expect(ApplicationSettingsManager.GetParameter('NO_EXISTE' as ApplicationSettingsParameter)).toBeNull();
	});

	it('SetParameters sustituye el parámetro que llega y conserva los demás', (): void => {
		const received: BimModelsRefreshIntervalSettingsParameter = new BimModelsRefreshIntervalSettingsParameter('30000', '45000');

		ApplicationSettingsManager.SetParameters([received]);

		expect(ApplicationSettingsManager.GetParameter(ApplicationSettingsParameter.BIM_MODELS_REFRESH_INTERVAL)).toBe(received);
		expect(ApplicationSettingsManager.GetBimModelsRefreshInterval()).toBe(45000);
		expect(ApplicationSettingsManager.GetBimModelsDirectory()).toBe('data/models');
		expect(ApplicationSettingsManager.GetBimModelMaxFileSizeMegabytes()).toBe(10240);
	});

	it('si el valor de un parámetro no es válido, el método Get avisa y devuelve el valor por defecto', (): void => {
		const warn: jasmine.Spy = spyOn(console, 'warn');

		ApplicationSettingsManager.SetValue(ApplicationSettingsParameter.BIM_MODELS_REFRESH_INTERVAL, '10');

		expect(ApplicationSettingsManager.GetBimModelsRefreshInterval()).toBe(30000);
		expect(warn).toHaveBeenCalledTimes(1);
	});
});

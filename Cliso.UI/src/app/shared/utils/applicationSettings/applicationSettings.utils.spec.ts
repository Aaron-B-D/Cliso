import {
	ApplicationSettingsDefault,
	ApplicationSettingsParameter
} from 'src/app/shared/definitions/applicationSettings.definitions';
import { ApplicationSettingsUtils } from 'src/app/shared/utils/applicationSettings/applicationSettings.utils';

describe('ApplicationSettingsUtils.DEFAULTS', () => {
	it('tiene un valor por defecto por cada parámetro, sin repetir ninguno', () => {
		const parameters: ApplicationSettingsParameter[] = ApplicationSettingsUtils.DEFAULTS.map(
			(item): ApplicationSettingsParameter => item.Parameter
		);

		expect(parameters.length).toBe(Object.values(ApplicationSettingsParameter).length);
		expect(new Set<ApplicationSettingsParameter>(parameters).size).toBe(parameters.length);
	});

	it('los parámetros numéricos traen un valor que es un número entero positivo', () => {
		const numeric: ApplicationSettingsParameter[] = [
			ApplicationSettingsParameter.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES,
			ApplicationSettingsParameter.BIM_MODELS_REFRESH_INTERVAL,
			ApplicationSettingsParameter.SESSION_TIMEOUT_MILLISECONDS
		];

		for (const item of ApplicationSettingsUtils.DEFAULTS) {
			if (numeric.includes(item.Parameter)) {
				expect(/^\d+$/.test(item.Value)).toBeTrue();
				expect(Number(item.Value)).toBeGreaterThan(0);
			}
		}
	});

	it('el tamaño máximo del fichero de un modelo BIM es por defecto de 10240 MB (10 GB)', () => {
		const item: ApplicationSettingsDefault | undefined = ApplicationSettingsUtils.DEFAULTS.find(
			(candidate: ApplicationSettingsDefault): boolean =>
				candidate.Parameter === ApplicationSettingsParameter.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES
		);

		expect(item?.Value).toBe('10240');
	});

	it('ningún valor por defecto está vacío', () => {
		for (const item of ApplicationSettingsUtils.DEFAULTS) {
			expect(item.Value.trim()).not.toBe('');
		}
	});
});

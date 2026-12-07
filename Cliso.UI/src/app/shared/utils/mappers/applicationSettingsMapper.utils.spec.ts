import { ApplicationSettingsParameter } from 'src/app/shared/definitions/applicationSettings.definitions';
import { ApplicationParameterDto } from 'src/app/shared/definitions/dtos.definitions';
import { ApplicationSettingsParameterBase } from 'src/app/shared/models/applicationSettings/applicationSettingsParameterBase.models';
import { BimModelMaxFileSizeSettingsParameter } from 'src/app/shared/models/applicationSettings/bimModelMaxFileSizeSettingsParameter.models';
import { ApplicationSettingsMapper } from 'src/app/shared/utils/mappers/applicationSettingsMapper.utils';

describe('ApplicationSettingsMapper', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	it('convierte el tamaño máximo del fichero de un modelo BIM en su clase', () => {
		const dto: ApplicationParameterDto = { type: 'BIM_MODEL_MAX_FILE_SIZE_MEGABYTES', default_value: '10240', value: '2048' };

		const model: ApplicationSettingsParameterBase | null = ApplicationSettingsMapper.ToModel(dto);

		expect(model instanceof BimModelMaxFileSizeSettingsParameter).toBeTrue();
		expect(model?.Parameter).toBe(ApplicationSettingsParameter.BIM_MODEL_MAX_FILE_SIZE_MEGABYTES);
		expect(model?.DefaultValue).toBe('10240');
		expect(model?.Value).toBe('2048');
		expect(model?.GetValue()).toBe(2048);
	});

	it('convierte todos los parámetros conocidos y descarta, avisando, los desconocidos', () => {
		const models: ApplicationSettingsParameterBase[] = ApplicationSettingsMapper.ToModels({
			parameters: [
				{ type: 'BIM_MODEL_MAX_FILE_SIZE_MEGABYTES', default_value: '10240', value: '10240' },
				{ type: 'SESSION_TIMEOUT_MILLISECONDS', default_value: '1800000', value: '60000' },
				{ type: 'NO_EXISTE', default_value: '1', value: '1' }
			]
		});

		expect(models.length).toBe(2);
		expect(console.warn).toHaveBeenCalledTimes(1);
	});

	it('crea la modificación con el valor como texto', () => {
		expect(ApplicationSettingsMapper.ToModificationDto('4096')).toEqual({ value: '4096' });
	});
});

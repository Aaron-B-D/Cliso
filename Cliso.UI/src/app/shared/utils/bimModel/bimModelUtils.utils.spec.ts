import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { BimModel } from 'src/app/shared/models/bimModel/bimModel.models';
import { BimModelUtils } from 'src/app/shared/utils/bimModel/bimModelUtils.utils';

describe('BimModelUtils.CreateEmpty', () => {
	it('crea un modelo sin guardar, con textos vacíos y tamaño 0', () => {
		const model: BimModel = BimModelUtils.CreateEmpty();

		expect(model.Id).toBe(ID_NUMERIC_UNDEFINED);
		expect(model.Name).toBe(STRING_UNDEFINED);
		expect(model.Description).toBe(STRING_UNDEFINED);
		expect(model.Observations).toBe(STRING_UNDEFINED);
		expect(model.FileName).toBe(STRING_UNDEFINED);
		expect(model.FileSize).toBe(0);
	});

	it('cada llamada devuelve una instancia nueva', () => {
		const first: BimModel = BimModelUtils.CreateEmpty();
		const second: BimModel = BimModelUtils.CreateEmpty();

		first.Name = 'Otro';

		expect(second.Name).toBe(STRING_UNDEFINED);
	});
});

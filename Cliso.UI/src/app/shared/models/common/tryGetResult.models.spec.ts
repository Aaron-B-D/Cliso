import { TryGetResult } from 'src/app/shared/models/common/tryGetResult.models';

describe('TryGetResult', () => {
	it('Succeeded crea un resultado correcto con su valor', () => {
		const result: TryGetResult<number> = TryGetResult.Succeeded<number>(5);

		expect(result.Success).toBeTrue();
		expect(result.Result).toBe(5);
	});

	it('Failed crea un resultado fallido sin valor', () => {
		const result: TryGetResult<string> = TryGetResult.Failed<string>();

		expect(result.Success).toBeFalse();
		expect(result.Result).toBeNull();
	});

	it('Succeeded conserva valores "vacíos" como el cero, el texto vacío o false', () => {
		expect(TryGetResult.Succeeded<number>(0).Result).toBe(0);
		expect(TryGetResult.Succeeded<string>('').Result).toBe('');
		expect(TryGetResult.Succeeded<boolean>(false).Result).toBeFalse();
		expect(TryGetResult.Succeeded<number>(0).Success).toBeTrue();
	});

	it('el constructor guarda lo que recibe', () => {
		const result: TryGetResult<string> = new TryGetResult<string>(false, 'dato');

		expect(result.Success).toBeFalse();
		expect(result.Result).toBe('dato');
	});
});

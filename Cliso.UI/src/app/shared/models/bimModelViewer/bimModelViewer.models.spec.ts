import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerView } from 'src/app/shared/components/bimViewer/models/bimViewerView.models';
import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { BimModelViewerConfiguration } from 'src/app/shared/models/bimModelViewer/bimModelViewerConfiguration.models';
import { BimModelViewerStyle } from 'src/app/shared/models/bimModelViewer/bimModelViewerStyle.models';
import { Color } from 'src/app/shared/models/color/color.models';

describe('BimModelViewerStyle', () => {
	it('el estilo por defecto tiene la cuadrícula visible y el resalte desactivado', () => {
		const style: BimModelViewerStyle = new BimModelViewerStyle();

		expect(style.GridVisible).toBeTrue();
		expect(style.HighlightEnabled).toBeFalse();
		expect(style.GridPrimarySize).toBe(1);
		expect(style.GridSecondarySize).toBe(10);
		expect(style.BackgroundColor.HexColor).toBe('#000000');
	});

	it('Clone hace una copia que se puede cambiar sin tocar el original', () => {
		const original: BimModelViewerStyle = new BimModelViewerStyle();
		const copy: BimModelViewerStyle = original.Clone();

		copy.GridVisible = false;
		copy.GridPrimarySize = 5;

		expect(original.GridVisible).toBeTrue();
		expect(original.GridPrimarySize).toBe(1);
		expect(copy.GridSecondarySize).toBe(original.GridSecondarySize);
	});

	describe('Convert', () => {
		it('devuelve el estilo por defecto con null o undefined', () => {
			const defaults: BimModelViewerStyle = new BimModelViewerStyle();

			expect(BimModelViewerStyle.Convert(null).GridColor.Equals(defaults.GridColor)).toBeTrue();
			expect(BimModelViewerStyle.Convert(undefined).GridPrimarySize).toBe(defaults.GridPrimarySize);
		});

		it('devuelve el estilo por defecto con un objeto vacío', () => {
			const result: BimModelViewerStyle = BimModelViewerStyle.Convert({});

			expect(result.GridVisible).toBeTrue();
			expect(result.HighlightEnabled).toBeFalse();
			expect(result.HighlightColor.HexColor).toBe('#C0C0C0');
		});

		it('recupera todos los campos válidos', () => {
			const source: BimModelViewerStyle = new BimModelViewerStyle(
				Color.FromHex('#111111'),
				Color.FromHex('#222222'),
				2,
				20,
				false,
				Color.FromHex('#333333'),
				true
			);
			const parsed: Partial<BimModelViewerStyle> = JSON.parse(JSON.stringify(source)) as Partial<BimModelViewerStyle>;
			const result: BimModelViewerStyle = BimModelViewerStyle.Convert(parsed);

			expect(result.BackgroundColor.HexColor).toBe('#111111');
			expect(result.GridColor.HexColor).toBe('#222222');
			expect(result.GridPrimarySize).toBe(2);
			expect(result.GridSecondarySize).toBe(20);
			expect(result.GridVisible).toBeFalse();
			expect(result.HighlightColor.HexColor).toBe('#333333');
			expect(result.HighlightEnabled).toBeTrue();
		});

		it('conserva el valor por defecto de los tamaños no positivos', () => {
			const result: BimModelViewerStyle = BimModelViewerStyle.Convert({ GridPrimarySize: 0, GridSecondarySize: -4 });

			expect(result.GridPrimarySize).toBe(1);
			expect(result.GridSecondarySize).toBe(10);
		});

		it('acepta un tamaño positivo mínimo', () => {
			expect(BimModelViewerStyle.Convert({ GridPrimarySize: 0.001 }).GridPrimarySize).toBe(0.001);
		});

		it('conserva el valor por defecto de tamaños NaN o infinitos', () => {
			const result: BimModelViewerStyle = BimModelViewerStyle.Convert({ GridPrimarySize: NaN, GridSecondarySize: Infinity });

			expect(result.GridPrimarySize).toBe(1);
			expect(result.GridSecondarySize).toBe(10);
		});

		it('ignora los campos con un tipo erróneo', () => {
			const obj: Partial<BimModelViewerStyle> = JSON.parse(
				'{"GridVisible":"no","HighlightEnabled":1,"GridPrimarySize":"3","BackgroundColor":{"HexColor":"nada"}}'
			) as Partial<BimModelViewerStyle>;
			const result: BimModelViewerStyle = BimModelViewerStyle.Convert(obj);

			expect(result.GridVisible).toBeTrue();
			expect(result.HighlightEnabled).toBeFalse();
			expect(result.GridPrimarySize).toBe(1);
			expect(result.BackgroundColor.HexColor).toBe('#000000');
		});
	});
});

describe('BimModelViewerConfiguration', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	it('el constructor deja las vistas en null, sin visualización y el estilo por defecto', () => {
		const configuration: BimModelViewerConfiguration = new BimModelViewerConfiguration(5);

		expect(configuration.ModelId).toBe(5);
		expect(configuration.CurrentView).toBeNull();
		expect(configuration.DefaultView).toBeNull();
		expect(configuration.VisualizationId).toBe(ID_NUMERIC_UNDEFINED);
		expect(configuration.Style.GridVisible).toBeTrue();
	});

	it('Clone copia el estilo, para cambiarlo sin tocar el original, y conserva el resto', () => {
		const view: BimViewerView = new BimViewerView(new BimViewerPoint(1, 2, 3), new BimViewerPoint(0, 0, 0));
		const original: BimModelViewerConfiguration = new BimModelViewerConfiguration(4, new BimModelViewerStyle(), view, null, 8);
		const copy: BimModelViewerConfiguration = original.Clone();

		copy.Style.GridVisible = false;

		expect(original.Style.GridVisible).toBeTrue();
		expect(copy.ModelId).toBe(4);
		expect(copy.VisualizationId).toBe(8);
		expect(copy.DefaultView).toBe(view);
		expect(copy.CurrentView).toBeNull();
	});

	describe('Convert', () => {
		it('recupera el identificador del modelo y completa el resto con valores por defecto', () => {
			const result: BimModelViewerConfiguration | null = BimModelViewerConfiguration.Convert({ ModelId: 9 });

			expect(result?.ModelId).toBe(9);
			expect(result?.DefaultView).toBeNull();
			expect(result?.CurrentView).toBeNull();
			expect(result?.VisualizationId).toBe(ID_NUMERIC_UNDEFINED);
			expect(result?.Style.GridSecondarySize).toBe(10);
		});

		it('recupera la visualización elegida y deja sin definir la que no es un número', () => {
			expect(BimModelViewerConfiguration.Convert({ ModelId: 1, VisualizationId: 6 })?.VisualizationId).toBe(6);

			const obj: Partial<BimModelViewerConfiguration> = JSON.parse(
				'{"ModelId":1,"VisualizationId":"6"}'
			) as Partial<BimModelViewerConfiguration>;

			expect(BimModelViewerConfiguration.Convert(obj)?.VisualizationId).toBe(ID_NUMERIC_UNDEFINED);
		});

		it('acepta el identificador 0 y los negativos (solo exige que sea un número)', () => {
			expect(BimModelViewerConfiguration.Convert({ ModelId: 0 })?.ModelId).toBe(0);
			expect(BimModelViewerConfiguration.Convert({ ModelId: -1 })?.ModelId).toBe(-1);
		});

		it('devuelve null y avisa si falta el identificador', () => {
			expect(BimModelViewerConfiguration.Convert({})).toBeNull();
			expect(console.warn).toHaveBeenCalledTimes(1);
		});

		it('devuelve null si el identificador no es un número', () => {
			const obj: Partial<BimModelViewerConfiguration> = JSON.parse('{"ModelId":"4"}') as Partial<BimModelViewerConfiguration>;

			expect(BimModelViewerConfiguration.Convert(obj)).toBeNull();
			expect(BimModelViewerConfiguration.Convert({ ModelId: NaN })).toBeNull();
		});

		it('devuelve null con null o undefined', () => {
			expect(BimModelViewerConfiguration.Convert(null)).toBeNull();
			expect(BimModelViewerConfiguration.Convert(undefined)).toBeNull();
		});

		it('recupera las vistas válidas y descarta las inválidas', () => {
			const obj: Partial<BimModelViewerConfiguration> = JSON.parse(
				'{"ModelId":1,"DefaultView":{"Position":{"X":1,"Y":2,"Z":3},"Target":{"X":0,"Y":0,"Z":0}},"CurrentView":{"Position":{"X":1}}}'
			) as Partial<BimModelViewerConfiguration>;
			const result: BimModelViewerConfiguration | null = BimModelViewerConfiguration.Convert(obj);

			expect(result?.DefaultView?.Position.Z).toBe(3);
			expect(result?.CurrentView).toBeNull();
		});
	});
});

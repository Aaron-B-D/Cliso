import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerView } from 'src/app/shared/components/bimViewer/models/bimViewerView.models';
import { Color } from 'src/app/shared/models/color/color.models';
import { BimModelViewerMapper } from 'src/app/shared/utils/mappers/bimModelViewerMapper.utils';

describe('BimModelViewerMapper.ViewFromJson', () => {
	it('crea la vista con posición y objetivo válidos', () => {
		const view: BimViewerView | null = BimModelViewerMapper.ViewFromJson({
			Position: new BimViewerPoint(1, 2, 3),
			Target: new BimViewerPoint(4, -5.5, 0)
		});

		expect(view?.Position.X).toBe(1);
		expect(view?.Target.Y).toBe(-5.5);
		expect(view?.Target.Z).toBe(0);
	});

	it('devuelve null con null, undefined o un objeto vacío', () => {
		expect(BimModelViewerMapper.ViewFromJson(null)).toBeNull();
		expect(BimModelViewerMapper.ViewFromJson(undefined)).toBeNull();
		expect(BimModelViewerMapper.ViewFromJson({})).toBeNull();
	});

	it('devuelve null si falta la posición o el objetivo', () => {
		expect(BimModelViewerMapper.ViewFromJson({ Position: new BimViewerPoint(1, 2, 3) })).toBeNull();
		expect(BimModelViewerMapper.ViewFromJson({ Target: new BimViewerPoint(1, 2, 3) })).toBeNull();
	});

	it('devuelve null si a un punto le falta una coordenada', () => {
		const obj: Partial<BimViewerView> = JSON.parse(
			'{"Position":{"X":1,"Y":2},"Target":{"X":1,"Y":2,"Z":3}}'
		) as Partial<BimViewerView>;

		expect(BimModelViewerMapper.ViewFromJson(obj)).toBeNull();
	});

	it('devuelve null si una coordenada no es un número', () => {
		const obj: Partial<BimViewerView> = JSON.parse(
			'{"Position":{"X":"1","Y":2,"Z":3},"Target":{"X":1,"Y":2,"Z":3}}'
		) as Partial<BimViewerView>;

		expect(BimModelViewerMapper.ViewFromJson(obj)).toBeNull();
	});

	it('devuelve null con NaN o infinitos', () => {
		expect(
			BimModelViewerMapper.ViewFromJson({ Position: new BimViewerPoint(NaN, 0, 0), Target: new BimViewerPoint(0, 0, 0) })
		).toBeNull();
		expect(
			BimModelViewerMapper.ViewFromJson({ Position: new BimViewerPoint(0, 0, 0), Target: new BimViewerPoint(0, Infinity, 0) })
		).toBeNull();
	});
});

describe('BimModelViewerMapper.ToViewerColor', () => {
	it('traduce el color a hexadecimal opaco #RRGGBB', () => {
		expect(BimModelViewerMapper.ToViewerColor(Color.FromHex('#2F3336'))).toBe('#2F3336');
	});
});

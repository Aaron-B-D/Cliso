import { BimViewerSceneStyle } from 'src/app/shared/components/bimViewer/models/bimViewerSceneStyle.models';

describe('BimViewerSceneStyle', () => {
	it('sin argumentos usa el estilo por defecto', () => {
		const style: BimViewerSceneStyle = new BimViewerSceneStyle();

		expect(style.BackgroundColor).toBe('#000000');
		expect(style.GridColor).toBe('#2F3336');
		expect(style.GridPrimarySize).toBe(1);
		expect(style.GridSecondarySize).toBe(10);
		expect(style.GridVisible).toBeTrue();
	});

	it('los argumentos recibidos sustituyen a los valores por defecto, uno a uno', () => {
		const style: BimViewerSceneStyle = new BimViewerSceneStyle('#111111');

		expect(style.BackgroundColor).toBe('#111111');
		expect(style.GridColor).toBe('#2F3336');
	});

	it('admite un tamaño 0 y la rejilla oculta sin tomar el valor por defecto', () => {
		const style: BimViewerSceneStyle = new BimViewerSceneStyle('#000000', '#FFFFFF', 0, 0, false);

		expect(style.GridPrimarySize).toBe(0);
		expect(style.GridSecondarySize).toBe(0);
		expect(style.GridVisible).toBeFalse();
	});
});

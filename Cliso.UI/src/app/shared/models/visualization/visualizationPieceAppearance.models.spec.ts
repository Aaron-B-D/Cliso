import { Color } from 'src/app/shared/models/color/color.models';
import { VisualizationPieceAppearance } from 'src/app/shared/models/visualization/visualizationPieceAppearance.models';

describe('VisualizationPieceAppearance', (): void => {
	it('guarda el color y deja la opacidad total y la visibilidad a través del modelo por defecto', (): void => {
		const appearance: VisualizationPieceAppearance = new VisualizationPieceAppearance(new Color('#00FF00'));

		expect(appearance.Color.HexColor).toBe('#00FF00');
		expect(appearance.Opacity).toBe(1);
		expect(appearance.VisibleThroughModel).toBeTrue();
	});

	it('Clone copia todos los campos sin compartir el color con el original', (): void => {
		const appearance: VisualizationPieceAppearance = new VisualizationPieceAppearance(new Color('#00FF00'));

		appearance.Opacity = 0.3;
		appearance.VisibleThroughModel = false;

		const clone: VisualizationPieceAppearance = appearance.Clone();

		clone.Color.HexColor = '#000000';

		expect(clone).not.toBe(appearance);
		expect(clone.Opacity).toBe(0.3);
		expect(clone.VisibleThroughModel).toBeFalse();
		expect(appearance.Color.HexColor).toBe('#00FF00');
	});
});

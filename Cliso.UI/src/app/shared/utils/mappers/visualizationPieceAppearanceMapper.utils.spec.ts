import { VisualizationPieceAppearanceDto } from 'src/app/shared/definitions/dtos.definitions';
import { VisualizationPieceAppearance } from 'src/app/shared/models/visualization/visualizationPieceAppearance.models';
import { VisualizationPieceAppearanceMapper } from 'src/app/shared/utils/mappers/visualizationPieceAppearanceMapper.utils';

function createDto(): VisualizationPieceAppearanceDto {
	return { color: '#00FF00', opacity: 0.4, visible_through_model: false };
}

describe('VisualizationPieceAppearanceMapper', (): void => {
	it('convierte el DTO a apariencia campo a campo', (): void => {
		const appearance: VisualizationPieceAppearance = VisualizationPieceAppearanceMapper.ToModel(createDto());

		expect(appearance.Color.HexColor).toBe('#00FF00');
		expect(appearance.Opacity).toBe(0.4);
		expect(appearance.VisibleThroughModel).toBeFalse();
	});

	it('un color no hexadecimal lanza un error', (): void => {
		const dto: VisualizationPieceAppearanceDto = createDto();

		dto.color = 'rojo';

		expect((): VisualizationPieceAppearance => VisualizationPieceAppearanceMapper.ToModel(dto)).toThrowError();
	});

	it('ida y vuelta conserva todos los datos', (): void => {
		const dto: VisualizationPieceAppearanceDto = createDto();

		expect(VisualizationPieceAppearanceMapper.ToDto(VisualizationPieceAppearanceMapper.ToModel(dto))).toEqual(dto);
	});
});

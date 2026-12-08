import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { BimModelVisualizationPolylinePieceDto } from 'src/app/shared/definitions/dtos.definitions';
import { BimModelVisualizationPolylinePiece } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePiece.models';
import { BimModelVisualizationPolylinePieceMapper } from 'src/app/shared/utils/mappers/bimModelVisualizationPolylinePieceMapper.utils';

function createDto(): BimModelVisualizationPolylinePieceDto {
	return {
		appearance: { color: '#00FF00', opacity: 0.5, visible_through_model: false },
		description: 'Recorrido de evacuación',
		id: 7,
		layer_order: 3,
		points: [
			{ description: 'Entrada', name: 'Puerta', x: 1, y: 2, z: 3 },
			{ description: '', name: '', x: 4, y: 5, z: 6 }
		],
		title: 'Ruta',
		type: 'POLYLINE',
		width: 4
	};
}

describe('BimModelVisualizationPolylinePieceMapper', (): void => {
	it('convierte el DTO a pieza campo a campo', (): void => {
		const piece: BimModelVisualizationPolylinePiece = BimModelVisualizationPolylinePieceMapper.ToModel(createDto());

		expect(piece.Id).toBe(7);
		expect(piece.LayerOrder).toBe(3);
		expect(piece.Title).toBe('Ruta');
		expect(piece.Description).toBe('Recorrido de evacuación');
		expect(piece.Appearance.Color.HexColor).toBe('#00FF00');
		expect(piece.Appearance.Opacity).toBe(0.5);
		expect(piece.Appearance.VisibleThroughModel).toBeFalse();
		expect(piece.Width).toBe(4);
		expect(piece.Points.length).toBe(2);
		expect(piece.Points[0].Name).toBe('Puerta');
		expect(piece.Points[0].Description).toBe('Entrada');
		expect(piece.Points[1].X).toBe(4);
		expect(piece.Points[1].Z).toBe(6);
	});

	it('deja vacíos el nombre y la descripción que el API no envía', (): void => {
		const dto: BimModelVisualizationPolylinePieceDto = createDto();
		const points: unknown[] = dto.points;

		points[0] = { x: 1, y: 2, z: 3 };

		const piece: BimModelVisualizationPolylinePiece = BimModelVisualizationPolylinePieceMapper.ToModel(dto);

		expect(piece.Points[0].Name).toBe('');
		expect(piece.Points[0].Description).toBe('');
	});

	it('pone el identificador sin asignar cuando el API no lo envía', (): void => {
		const dto: BimModelVisualizationPolylinePieceDto = createDto();

		dto.id = null;

		expect(BimModelVisualizationPolylinePieceMapper.ToModel(dto).Id).toBe(ID_NUMERIC_UNDEFINED);
	});

	it('convierte la pieza a DTO y no envía el identificador de una pieza sin guardar', (): void => {
		const piece: BimModelVisualizationPolylinePiece = BimModelVisualizationPolylinePieceMapper.ToModel(createDto());

		piece.Id = ID_NUMERIC_UNDEFINED;

		const dto: BimModelVisualizationPolylinePieceDto = BimModelVisualizationPolylinePieceMapper.ToDto(piece);

		expect(dto.id).toBeNull();
		expect(dto.type).toBe('POLYLINE');
		expect(dto.points[0]).toEqual({ description: 'Entrada', name: 'Puerta', x: 1, y: 2, z: 3 });
	});

	it('ida y vuelta conserva todos los datos', (): void => {
		const dto: BimModelVisualizationPolylinePieceDto = createDto();

		expect(BimModelVisualizationPolylinePieceMapper.ToDto(BimModelVisualizationPolylinePieceMapper.ToModel(dto))).toEqual(dto);
	});
});

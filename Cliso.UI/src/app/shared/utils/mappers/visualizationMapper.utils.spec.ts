import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import {
	BimModelVisualizationMarkerPieceDto,
	VisualizationDto,
	VisualizationPieceDto
} from 'src/app/shared/definitions/dtos.definitions';
import { VisualizationPieceType } from 'src/app/shared/definitions/visualization.definitions';
import { BimModelVisualizationMarkerPiece } from 'src/app/shared/models/visualization/bimModelVisualizationMarkerPiece.models';
import { Visualization } from 'src/app/shared/models/visualization/visualization.models';
import { VisualizationMapper } from 'src/app/shared/utils/mappers/visualizationMapper.utils';
import { VisualizationPieceMapper } from 'src/app/shared/utils/mappers/visualizationPieceMapper.utils';

function createMarkerDto(id: number | null): BimModelVisualizationMarkerPieceDto {
	return {
		anchor_id: null,
		appearance: { color: '#FF0000', opacity: 1, visible_through_model: true },
		description: '',
		dim_when_idle: false,
		highlight_on_select: false,
		icon: 'PIN',
		id: id,
		layer_order: 0,
		link: '',
		link_target: 'NEW_WINDOW',
		position: { x: 0, y: 0, z: 0 },
		size: 1,
		text_color: '#FFFFFF',
		title: 'T',
		title_position: 'BELOW',
		type: 'MARKER'
	};
}

describe('VisualizationPieceMapper', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	it('ToModel crea la clase que indica el tipo de la pieza', () => {
		const piece: BimModelVisualizationMarkerPiece = VisualizationPieceMapper.ToModel(
			createMarkerDto(3)
		) as BimModelVisualizationMarkerPiece;

		expect(piece instanceof BimModelVisualizationMarkerPiece).toBeTrue();
		expect(piece.Id).toBe(3);
		expect(piece.Type).toBe(VisualizationPieceType.MARKER);
	});

	it('ToDto delega en el mapper del tipo de la pieza', () => {
		const dto: VisualizationPieceDto = VisualizationPieceMapper.ToDto(BimModelVisualizationMarkerPiece.CreateDefault());

		expect(dto.type).toBe('MARKER');
		expect(dto.id).toBeNull();
	});

	it('ToModel con un tipo desconocido lanza un error', () => {
		const dto: VisualizationPieceDto = { id: 1, layer_order: 0, title: '', type: 'NO_EXISTE' };

		expect((): unknown => VisualizationPieceMapper.ToModel(dto)).toThrowError(/no soportado/);
	});
});

describe('VisualizationMapper', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	describe('ToDto', () => {
		it('convierte los campos, deja user_id a null y manda las piezas convertidas', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();
			const visualization: Visualization = new Visualization(4, 9, 6, 'Nombre', 'Desc', 'Obs', true, [piece]);
			const dto: VisualizationDto = VisualizationMapper.ToDto(visualization);

			expect(dto.id).toBe(4);
			expect(dto.user_id).toBeNull();
			expect(dto.bim_model_id).toBe(6);
			expect(dto.name).toBe('Nombre');
			expect(dto.description).toBe('Desc');
			expect(dto.observations).toBe('Obs');
			expect(dto.is_public).toBeTrue();
			expect(dto.pieces?.length).toBe(1);
			expect(dto.pieces?.[0].type).toBe('MARKER');
		});

		it('una visualización sin guardar va con id null', () => {
			const visualization: Visualization = new Visualization(
				ID_NUMERIC_UNDEFINED,
				ID_NUMERIC_UNDEFINED,
				1,
				'',
				'',
				'',
				false,
				null
			);

			expect(VisualizationMapper.ToDto(visualization).id).toBeNull();
		});

		it('sin piezas (null) manda null; con una lista vacía manda una lista vacía', () => {
			const withoutPieces: Visualization = new Visualization(1, 1, 1, '', '', '', false, null);
			const emptyPieces: Visualization = new Visualization(1, 1, 1, '', '', '', false, []);

			expect(VisualizationMapper.ToDto(withoutPieces).pieces).toBeNull();
			expect(VisualizationMapper.ToDto(emptyPieces).pieces).toEqual([]);
		});
	});

	describe('ToModel', () => {
		it('convierte los campos y las piezas', () => {
			const dto: VisualizationDto = {
				id: 4,
				user_id: 9,
				bim_model_id: 6,
				name: 'Nombre',
				description: 'Desc',
				observations: 'Obs',
				is_public: true,
				pieces: [createMarkerDto(1), createMarkerDto(2)]
			};
			const visualization: Visualization = VisualizationMapper.ToModel(dto);

			expect(visualization.Id).toBe(4);
			expect(visualization.UserId).toBe(9);
			expect(visualization.BimModelId).toBe(6);
			expect(visualization.Name).toBe('Nombre');
			expect(visualization.Description).toBe('Desc');
			expect(visualization.Observations).toBe('Obs');
			expect(visualization.IsPublic).toBeTrue();
			expect(visualization.Pieces?.length).toBe(2);
			expect(visualization.Pieces?.[1].Id).toBe(2);
		});

		it('un id o un user_id null pasan a ser el identificador sin definir', () => {
			const dto: VisualizationDto = {
				id: null,
				user_id: null,
				bim_model_id: 1,
				name: '',
				description: '',
				observations: '',
				is_public: false,
				pieces: null
			};
			const visualization: Visualization = VisualizationMapper.ToModel(dto);

			expect(visualization.Id).toBe(ID_NUMERIC_UNDEFINED);
			expect(visualization.UserId).toBe(ID_NUMERIC_UNDEFINED);
			expect(visualization.Pieces).toBeNull();
		});

		it('una lista vacía de piezas se conserva vacía', () => {
			const dto: VisualizationDto = {
				id: 1,
				user_id: 1,
				bim_model_id: 1,
				name: '',
				description: '',
				observations: '',
				is_public: false,
				pieces: []
			};

			expect(VisualizationMapper.ToModel(dto).Pieces).toEqual([]);
		});

		it('una pieza de tipo desconocido se salta y avisa, sin impedir cargar las demás', () => {
			const dto: VisualizationDto = {
				id: 1,
				user_id: 1,
				bim_model_id: 1,
				name: '',
				description: '',
				observations: '',
				is_public: false,
				pieces: [createMarkerDto(1), { id: 2, layer_order: 1, title: '', type: 'NO_EXISTE' }, createMarkerDto(3)]
			};
			const visualization: Visualization = VisualizationMapper.ToModel(dto);

			expect(visualization.Pieces?.length).toBe(2);
			expect(visualization.SkippedPiecesCount).toBe(1);
			expect(visualization.Pieces?.[0].Id).toBe(1);
			expect(visualization.Pieces?.[1].Id).toBe(3);
			expect(console.warn).toHaveBeenCalledTimes(1);
		});
	});
});

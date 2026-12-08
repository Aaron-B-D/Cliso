import { ID_NUMERIC_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { BimModelVisualizationMarkerPieceDto } from 'src/app/shared/definitions/dtos.definitions';
import {
	VisualizationMarkerIcon,
	VisualizationMarkerLinkTarget,
	VisualizationMarkerTitlePosition
} from 'src/app/shared/definitions/visualization.definitions';
import { Color } from 'src/app/shared/models/color/color.models';
import { BimModelPoint } from 'src/app/shared/models/visualization/bimModelPoint.models';
import { BimModelVisualizationMarkerPiece } from 'src/app/shared/models/visualization/bimModelVisualizationMarkerPiece.models';
import { VisualizationPieceAppearance } from 'src/app/shared/models/visualization/visualizationPieceAppearance.models';
import { BimModelVisualizationMarkerPieceMapper } from 'src/app/shared/utils/mappers/bimModelVisualizationMarkerPieceMapper.utils';

function createDto(): BimModelVisualizationMarkerPieceDto {
	return {
		anchor_id: 5,
		appearance: { color: '#00FF00', opacity: 0.4, visible_through_model: false },
		description: 'Desc',
		dim_when_idle: true,
		highlight_on_select: true,
		icon: 'FLAG',
		id: 8,
		layer_order: 3,
		link: 'https://example.com',
		link_target: 'CURRENT_TAB',
		position: { x: 1, y: 2, z: 3 },
		size: 2,
		text_color: '#112233',
		title: 'Título',
		title_position: 'RIGHT',
		type: 'MARKER'
	};
}

describe('BimModelVisualizationMarkerPieceMapper', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	describe('ToDto', () => {
		it('convierte campo a campo y fija el tipo MARKER', () => {
			const piece: BimModelVisualizationMarkerPiece = new BimModelVisualizationMarkerPiece(
				8,
				'Título',
				new BimModelPoint(1, 2, 3),
				new VisualizationPieceAppearance(new Color('#00FF00')),
				VisualizationMarkerIcon.FLAG,
				2,
				5
			);

			piece.Description = 'Desc';
			piece.DimWhenIdle = true;
			piece.HighlightOnSelect = true;
			piece.LayerOrder = 3;
			piece.Link = 'https://example.com';
			piece.LinkTarget = VisualizationMarkerLinkTarget.CURRENT_TAB;
			piece.Appearance.Opacity = 0.4;
			piece.TextColor = new Color('#112233');
			piece.TitlePosition = VisualizationMarkerTitlePosition.RIGHT;
			piece.Appearance.VisibleThroughModel = false;

			expect(BimModelVisualizationMarkerPieceMapper.ToDto(piece)).toEqual(createDto());
		});

		it('una pieza sin guardar va con id null', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			expect(BimModelVisualizationMarkerPieceMapper.ToDto(piece).id).toBeNull();
		});

		it('una pieza libre va con anchor_id null, y una anclada al elemento 0 conserva el 0', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			expect(BimModelVisualizationMarkerPieceMapper.ToDto(piece).anchor_id).toBeNull();

			piece.AnchorId = 0;

			expect(BimModelVisualizationMarkerPieceMapper.ToDto(piece).anchor_id).toBe(0);
		});

		it('un id 0 es un id real, no "sin guardar"', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			piece.Id = 0;

			expect(ID_NUMERIC_UNDEFINED === 0).toBeFalse();
			expect(BimModelVisualizationMarkerPieceMapper.ToDto(piece).id).toBe(0);
		});
	});

	describe('ToModel', () => {
		it('convierte campo a campo', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPieceMapper.ToModel(createDto());

			expect(piece.Id).toBe(8);
			expect(piece.LayerOrder).toBe(3);
			expect(piece.AnchorId).toBe(5);
			expect(piece.Position.X).toBe(1);
			expect(piece.Position.Y).toBe(2);
			expect(piece.Position.Z).toBe(3);
			expect(piece.Appearance.Color.HexColor).toBe('#00FF00');
			expect(piece.TextColor.HexColor).toBe('#112233');
			expect(piece.Description).toBe('Desc');
			expect(piece.DimWhenIdle).toBeTrue();
			expect(piece.HighlightOnSelect).toBeTrue();
			expect(piece.Icon).toBe(VisualizationMarkerIcon.FLAG);
			expect(piece.Link).toBe('https://example.com');
			expect(piece.LinkTarget).toBe(VisualizationMarkerLinkTarget.CURRENT_TAB);
			expect(piece.Appearance.Opacity).toBe(0.4);
			expect(piece.Size).toBe(2);
			expect(piece.Title).toBe('Título');
			expect(piece.TitlePosition).toBe(VisualizationMarkerTitlePosition.RIGHT);
			expect(piece.Appearance.VisibleThroughModel).toBeFalse();
			expect(console.warn).not.toHaveBeenCalled();
		});

		it('un id null pasa a ser el identificador sin definir', () => {
			const dto: BimModelVisualizationMarkerPieceDto = createDto();

			dto.id = null;

			expect(BimModelVisualizationMarkerPieceMapper.ToModel(dto).Id).toBe(ID_NUMERIC_UNDEFINED);
		});

		it('un anchor_id null deja la pieza libre', () => {
			const dto: BimModelVisualizationMarkerPieceDto = createDto();

			dto.anchor_id = null;

			expect(BimModelVisualizationMarkerPieceMapper.ToModel(dto).AnchorId).toBeNull();
		});

		it('un icono, destino o posición desconocidos toman el valor por defecto y avisan', () => {
			const dto: BimModelVisualizationMarkerPieceDto = createDto();

			dto.icon = 'NO_EXISTE';
			dto.link_target = 'NO_EXISTE';
			dto.title_position = 'NO_EXISTE';

			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPieceMapper.ToModel(dto);

			expect(piece.Icon).toBe(VisualizationMarkerIcon.PIN);
			expect(piece.LinkTarget).toBe(VisualizationMarkerLinkTarget.NEW_WINDOW);
			expect(piece.TitlePosition).toBe(VisualizationMarkerTitlePosition.BELOW);
			expect(console.warn).toHaveBeenCalledTimes(3);
		});

		it('reconoce todos los valores de los enumerados', () => {
			for (const icon of Object.values(VisualizationMarkerIcon)) {
				const dto: BimModelVisualizationMarkerPieceDto = createDto();

				dto.icon = icon;

				expect(BimModelVisualizationMarkerPieceMapper.ToModel(dto).Icon).toBe(icon);
			}

			for (const target of Object.values(VisualizationMarkerLinkTarget)) {
				const dto: BimModelVisualizationMarkerPieceDto = createDto();

				dto.link_target = target;

				expect(BimModelVisualizationMarkerPieceMapper.ToModel(dto).LinkTarget).toBe(target);
			}

			for (const position of Object.values(VisualizationMarkerTitlePosition)) {
				const dto: BimModelVisualizationMarkerPieceDto = createDto();

				dto.title_position = position;

				expect(BimModelVisualizationMarkerPieceMapper.ToModel(dto).TitlePosition).toBe(position);
			}

			expect(console.warn).not.toHaveBeenCalled();
		});

		it('un color no hexadecimal lanza un error', () => {
			const dto: BimModelVisualizationMarkerPieceDto = createDto();

			dto.appearance.color = 'rojo';

			expect((): BimModelVisualizationMarkerPiece => BimModelVisualizationMarkerPieceMapper.ToModel(dto)).toThrowError();
		});

		it('ida y vuelta: ToDto(ToModel(dto)) devuelve el mismo dto', () => {
			const dto: BimModelVisualizationMarkerPieceDto = createDto();

			expect(BimModelVisualizationMarkerPieceMapper.ToDto(BimModelVisualizationMarkerPieceMapper.ToModel(dto))).toEqual(dto);
		});
	});
});

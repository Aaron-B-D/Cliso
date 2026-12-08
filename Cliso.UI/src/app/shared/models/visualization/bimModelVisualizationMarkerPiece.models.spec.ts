import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { ID_NUMERIC_UNDEFINED, STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import {
	VisualizationMarkerIcon,
	VisualizationMarkerLinkTarget,
	VisualizationMarkerTitlePosition,
	VisualizationPieceType
} from 'src/app/shared/definitions/visualization.definitions';
import { Color } from 'src/app/shared/models/color/color.models';
import { BimModelPoint } from 'src/app/shared/models/visualization/bimModelPoint.models';
import { BimModelVisualizationMarkerPiece } from 'src/app/shared/models/visualization/bimModelVisualizationMarkerPiece.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { VisualizationPieceAppearance } from 'src/app/shared/models/visualization/visualizationPieceAppearance.models';

describe('BimModelVisualizationMarkerPiece', () => {
	describe('constructor', () => {
		it('asigna los datos recibidos y deja el resto con sus valores por defecto', () => {
			const piece: BimModelVisualizationMarkerPiece = new BimModelVisualizationMarkerPiece(
				4,
				'Título',
				new BimModelPoint(1, 2, 3),
				new VisualizationPieceAppearance(new Color('#00FF00')),
				VisualizationMarkerIcon.FLAG,
				2,
				8
			);

			expect(piece.Id).toBe(4);
			expect(piece.Type).toBe(VisualizationPieceType.MARKER);
			expect(piece.Position.Z).toBe(3);
			expect(piece.Appearance.Color.HexColor).toBe('#00FF00');
			expect(piece.Icon).toBe(VisualizationMarkerIcon.FLAG);
			expect(piece.Size).toBe(2);
			expect(piece.Title).toBe('Título');
			expect(piece.AnchorId).toBe(8);
			expect(piece.Description).toBe(STRING_UNDEFINED);
			expect(piece.DimWhenIdle).toBeFalse();
			expect(piece.HighlightOnSelect).toBeFalse();
			expect(piece.Link).toBe(STRING_UNDEFINED);
			expect(piece.LinkTarget).toBe(VisualizationMarkerLinkTarget.NEW_WINDOW);
			expect(piece.Appearance.Opacity).toBe(1);
			expect(piece.TextColor.HexColor).toBe('#FFFFFF');
			expect(piece.TitlePosition).toBe(VisualizationMarkerTitlePosition.BELOW);
			expect(piece.Appearance.VisibleThroughModel).toBeTrue();
		});
	});

	describe('CreateDefault', () => {
		it('crea un marcador sin guardar, en el origen, rojo, chincheta, tamaño normal, sin título y libre', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			expect(piece.Id).toBe(ID_NUMERIC_UNDEFINED);
			expect(piece.Position.X).toBe(0);
			expect(piece.Position.Y).toBe(0);
			expect(piece.Position.Z).toBe(0);
			expect(piece.Appearance.Color.HexColor).toBe('#FF0000');
			expect(piece.Icon).toBe(VisualizationMarkerIcon.PIN);
			expect(piece.Size).toBe(1);
			expect(piece.Title).toBe(STRING_UNDEFINED);
			expect(piece.AnchorId).toBeNull();
		});

		it('cada llamada crea un marcador independiente', () => {
			const first: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();
			const second: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			first.Position.X = 5;
			first.Appearance.Color.HexColor = '#000000';

			expect(second.Position.X).toBe(0);
			expect(second.Appearance.Color.HexColor).toBe('#FF0000');
			expect(second.LocalId).not.toBe(first.LocalId);
		});
	});

	describe('CreateAt', () => {
		it('coloca el marcador donde se hizo clic, anclado al elemento alcanzado y con el título dado', () => {
			const hit: BimViewerHit = new BimViewerHit(new BimViewerPoint(1.5, -2, 3), 42, 'guid-42');
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateAt(hit, 'Marcador 1');

			expect(piece.Id).toBe(ID_NUMERIC_UNDEFINED);
			expect(piece.Position.X).toBe(1.5);
			expect(piece.Position.Y).toBe(-2);
			expect(piece.Position.Z).toBe(3);
			expect(piece.AnchorId).toBe(42);
			expect(piece.Title).toBe('Marcador 1');
			expect(piece.Appearance.Color.HexColor).toBe('#FF0000');
			expect(piece.Icon).toBe(VisualizationMarkerIcon.PIN);
			expect(piece.Size).toBe(1);
		});

		it('copia el punto: cambiar el marcador no altera el del hit', () => {
			const hit: BimViewerHit = new BimViewerHit(new BimViewerPoint(1, 2, 3), 1, 'g');
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateAt(hit, '');

			piece.Position.X = 100;

			expect(hit.Point.X).toBe(1);
		});
	});

	describe('GetFocusPoint', () => {
		it('devuelve una copia de la posición', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			piece.Position = new BimModelPoint(1, 2, 3);

			const point: BimViewerPoint | null = piece.GetFocusPoint();

			expect(point?.X).toBe(1);
			expect(point?.Y).toBe(2);
			expect(point?.Z).toBe(3);
			expect(point).not.toBe(piece.Position);
		});
	});

	describe('GetLabel', () => {
		it('devuelve el título, también si está vacío', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			expect(piece.GetLabel()).toBe('');

			piece.Title = 'Puerta';

			expect(piece.GetLabel()).toBe('Puerta');
		});
	});

	describe('GetTooltip', () => {
		it('devuelve el título, la descripción y el enlace del marcador', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			piece.Description = 'Puerta doble';
			piece.Link = 'https://example.com';
			piece.LinkTarget = VisualizationMarkerLinkTarget.CURRENT_TAB;
			piece.Title = 'Entrada';

			expect(piece.GetTooltip()).toEqual({
				Description: 'Puerta doble',
				Link: 'https://example.com',
				LinkTarget: VisualizationMarkerLinkTarget.CURRENT_TAB,
				Title: 'Entrada'
			});
		});
	});

	describe('Move', () => {
		it('un marcador libre sigue libre al moverlo', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			piece.Move(new BimViewerPoint(4, 5, 6), 77);

			expect(piece.Position.X).toBe(4);
			expect(piece.Position.Y).toBe(5);
			expect(piece.Position.Z).toBe(6);
			expect(piece.AnchorId).toBeNull();
		});

		it('un marcador anclado se ancla al elemento donde se suelta', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			piece.AnchorId = 1;
			piece.Move(new BimViewerPoint(0, 0, 0), 77);

			expect(piece.AnchorId).toBe(77);
		});

		it('un marcador anclado al elemento 0 sigue anclado (0 no es "libre")', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			piece.AnchorId = 0;
			piece.Move(new BimViewerPoint(0, 0, 0), 5);

			expect(piece.AnchorId).toBe(5);
		});

		it('copia el punto recibido en vez de guardar la misma instancia', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();
			const point: BimViewerPoint = new BimViewerPoint(1, 1, 1);

			piece.Move(point, 1);
			point.X = 50;

			expect(piece.Position.X).toBe(1);
		});
	});

	describe('Clone', () => {
		it('copia todos los campos, conserva el identificador local y no comparte referencias', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			piece.Id = 9;
			piece.AnchorId = 3;
			piece.Description = 'Desc';
			piece.DimWhenIdle = true;
			piece.HighlightOnSelect = true;
			piece.Icon = VisualizationMarkerIcon.WARNING;
			piece.Link = 'https://example.com';
			piece.LinkTarget = VisualizationMarkerLinkTarget.CURRENT_TAB;
			piece.Appearance.Opacity = 0.5;
			piece.Position = new BimModelPoint(1, 2, 3);
			piece.Size = 2.5;
			piece.TextColor = new Color('#123456');
			piece.Title = 'Título';
			piece.TitlePosition = VisualizationMarkerTitlePosition.RIGHT;
			piece.Appearance.VisibleThroughModel = false;

			const clone: VisualizationPiece = piece.Clone();

			expect(clone instanceof BimModelVisualizationMarkerPiece).toBeTrue();
			expect(clone).not.toBe(piece);
			expect(clone.LocalId).toBe(piece.LocalId);
			expect(clone).toEqual(piece);

			const typed: BimModelVisualizationMarkerPiece = clone as BimModelVisualizationMarkerPiece;

			typed.Position.X = 99;
			typed.Appearance.Color.HexColor = '#000000';
			typed.TextColor.HexColor = '#000000';

			expect(piece.Position.X).toBe(1);
			expect(piece.Appearance.Color.HexColor).toBe('#FF0000');
			expect(piece.TextColor.HexColor).toBe('#123456');
		});
	});
});

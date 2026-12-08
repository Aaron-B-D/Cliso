import {
	BimViewerMarkerIcon,
	BimViewerMarkerLabelPosition,
	BimViewerMarkerLinkTarget
} from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import {
	VisualizationMarkerIcon,
	VisualizationMarkerLinkTarget,
	VisualizationMarkerTitlePosition
} from 'src/app/shared/definitions/visualization.definitions';
import { Color } from 'src/app/shared/models/color/color.models';
import { BimModelPoint } from 'src/app/shared/models/visualization/bimModelPoint.models';
import { BimModelVisualizationMarkerPiece } from 'src/app/shared/models/visualization/bimModelVisualizationMarkerPiece.models';
import { VisualizationPieceAppearance } from 'src/app/shared/models/visualization/visualizationPieceAppearance.models';
import { BimModelViewerMarkerMapper } from 'src/app/shared/utils/mappers/bimModelViewerMarkerMapper.utils';

describe('BimModelViewerMarkerMapper', () => {
	beforeEach(() => {
		spyOn(console, 'warn');
	});

	describe('ToViewerIcon', () => {
		it('traduce cada icono al del mismo nombre', () => {
			for (const icon of Object.values(VisualizationMarkerIcon)) {
				expect(BimModelViewerMarkerMapper.ToViewerIcon(icon) as string).toBe(icon as string);
			}

			expect(console.warn).not.toHaveBeenCalled();
		});

		it('un icono desconocido es una chincheta y avisa', () => {
			expect(BimModelViewerMarkerMapper.ToViewerIcon('X' as VisualizationMarkerIcon)).toBe(BimViewerMarkerIcon.PIN);
			expect(console.warn).toHaveBeenCalledTimes(1);
		});
	});

	describe('ToViewerLabelPosition', () => {
		it('traduce cada posición a la del mismo nombre', () => {
			for (const position of Object.values(VisualizationMarkerTitlePosition)) {
				expect(BimModelViewerMarkerMapper.ToViewerLabelPosition(position) as string).toBe(position as string);
			}

			expect(console.warn).not.toHaveBeenCalled();
		});

		it('una posición desconocida es debajo del icono y avisa', () => {
			expect(BimModelViewerMarkerMapper.ToViewerLabelPosition('X' as VisualizationMarkerTitlePosition)).toBe(
				BimViewerMarkerLabelPosition.BELOW
			);
			expect(console.warn).toHaveBeenCalledTimes(1);
		});
	});

	describe('ToViewerLinkTarget', () => {
		it('traduce cada destino al del mismo nombre', () => {
			for (const target of Object.values(VisualizationMarkerLinkTarget)) {
				expect(BimModelViewerMarkerMapper.ToViewerLinkTarget(target) as string).toBe(target as string);
			}

			expect(console.warn).not.toHaveBeenCalled();
		});

		it('un destino desconocido abre una ventana nueva y avisa', () => {
			expect(BimModelViewerMarkerMapper.ToViewerLinkTarget('X' as VisualizationMarkerLinkTarget)).toBe(
				BimViewerMarkerLinkTarget.NEW_WINDOW
			);
			expect(console.warn).toHaveBeenCalledTimes(1);
		});
	});

	describe('ToViewerMarker', () => {
		it('traduce la pieza campo a campo con el identificador recibido', () => {
			const piece: BimModelVisualizationMarkerPiece = new BimModelVisualizationMarkerPiece(
				1,
				'Título',
				new BimModelPoint(1, 2, 3),
				new VisualizationPieceAppearance(new Color('#00FF00')),
				VisualizationMarkerIcon.WARNING,
				2,
				7
			);

			piece.Description = 'Desc';
			piece.DimWhenIdle = true;
			piece.HighlightOnSelect = true;
			piece.Link = 'https://example.com';
			piece.LinkTarget = VisualizationMarkerLinkTarget.CURRENT_TAB;
			piece.Appearance.Opacity = 0.3;
			piece.TextColor = new Color('#112233');
			piece.TitlePosition = VisualizationMarkerTitlePosition.ABOVE;
			piece.Appearance.VisibleThroughModel = false;

			const marker: BimViewerMarker = BimModelViewerMarkerMapper.ToViewerMarker(piece, 'local-1');

			expect(marker.Id).toBe('local-1');
			expect(marker.Position.X).toBe(1);
			expect(marker.Position.Y).toBe(2);
			expect(marker.Position.Z).toBe(3);
			expect(marker.Color).toBe('#00FF00');
			expect(marker.Icon).toBe(BimViewerMarkerIcon.WARNING);
			expect(marker.Size).toBe(2);
			expect(marker.Label).toBe('Título');
			expect(marker.AnchorLocalId).toBe(7);
			expect(marker.Description).toBe('Desc');
			expect(marker.DimWhenIdle).toBeTrue();
			expect(marker.HighlightAnchorWhenSelected).toBeTrue();
			expect(marker.LabelPosition).toBe(BimViewerMarkerLabelPosition.ABOVE);
			expect(marker.Link).toBe('https://example.com');
			expect(marker.LinkTarget).toBe(BimViewerMarkerLinkTarget.CURRENT_TAB);
			expect(marker.Opacity).toBe(0.3);
			expect(marker.TextColor).toBe('#112233');
			expect(marker.VisibleThroughModel).toBeFalse();
		});

		it('una pieza libre da un marcador sin ancla', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			expect(BimModelViewerMarkerMapper.ToViewerMarker(piece, 'x').AnchorLocalId).toBeNull();
		});

		it('copia la posición: mover el marcador del visor no mueve la pieza', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();
			const marker: BimViewerMarker = BimModelViewerMarkerMapper.ToViewerMarker(piece, 'x');

			marker.Position.X = 9;

			expect(piece.Position.X).toBe(0);
		});

		it('un color con alfa se pasa al visor sin alfa', () => {
			const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

			piece.Appearance.Color = new Color('#FF000080');

			expect(BimModelViewerMarkerMapper.ToViewerMarker(piece, 'x').Color).toBe('#FF0000');
		});
	});
});

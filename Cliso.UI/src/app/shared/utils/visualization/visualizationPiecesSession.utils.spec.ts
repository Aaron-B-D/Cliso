import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { LanguageCode } from 'src/app/shared/definitions/language.definitions';
import { VisualizationPieceListItem, VisualizationPieceType } from 'src/app/shared/definitions/visualization.definitions';
import { BimModelVisualizationMarkerPiece } from 'src/app/shared/models/visualization/bimModelVisualizationMarkerPiece.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { VisualizationPiecesSession } from 'src/app/shared/utils/visualization/visualizationPiecesSession.utils';

function createHit(localId: number = 1): BimViewerHit {
	return new BimViewerHit(new BimViewerPoint(1, 2, 3), localId, 'guid');
}

function createPiece(title: string): BimModelVisualizationMarkerPiece {
	const piece: BimModelVisualizationMarkerPiece = BimModelVisualizationMarkerPiece.CreateDefault();

	piece.Title = title;

	return piece;
}

describe('VisualizationPiecesSession', () => {
	const originalLang: string = document.documentElement.lang;
	const originalTitle: string = document.title;
	let session: VisualizationPiecesSession = new VisualizationPiecesSession();

	beforeEach(() => {
		LanguageManager.SetLanguage(LanguageCode.ES_ES);
		session = new VisualizationPiecesSession();
	});

	afterEach(() => {
		LanguageManager.SetLanguage(LanguageCode.ES_ES);
		document.documentElement.lang = originalLang;
		document.title = originalTitle;
	});

	describe('estado inicial y SetPieces', () => {
		it('empieza sin piezas pedidas ni selección', () => {
			expect(session.HasPieces()).toBeFalse();
			expect(session.Pieces).toBeNull();
			expect(session.SelectedPieceId).toBeNull();
			expect(session.GetItems()).toEqual([]);
			expect(session.GetMarkers()).toEqual([]);
			expect(session.GetSelected()).toBeNull();
		});

		it('SetPieces guarda las piezas y borra la selección', () => {
			const piece: BimModelVisualizationMarkerPiece = createPiece('A');

			session.SetPieces([piece]);
			session.Select(piece.LocalId);
			session.SetPieces([piece]);

			expect(session.HasPieces()).toBeTrue();
			expect(session.SelectedPieceId).toBeNull();
		});

		it('una lista vacía cuenta como piezas pedidas; null, no', () => {
			session.SetPieces([]);

			expect(session.HasPieces()).toBeTrue();

			session.SetPieces(null);

			expect(session.HasPieces()).toBeFalse();
		});
	});

	describe('Add', () => {
		it('sin piezas pedidas no añade nada', () => {
			expect(session.Add(VisualizationPieceType.MARKER, createHit())).toBeNull();
			expect(session.Pieces).toBeNull();
		});

		it('sin tipo no añade nada', () => {
			session.SetPieces([]);

			expect(session.Add(null, createHit())).toBeNull();
			expect(session.Pieces?.length).toBe(0);
		});

		it('un tipo desconocido no añade nada y avisa', () => {
			const warnSpy: jasmine.Spy = spyOn(console, 'warn');

			session.SetPieces([]);

			expect(session.Add('NO_EXISTE' as VisualizationPieceType, createHit())).toBeNull();
			expect(session.Pieces?.length).toBe(0);
			expect(warnSpy).toHaveBeenCalled();
		});

		it('añade la pieza al final, la selecciona y la nombra según el tipo y su posición', () => {
			session.SetPieces([]);

			const first: VisualizationPiece | null = session.Add(VisualizationPieceType.MARKER, createHit());
			const second: VisualizationPiece | null = session.Add(VisualizationPieceType.MARKER, createHit());

			expect(first?.GetLabel()).toBe('Marcador 1');
			expect(second?.GetLabel()).toBe('Marcador 2');
			expect(session.Pieces?.length).toBe(2);
			expect(session.SelectedPieceId).toBe(second?.LocalId ?? null);
		});

		it('el nombre por defecto salta los ya usados', () => {
			session.SetPieces([createPiece('Marcador 2')]);

			const piece: VisualizationPiece | null = session.Add(VisualizationPieceType.MARKER, createHit());

			expect(piece?.GetLabel()).toBe('Marcador 3');
		});

		it('el nombre por defecto usa el idioma vigente al crear la sesión', () => {
			LanguageManager.SetLanguage(LanguageCode.EN_GB);

			const englishSession: VisualizationPiecesSession = new VisualizationPiecesSession();

			englishSession.SetPieces([]);

			expect(englishSession.Add(VisualizationPieceType.MARKER, createHit())?.GetLabel()).toBe('Marker 1');
		});
	});

	describe('Find', () => {
		it('devuelve la pieza con ese identificador local', () => {
			const piece: BimModelVisualizationMarkerPiece = createPiece('A');

			session.SetPieces([createPiece('B'), piece]);

			expect(session.Find(piece.LocalId)).toBe(piece);
		});

		it('un identificador desconocido devuelve undefined y avisa', () => {
			const warnSpy: jasmine.Spy = spyOn(console, 'warn');

			session.SetPieces([createPiece('A')]);

			expect(session.Find('no-existe')).toBeUndefined();
			expect(warnSpy).toHaveBeenCalledTimes(1);
		});

		it('sin piezas devuelve undefined y avisa', () => {
			const warnSpy: jasmine.Spy = spyOn(console, 'warn');

			expect(session.Find('x')).toBeUndefined();
			expect(warnSpy).toHaveBeenCalledTimes(1);
		});
	});

	describe('Select y GetSelected', () => {
		it('devuelve la pieza seleccionada', () => {
			const piece: BimModelVisualizationMarkerPiece = createPiece('A');

			session.SetPieces([piece]);
			session.Select(piece.LocalId);

			expect(session.GetSelected()).toBe(piece);
		});

		it('Select(null) quita la selección', () => {
			const piece: BimModelVisualizationMarkerPiece = createPiece('A');

			session.SetPieces([piece]);
			session.Select(piece.LocalId);
			session.Select(null);

			expect(session.GetSelected()).toBeNull();
		});

		it('un identificador que no existe no da pieza seleccionada', () => {
			session.SetPieces([createPiece('A')]);
			session.Select('no-existe');

			expect(session.GetSelected()).toBeNull();
		});
	});

	describe('DeleteSelected', () => {
		it('borra la pieza seleccionada y quita la selección', () => {
			const first: BimModelVisualizationMarkerPiece = createPiece('A');
			const second: BimModelVisualizationMarkerPiece = createPiece('B');

			session.SetPieces([first, second]);
			session.Select(first.LocalId);

			expect(session.DeleteSelected()).toBeTrue();
			expect(session.Pieces).toEqual([second]);
			expect(session.SelectedPieceId).toBeNull();
		});

		it('sin selección no borra nada', () => {
			session.SetPieces([createPiece('A')]);

			expect(session.DeleteSelected()).toBeFalse();
			expect(session.Pieces?.length).toBe(1);
		});

		it('con una selección que ya no existe no borra nada', () => {
			session.SetPieces([createPiece('A')]);
			session.Select('no-existe');

			expect(session.DeleteSelected()).toBeFalse();
			expect(session.Pieces?.length).toBe(1);
		});

		it('sin piezas pedidas devuelve false', () => {
			session.Select('x');

			expect(session.DeleteSelected()).toBeFalse();
		});
	});

	describe('Move', () => {
		it('mueve la pieza y devuelve true', () => {
			const piece: BimModelVisualizationMarkerPiece = createPiece('A');

			session.SetPieces([piece]);

			expect(session.Move(piece.LocalId, new BimViewerPoint(7, 8, 9), 2)).toBeTrue();
			expect(piece.Position.X).toBe(7);
		});

		it('una pieza desconocida devuelve false y avisa', () => {
			const warnSpy: jasmine.Spy = spyOn(console, 'warn');

			session.SetPieces([createPiece('A')]);

			expect(session.Move('no-existe', new BimViewerPoint(0, 0, 0), 1)).toBeFalse();
			expect(warnSpy).toHaveBeenCalled();
		});
	});

	describe('GetItems', () => {
		it('describe cada pieza con su tipo, su nombre y si está seleccionada', () => {
			const first: BimModelVisualizationMarkerPiece = createPiece('Puerta');
			const second: BimModelVisualizationMarkerPiece = createPiece('Ventana');

			session.SetPieces([first, second]);
			session.Select(second.LocalId);

			const items: VisualizationPieceListItem[] = session.GetItems();

			expect(items.length).toBe(2);
			expect(items[0].Id).toBe(first.LocalId);
			expect(items[0].Name).toBe('Puerta');
			expect(items[0].TypeName).toBe('Marcador');
			expect(items[0].IconText).toBe('Marcador');
			expect(items[0].IconUrl.endsWith('.svg')).toBeTrue();
			expect(items[0].IsSelected).toBeFalse();
			expect(items[1].IsSelected).toBeTrue();
		});

		it('una pieza sin título se muestra con el nombre por defecto según su posición en la lista', () => {
			session.SetPieces([createPiece('A'), createPiece('')]);

			expect(session.GetItems()[1].Name).toBe('Marcador 2');
		});
	});

	describe('GetMarkers', () => {
		it('reúne los marcadores del visor de todas las piezas, con su identificador local', () => {
			const first: BimModelVisualizationMarkerPiece = createPiece('A');
			const second: BimModelVisualizationMarkerPiece = createPiece('B');

			session.SetPieces([first, second]);

			const markers: BimViewerMarker[] = session.GetMarkers();

			expect(markers.map((marker: BimViewerMarker): string => marker.Id)).toEqual([first.LocalId, second.LocalId]);
		});
	});
});

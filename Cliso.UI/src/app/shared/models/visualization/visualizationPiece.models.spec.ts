import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { VisualizationPieceType } from 'src/app/shared/definitions/visualization.definitions';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';

/** Pieza mínima, solo para probar lo que la clase base resuelve por sí misma. */
class StubPiece extends VisualizationPiece {
	public Data: string = 'datos';

	public GetFocusPoint(): BimViewerPoint | null {
		return null;
	}

	public GetLabel(): string {
		return '';
	}

	public GetViewerMarkers(): BimViewerMarker[] {
		return [];
	}

	public Move(): void {
		// No hace nada
	}

	protected createCopy(): StubPiece {
		const copy: StubPiece = new StubPiece(this.Id, this.Type);

		copy.Data = this.Data;

		return copy;
	}
}

describe('VisualizationPiece', () => {
	it('guarda el identificador y el tipo recibidos', () => {
		const piece: StubPiece = new StubPiece(12, VisualizationPieceType.MARKER);

		expect(piece.Id).toBe(12);
		expect(piece.Type).toBe(VisualizationPieceType.MARKER);
	});

	it('cada pieza nueva tiene un identificador local no vacío y distinto', () => {
		const first: StubPiece = new StubPiece(1, VisualizationPieceType.MARKER);
		const second: StubPiece = new StubPiece(1, VisualizationPieceType.MARKER);

		expect(first.LocalId.length).toBeGreaterThan(0);
		expect(first.LocalId).not.toBe(second.LocalId);
	});

	it('Clone devuelve otra instancia del mismo tipo que conserva el identificador local', () => {
		const piece: StubPiece = new StubPiece(3, VisualizationPieceType.MARKER);
		const clone: StubPiece = piece.Clone() as StubPiece;

		expect(clone).not.toBe(piece);
		expect(clone instanceof StubPiece).toBeTrue();
		expect(clone.LocalId).toBe(piece.LocalId);
		expect(clone.Id).toBe(3);
		expect(clone.Data).toBe('datos');
	});

	it('modificar el clon no toca la original', () => {
		const piece: StubPiece = new StubPiece(3, VisualizationPieceType.MARKER);
		const clone: StubPiece = piece.Clone() as StubPiece;

		clone.Data = 'otros';
		clone.Id = 99;

		expect(piece.Data).toBe('datos');
		expect(piece.Id).toBe(3);
	});
});

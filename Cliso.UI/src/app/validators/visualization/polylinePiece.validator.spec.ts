import { BimModelVisualizationPolylinePiece } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePiece.models';
import { BimModelVisualizationPolylinePoint } from 'src/app/shared/models/visualization/bimModelVisualizationPolylinePoint.models';
import { ValidationResult } from 'src/app/validators/common/validationResult/validationResult.models';
import { PolylinePieceValidator } from 'src/app/validators/visualization/polylinePiece.validator';

function createPiece(pointCount: number): BimModelVisualizationPolylinePiece {
	const piece: BimModelVisualizationPolylinePiece = BimModelVisualizationPolylinePiece.CreateEmpty('Ruta');

	for (let index: number = 0; index < pointCount; index++) {
		piece.Points.push(new BimModelVisualizationPolylinePoint(index, 0, 0));
	}

	return piece;
}

describe('PolylinePieceValidator', (): void => {
	const validator: PolylinePieceValidator = new PolylinePieceValidator();

	it('rompe la regla de puntos si no hay ninguno o solo uno', (): void => {
		expect(validator.Validate(createPiece(0)).HasField(PolylinePieceValidator.POINTS)).toBeTrue();
		expect(validator.Validate(createPiece(1)).HasField(PolylinePieceValidator.POINTS)).toBeTrue();
	});

	it('acepta entre 2 y 500 puntos', (): void => {
		expect(validator.Validate(createPiece(2)).IsValid()).toBeTrue();
		expect(validator.Validate(createPiece(500)).IsValid()).toBeTrue();
	});

	it('nombra la multilínea en el aviso para distinguirla de las demás', (): void => {
		const messages: string[] = validator.Validate(createPiece(1)).GetMessages();

		expect(messages.length).toBe(1);
		expect(messages[0]).toContain('Ruta');
	});

	it('sin título, el aviso no deja un nombre vacío entre comillas', (): void => {
		const piece: BimModelVisualizationPolylinePiece = createPiece(1);

		piece.Title = '';

		const messages: string[] = validator.Validate(piece).GetMessages();

		expect(messages.length).toBe(1);
		expect(messages[0]).not.toContain('«»');
	});

	it('rompe la regla con más de 500 puntos', (): void => {
		const result: ValidationResult = validator.Validate(createPiece(501));

		expect(result.HasField(PolylinePieceValidator.POINTS)).toBeTrue();
		expect(result.GetMessages().length).toBe(1);
	});
});

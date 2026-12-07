import { BimViewerMarkerIcon, BimViewerMarkerLabelPosition } from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerMarkerPainter } from 'src/app/shared/components/bimViewer/utils/bimViewerMarkerPainter.utils';

function createMarker(color: string): BimViewerMarker {
	return new BimViewerMarker('m', new BimViewerPoint(0, 0, 0), color, BimViewerMarkerIcon.PIN, 1, '');
}

/** Lee el píxel de un lienzo. */
function readPixel(canvas: HTMLCanvasElement, x: number, y: number): Uint8ClampedArray {
	const context: CanvasRenderingContext2D = canvas.getContext('2d') as CanvasRenderingContext2D;

	return context.getImageData(x, y, 1, 1).data;
}

describe('BimViewerMarkerPainter.CreateMarkerCanvas', () => {
	const center: number = BimViewerMarkerPainter.TEXTURE_SIZE / 2;

	it('crea una imagen cuadrada si el título no va a la derecha', () => {
		const canvas: HTMLCanvasElement = BimViewerMarkerPainter.CreateMarkerCanvas(createMarker('#ff0000'), false);

		expect(canvas.width).toBe(BimViewerMarkerPainter.TEXTURE_SIZE);
		expect(canvas.height).toBe(BimViewerMarkerPainter.TEXTURE_SIZE);
	});

	it('crea una imagen más ancha si el título va a la derecha', () => {
		const marker: BimViewerMarker = createMarker('#ff0000');

		marker.LabelPosition = BimViewerMarkerLabelPosition.RIGHT;

		const canvas: HTMLCanvasElement = BimViewerMarkerPainter.CreateMarkerCanvas(marker, false);

		expect(canvas.width).toBe(BimViewerMarkerPainter.TEXTURE_SIZE * BimViewerMarkerPainter.LABEL_RIGHT_WIDTH_FACTOR);
	});

	it('pinta el círculo con el color del marcador y deja transparente lo de fuera', () => {
		const marker: BimViewerMarker = createMarker('#ff0000');

		// Un icono de chincheta es blanco en el centro: se mira un punto del círculo fuera del icono
		marker.Icon = BimViewerMarkerIcon.PIN;

		const canvas: HTMLCanvasElement = BimViewerMarkerPainter.CreateMarkerCanvas(marker, false);
		const inside: Uint8ClampedArray = readPixel(canvas, center + 30, center);
		const outside: Uint8ClampedArray = readPixel(canvas, 2, 2);

		expect([inside[0], inside[1], inside[2], inside[3]]).toEqual([255, 0, 0, 255]);
		expect(outside[3]).toBe(0);
	});

	it('añade un anillo de selección fuera del círculo', () => {
		const marker: BimViewerMarker = createMarker('#ff0000');
		const ringX: number = center + BimViewerMarkerPainter.CIRCLE_RADIUS + 12;
		const without: Uint8ClampedArray = readPixel(BimViewerMarkerPainter.CreateMarkerCanvas(marker, false), ringX, center);
		const withRing: Uint8ClampedArray = readPixel(BimViewerMarkerPainter.CreateMarkerCanvas(marker, true), ringX, center);

		expect(without[3]).toBe(0);
		expect(withRing[3]).toBeGreaterThan(0);
	});

	it('escribe el título solo si hay texto y la posición no está oculta', () => {
		const withLabel: BimViewerMarker = createMarker('#ff0000');
		const hidden: BimViewerMarker = createMarker('#ff0000');
		const labelY: number = center + BimViewerMarkerPainter.CIRCLE_RADIUS + 34;

		withLabel.Label = 'MMMMMM';
		withLabel.LabelPosition = BimViewerMarkerLabelPosition.BELOW;
		hidden.Label = 'MMMMMM';
		hidden.LabelPosition = BimViewerMarkerLabelPosition.HIDDEN;

		const labelCanvas: HTMLCanvasElement = BimViewerMarkerPainter.CreateMarkerCanvas(withLabel, false);
		const hiddenCanvas: HTMLCanvasElement = BimViewerMarkerPainter.CreateMarkerCanvas(hidden, false);
		const labelData: Uint8ClampedArray = (labelCanvas.getContext('2d') as CanvasRenderingContext2D).getImageData(
			0,
			labelY - 15,
			BimViewerMarkerPainter.TEXTURE_SIZE,
			30
		).data;
		const hiddenData: Uint8ClampedArray = (hiddenCanvas.getContext('2d') as CanvasRenderingContext2D).getImageData(
			0,
			labelY - 15,
			BimViewerMarkerPainter.TEXTURE_SIZE,
			30
		).data;

		expect(labelData.some((value: number): boolean => value > 0)).toBeTrue();
		expect(hiddenData.every((value: number): boolean => value === 0)).toBeTrue();
	});
});

describe('BimViewerMarkerPainter.CreateGroupCanvas', () => {
	it('crea una imagen cuadrada con un círculo blanco en el centro', () => {
		const canvas: HTMLCanvasElement = BimViewerMarkerPainter.CreateGroupCanvas(3);
		const edge: Uint8ClampedArray = readPixel(
			canvas,
			BimViewerMarkerPainter.TEXTURE_SIZE / 2 + 35,
			BimViewerMarkerPainter.TEXTURE_SIZE / 2
		);

		expect(canvas.width).toBe(BimViewerMarkerPainter.TEXTURE_SIZE);
		expect(canvas.height).toBe(BimViewerMarkerPainter.TEXTURE_SIZE);
		expect([edge[0], edge[1], edge[2], edge[3]]).toEqual([255, 255, 255, 255]);
	});
});

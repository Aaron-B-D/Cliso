import * as THREE from 'three';

import { BimViewerMarkerIcon } from 'src/app/shared/components/bimViewer/bimViewer.definitions';
import { BimViewerMarker } from 'src/app/shared/components/bimViewer/models/bimViewerMarker.models';
import { BimViewerPoint } from 'src/app/shared/components/bimViewer/models/bimViewerPoint.models';
import { BimViewerMarkerLayer } from 'src/app/shared/components/bimViewer/utils/bimViewerMarkerLayer.utils';

function createMarker(id: string): BimViewerMarker {
	return new BimViewerMarker(id, new BimViewerPoint(0, 0, 0), '#ff0000', BimViewerMarkerIcon.PIN, 1, 'Título');
}

describe('BimViewerMarkerLayer.ComputeGroups', () => {
	it('agrupa los puntos cercanos y deja solos los lejanos', () => {
		const points: (THREE.Vector2 | null)[] = [
			new THREE.Vector2(0, 0),
			new THREE.Vector2(10, 0),
			new THREE.Vector2(500, 500),
			new THREE.Vector2(20, 10)
		];

		expect(BimViewerMarkerLayer.ComputeGroups(points, 56)).toEqual([[0, 1, 3]]);
	});

	it('ignora los puntos nulos y no forma grupos de uno', () => {
		const points: (THREE.Vector2 | null)[] = [new THREE.Vector2(0, 0), null, new THREE.Vector2(5, 5)];

		expect(BimViewerMarkerLayer.ComputeGroups(points, 56)).toEqual([[0, 2]]);
		expect(BimViewerMarkerLayer.ComputeGroups([new THREE.Vector2(0, 0), null], 56)).toEqual([]);
	});

	it('incluye los puntos justo a la distancia máxima y excluye los que la superan', () => {
		expect(BimViewerMarkerLayer.ComputeGroups([new THREE.Vector2(0, 0), new THREE.Vector2(56, 0)], 56)).toEqual([[0, 1]]);
		expect(BimViewerMarkerLayer.ComputeGroups([new THREE.Vector2(0, 0), new THREE.Vector2(57, 0)], 56)).toEqual([]);
	});

	it('devuelve vacío sin puntos', () => {
		expect(BimViewerMarkerLayer.ComputeGroups([], 56)).toEqual([]);
	});
});

describe('BimViewerMarkerLayer.GetGroupSignature', () => {
	it('distingue grupos distintos y repite la misma firma para los mismos', () => {
		expect(
			BimViewerMarkerLayer.GetGroupSignature([
				[0, 1],
				[2, 3, 4]
			])
		).toBe('0,1|2,3,4');
		expect(BimViewerMarkerLayer.GetGroupSignature([])).toBe('');
	});
});

describe('BimViewerMarkerLayer.GetMarkerSignature', () => {
	it('cambia con el aspecto y la selección, no con la posición ni el tamaño', () => {
		const marker: BimViewerMarker = createMarker('a');
		const base: string = BimViewerMarkerLayer.GetMarkerSignature(marker, false);

		marker.Position = new BimViewerPoint(5, 5, 5);
		marker.Size = 2;
		marker.Opacity = 0.5;

		expect(BimViewerMarkerLayer.GetMarkerSignature(marker, false)).toBe(base);
		expect(BimViewerMarkerLayer.GetMarkerSignature(marker, true)).not.toBe(base);

		marker.Color = '#00ff00';

		expect(BimViewerMarkerLayer.GetMarkerSignature(marker, false)).not.toBe(base);
	});
});

describe('BimViewerMarkerLayer.IsInsideMarkerCircle', () => {
	it('acepta el punto dentro del radio y rechaza el de fuera', () => {
		expect(BimViewerMarkerLayer.IsInsideMarkerCircle(0.5, 0.5, 0.5, 0.5, 1, 0.2)).toBeTrue();
		expect(BimViewerMarkerLayer.IsInsideMarkerCircle(0.6, 0.5, 0.5, 0.5, 1, 0.2)).toBeTrue();
		expect(BimViewerMarkerLayer.IsInsideMarkerCircle(0.8, 0.5, 0.5, 0.5, 1, 0.2)).toBeFalse();
	});

	it('escala la distancia horizontal si la figura es más ancha que alta', () => {
		// Con aspecto 2, 0,15 de distancia horizontal cuenta como 0,3
		expect(BimViewerMarkerLayer.IsInsideMarkerCircle(0.65, 0.5, 0.5, 0.5, 2, 0.2)).toBeFalse();
		expect(BimViewerMarkerLayer.IsInsideMarkerCircle(0.65, 0.5, 0.5, 0.5, 1, 0.2)).toBeTrue();
	});
});

import {
	IVisualizationPieceLayer,
	VisualizationPieceType,
	VisualizationPieceTypeInfo
} from 'src/app/shared/definitions/visualization.definitions';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { VisualizationPieceTypes } from 'src/app/shared/utils/visualization/visualizationPieceTypes.utils';

describe('VisualizationPieceTypes', () => {
	it('tiene exactamente una entrada del catálogo por cada miembro del enum VisualizationPieceType', () => {
		const catalogTypes: string[] = VisualizationPieceTypes.GetAll().map((info: VisualizationPieceTypeInfo): string => info.Type);

		for (const type of Object.values(VisualizationPieceType)) {
			const count: number = catalogTypes.filter((catalogType: string): boolean => catalogType === type).length;

			expect(count).withContext(`El tipo ${type} debe declararse una vez en VisualizationPieceTypes.buildCatalog()`).toBe(1);
		}

		expect(catalogTypes.length)
			.withContext('El catálogo tiene tipos que no están en el enum')
			.toBe(Object.values(VisualizationPieceType).length);
	});

	it('cada entrada está completa: crea piezas de su tipo y trae mapper, nombre, descripción e icono', () => {
		for (const info of VisualizationPieceTypes.GetAll()) {
			expect(info.Name).withContext(info.Type).not.toBe('');
			expect(info.Description).withContext(info.Type).not.toBe('');
			expect(info.IconUrl).withContext(info.Type).not.toBe('');
			expect(info.Mapper).withContext(info.Type).toBeDefined();
		}
	});

	it('cada pieza que crea el catálogo es de su tipo y la mapea su propio mapper', () => {
		for (const info of VisualizationPieceTypes.GetAll()) {
			const piece: VisualizationPiece = info.Create(null, 'Prueba');

			expect(piece.Type).withContext(info.Type).toBe(info.Type);
			expect(info.Mapper.ToDto(piece).type).withContext(info.Type).toBe(info.Type);
		}
	});

	it('todos los tipos crean su capa sin conocer al espacio de trabajo', async () => {
		for (const info of VisualizationPieceTypes.GetAll()) {
			const layer: IVisualizationPieceLayer = await info.CreateLayer();

			expect(layer).withContext(info.Type).toBeDefined();
			layer.Dispose();
		}

		const polyline: VisualizationPieceTypeInfo = VisualizationPieceTypes.Get(VisualizationPieceType.POLYLINE);

		expect(polyline.IsPlacedByClick).toBeFalse();
		expect(VisualizationPieceTypes.Get(VisualizationPieceType.MARKER).IsPlacedByClick).toBeTrue();
	});

	it('Get lanza un error con un tipo que no está en el catálogo', () => {
		spyOn(console, 'warn');

		expect(() => VisualizationPieceTypes.Get('NO_EXISTE')).toThrowError();
	});
});

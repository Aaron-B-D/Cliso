import { STRING_UNDEFINED } from 'src/app/shared/definitions/constants.definitions';
import { IconName } from 'src/app/shared/definitions/icons.definitions';
import { VisualizationPieceType, VisualizationPieceTypeInfo } from 'src/app/shared/definitions/visualization.definitions';
import { BimViewerHit } from 'src/app/shared/components/bimViewer/models/bimViewerHit.models';
import { TryGetResult } from 'src/app/shared/models/common/tryGetResult.models';
import { BimModelVisualizationMarkerPiece } from 'src/app/shared/models/visualization/bimModelVisualizationMarkerPiece.models';
import { VisualizationPiece } from 'src/app/shared/models/visualization/visualizationPiece.models';
import { CheckUtils } from 'src/app/shared/utils/check.utils';
import { IconsUtils } from 'src/app/shared/utils/icons.utils';
import { LanguageManager } from 'src/app/shared/utils/language/languageManager.utils';
import { BimModelVisualizationMarkerPieceMapper } from 'src/app/shared/utils/mappers/bimModelVisualizationMarkerPieceMapper.utils';

/**
 * Catálogo de los tipos de pieza que puede llevar una visualización. Para añadir un tipo nuevo se declara aquí con su
 * nombre, su descripción y su icono; las listas y el selector de tipos lo muestran sin más cambios.
 */
export class VisualizationPieceTypes {
	//#region PRIVATE STATIC PROPERTIES

	/** Catálogo ya construido, para no volver a leer los textos en cada consulta. */
	private static _Catalog: VisualizationPieceTypeInfo[] = [];

	/** Idioma con el que se construyó el catálogo: si cambia, se vuelve a construir. */
	private static _CatalogLanguage: string = STRING_UNDEFINED;

	//#endregion PRIVATE STATIC PROPERTIES

	//#region PUBLIC STATIC METHODS

	/**
	 * Devuelve cómo se presentan al usuario todos los tipos de pieza.
	 * @returns Un registro por tipo, en el orden en que se ofrecen al añadir.
	 */
	public static GetAll(): VisualizationPieceTypeInfo[] {
		const language: string = LanguageManager.GetCode();

		if (VisualizationPieceTypes._CatalogLanguage !== language) {
			VisualizationPieceTypes._Catalog = VisualizationPieceTypes.buildCatalog();
			VisualizationPieceTypes._CatalogLanguage = language;
		} else {
			// El catálogo ya está construido en este idioma
		}

		return VisualizationPieceTypes._Catalog;
	}

	/**
	 * Devuelve cómo se presenta al usuario un tipo de pieza. Usar cuando el tipo tiene que estar en el catálogo; si puede no estar y
	 * hay otra salida, `TryGet`.
	 * @param type Tipo de pieza, o el texto que envía el API.
	 * @returns El registro del tipo. Lanza un error si no está en el catálogo.
	 */
	public static Get(type: string): VisualizationPieceTypeInfo {
		const found: TryGetResult<VisualizationPieceTypeInfo> = VisualizationPieceTypes.TryGet(type);

		if (!found.Success) {
			throw new Error(`VisualizationPieceTypes.Get() => tipo de pieza no soportado: ${type}`);
		} else {
			// Está en el catálogo
		}

		return found.Result as VisualizationPieceTypeInfo;
	}

	/**
	 * Busca cómo se presenta al usuario un tipo de pieza, sin lanzar error si no está en el catálogo (avisa por consola).
	 * @param type Tipo de pieza, o el texto que envía el API.
	 * @returns Un resultado con `Success` a `true` y el registro del tipo, o a `false` si no está en el catálogo.
	 */
	public static TryGet(type: string): TryGetResult<VisualizationPieceTypeInfo> {
		const found: VisualizationPieceTypeInfo | undefined = VisualizationPieceTypes.GetAll().find(
			(info: VisualizationPieceTypeInfo): boolean => info.Type === type
		);
		let result: TryGetResult<VisualizationPieceTypeInfo> = TryGetResult.Failed<VisualizationPieceTypeInfo>();

		if (CheckUtils.IsUndefined(found)) {
			console.warn(`VisualizationPieceTypes.TryGet() => tipo no declarado en el catálogo: ${type}`);
		} else {
			result = TryGetResult.Succeeded<VisualizationPieceTypeInfo>(found);
		}

		return result;
	}

	//#endregion PUBLIC STATIC METHODS

	//#region PRIVATE STATIC METHODS

	/** Construye el catálogo con los textos del idioma actual. */
	private static buildCatalog(): VisualizationPieceTypeInfo[] {
		return [
			{
				Create: (hit: BimViewerHit, title: string): VisualizationPiece => BimModelVisualizationMarkerPiece.CreateAt(hit, title),
				Description: LanguageManager.GetText('WEB_PIECE_MARKER_DESCRIPTION'),
				IconUrl: IconsUtils.GetUrl(IconName.LOCATION_ON),
				Mapper: BimModelVisualizationMarkerPieceMapper,
				Name: LanguageManager.GetText('WEB_PIECE_MARKER_NAME'),
				Type: VisualizationPieceType.MARKER
			}
		];
	}

	//#endregion PRIVATE STATIC METHODS
}

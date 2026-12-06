/** Aspecto de la escena del visor 3D: color de fondo y rejilla (color, tamaño de las cuadrículas y si se pinta). */
export class BimViewerSceneStyle {
	//#region PRIVATE CONSTANTS

	/** Color de fondo por defecto: negro. */
	private static readonly _DEFAULT_BACKGROUND_COLOR: string = '#000000';

	/** Color de la rejilla por defecto: un gris oscuro. */
	private static readonly _DEFAULT_GRID_COLOR: string = '#2F3336';

	/** Tamaño de las cuadrículas de la rejilla primaria por defecto. */
	private static readonly _DEFAULT_GRID_PRIMARY_SIZE: number = 1;

	/** Tamaño de las cuadrículas de la rejilla secundaria por defecto: cada una abarca diez de las primarias. */
	private static readonly _DEFAULT_GRID_SECONDARY_SIZE: number = 10;

	//#endregion PRIVATE CONSTANTS

	//#region PUBLIC PROPERTIES

	/** Color de fondo, en hexadecimal. */
	public BackgroundColor: string;

	/** Color de la rejilla, en hexadecimal. */
	public GridColor: string;

	/** Tamaño de las cuadrículas de la rejilla primaria. */
	public GridPrimarySize: number;

	/** Tamaño de las cuadrículas de la rejilla secundaria, que subdivide el espacio de la primaria. */
	public GridSecondarySize: number;

	/** `true` si se pinta la rejilla. */
	public GridVisible: boolean;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * Sin argumentos crea el aspecto por defecto.
	 * @param backgroundColor Color de fondo, en hexadecimal.
	 * @param gridColor Color de la rejilla, en hexadecimal.
	 * @param gridPrimarySize Tamaño de las cuadrículas de la rejilla primaria.
	 * @param gridSecondarySize Tamaño de las cuadrículas de la rejilla secundaria.
	 * @param gridVisible `true` si se pinta la rejilla.
	 */
	constructor(
		backgroundColor: string = BimViewerSceneStyle._DEFAULT_BACKGROUND_COLOR,
		gridColor: string = BimViewerSceneStyle._DEFAULT_GRID_COLOR,
		gridPrimarySize: number = BimViewerSceneStyle._DEFAULT_GRID_PRIMARY_SIZE,
		gridSecondarySize: number = BimViewerSceneStyle._DEFAULT_GRID_SECONDARY_SIZE,
		gridVisible: boolean = true
	) {
		this.BackgroundColor = backgroundColor;
		this.GridColor = gridColor;
		this.GridPrimarySize = gridPrimarySize;
		this.GridSecondarySize = gridSecondarySize;
		this.GridVisible = gridVisible;
	}

	//#endregion CONSTRUCTOR
}

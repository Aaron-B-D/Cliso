/** Elemento del modelo IFC cargado en el visor (un muro, una puerta...). */
export class BimViewerElement {
	//#region PUBLIC PROPERTIES

	/** Categoría del elemento en el modelo (por ejemplo, `IFCWALL`). Vacía si no la tiene. */
	public Category: string;

	/** Identificador global (GlobalId del IFC) del elemento. Vacío si no lo tiene. */
	public Guid: string;

	/** Identificador local del elemento dentro del modelo. */
	public LocalId: number;

	/** Nombre del elemento. Vacío si no lo tiene. */
	public Name: string;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * @param localId Identificador local del elemento dentro del modelo.
	 * @param guid Identificador global del elemento. Vacío si no lo tiene.
	 * @param name Nombre del elemento.
	 * @param category Categoría del elemento en el modelo.
	 */
	constructor(localId: number, guid: string, name: string, category: string) {
		this.Category = category;
		this.Guid = guid;
		this.LocalId = localId;
		this.Name = name;
	}

	//#endregion CONSTRUCTOR
}

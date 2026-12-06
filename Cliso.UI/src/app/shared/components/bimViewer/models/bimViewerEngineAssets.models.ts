import {
	BIM_VIEWER_DEFAULT_ASSETS_FOLDER,
	BIM_VIEWER_WORKER_FILE
} from 'src/app/shared/components/bimViewer/bimViewer.definitions';

/**
 * Dónde se sirven los recursos que el motor 3D carga aparte: `web-ifc.wasm` y el worker de Fragments. Se sirven desde la
 * propia aplicación para no depender del CDN externo que ofrecen las librerías.
 */
export class BimViewerEngineAssets {
	//#region PUBLIC PROPERTIES

	/** Dirección absoluta de la carpeta donde está `web-ifc.wasm`. */
	public WasmPath: string;

	/** Dirección absoluta del fichero del worker de Fragments. */
	public WorkerUrl: string;

	//#endregion PUBLIC PROPERTIES

	//#region CONSTRUCTOR

	/**
	 * Sin argumentos, los dos recursos están en la carpeta `thatopen/` junto a la página.
	 * @param wasmPath Dirección absoluta de la carpeta donde está `web-ifc.wasm`.
	 * @param workerUrl Dirección absoluta del fichero del worker de Fragments.
	 */
	constructor(
		wasmPath: string = new URL(BIM_VIEWER_DEFAULT_ASSETS_FOLDER, document.baseURI).href,
		workerUrl: string = new URL(BIM_VIEWER_WORKER_FILE, new URL(BIM_VIEWER_DEFAULT_ASSETS_FOLDER, document.baseURI)).href
	) {
		this.WasmPath = wasmPath;
		this.WorkerUrl = workerUrl;
	}

	//#endregion CONSTRUCTOR
}

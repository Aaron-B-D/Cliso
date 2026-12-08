//#region CONSTANTS

/** Alto máximo de un editor abierto en un diálogo: ocupa toda la pantalla en móvil. */
const EDITOR_MAX_HEIGHT: string = '100dvh';

/** Ancho máximo de un editor abierto en un diálogo: ocupa toda la pantalla en móvil. */
const EDITOR_MAX_WIDTH: string = '100vw';

//#endregion CONSTANTS

//#region ENUMS

/** Tipo de diálogo de confirmación: decide los botones que tiene y cómo se pintan. Solo puede ser uno. */
enum ConfirmDialogType {
	/** Pregunta cuya aceptación es destructiva (por ejemplo, un borrado): cancelar o aceptar, con el aceptar de peligro. */
	DANGER = 'DANGER',
	/** Mensaje que solo informa: no hay nada que decidir y solo tiene el botón de aceptar. */
	INFORMATION = 'INFORMATION',
	/** Pregunta normal: cancelar o aceptar. */
	QUESTION = 'QUESTION'
}

/** Qué pide un editor al cerrarse, además de cerrarse. */
enum EditorCloseAction {
	/** Ver en Inicio lo que había seleccionado en el editor. */
	SHOW_IN_HOME = 'SHOW_IN_HOME'
}

//#endregion ENUMS

//#region TYPES

/** Datos que recibe el diálogo de confirmación. */
type ConfirmDialogData = {
	/** Mensaje o pregunta que se muestra al usuario. */
	Message: string;
	/** Tipo de diálogo. */
	Type: ConfirmDialogType;
};

/** Argumentos con los que se abre el editor de modelos. */
type BimModelEditorArgs = {
	/** Modelo que se abre al cargar la lista. Con `ID_NUMERIC_UNDEFINED`, ninguno. */
	Id: number;
};

/** Lo que devuelve el editor de modelos al cerrarse pidiendo algo más que cerrarse. */
type BimModelEditorResult = {
	/** Lo que se pide. */
	Action: EditorCloseAction;
	/** Modelo que estaba seleccionado en el editor. */
	Id: number;
};

/** Argumentos con los que se abre el editor de visualizaciones. */
type VisualizationEditorArgs = {
	/** Visualización que se abre al cargar la lista. Con `ID_NUMERIC_UNDEFINED`, ninguna. */
	Id: number;
};

/** Lo que devuelve el editor de visualizaciones al cerrarse pidiendo algo más que cerrarse. */
type VisualizationEditorResult = {
	/** Lo que se pide. */
	Action: EditorCloseAction;
	/** Visualización que estaba seleccionada en el editor. */
	Id: number;
};

//#endregion TYPES

export {
	type BimModelEditorArgs,
	type BimModelEditorResult,
	type ConfirmDialogData,
	ConfirmDialogType,
	EDITOR_MAX_HEIGHT,
	EDITOR_MAX_WIDTH,
	EditorCloseAction,
	type VisualizationEditorArgs,
	type VisualizationEditorResult
};

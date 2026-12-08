# Editor de visualizaciones (`visualizationEditor`)

Normas de esta carpeta, además de las de `.ai/directrices-front.md` (vocabulario, piezas polimórficas, `ngModel`...).

## Pieza y elemento

- **Pieza** (`Piece`): lo que el usuario añade sobre el modelo y forma parte de la visualización. Hoy hay marcadores y multilíneas.
- **Elemento** (`Element`, `BimViewerElement`): una parte del modelo IFC. Una pieza anclada guarda el `AnchorId` de un elemento.
- No se mezclan ni en el código ni en los textos al usuario.

## Cómo está organizado

- `visualizationEditor.component`: la lista de visualizaciones (sus fichas las crea `VisualizationListUtils`, igual que en Home: icono
  de compartir si es pública y de candado si es privada), la pestaña General, el guardado y la carga de las piezas. No
  trabaja con las piezas una a una: en la pestaña Piezas, al recibir el `Access` del espacio de trabajo (`compiled`), le pide
  `SetModel` y `SetPieces(Draft.Pieces)`, lo repite cuando cambian el modelo o la visualización abierta, y se entera de que las
  piezas han cambiado con `changed`.
- `bimModelWorkspace`, `pieceList`, `piecePicker`, `pieceDetail` y `markerPanel` viven en `shared/components`, porque el espacio de
  trabajo lo usan Home (en solo lectura), el editor de modelos y este editor, y las demás son sus piezas. Lo que sigue describe
  cómo se usan en el editor.
- `bimModelWorkspace`: el espacio de trabajo (el visor, el panel de descarga, la barra de herramientas, el tooltip de marcadores y
  un panel plegable integrado en él, plegado por defecto). Es el único componente que gestiona la vista 3D del modelo, tanto aquí
  como en Home y en el editor de modelos, para que no haya dos visores distintos. Coloca, mueve, ancla, cambia y quita piezas
  sobre la lista que tiene (con `VisualizationPiecesSession`, una clase sin Angular) y emite `changed`. Se opera con su `Access`
  (`IBimModelWorkspaceAccess`: `SetModel`, `SetContent`, `ClearModel`, `SetPieces`), que entrega en `compiled` cuando su visor está
  listo; quien lo usa lo guarda y lo pone a `null` si el espacio de trabajo se destruye. `SetModel` con el modelo que ya está puesto
  no hace nada (ni descarga ni mueve la cámara). Con `ShowVisualizations` (Home) el panel lleva una primera pestaña con la lista de
  visualizaciones, que recibe por `@Input` y de la que avisa con `visualizationSelected`; el editor no la usa. `ShowPanel` y
  `ShowToolbar` quitan el panel y la barra. El editor de modelos quita las dos; este editor quita solo la barra, porque la
  visualización no guarda el aspecto del visor (colores, rejilla, vistas) y no tiene sentido ofrecer cambiarlo: sin barra pero
  con panel, el workspace pone un botón suelto sobre el visor para desplegar o plegar el panel. La configuración (aspecto y vistas) se pasa al abrir
  el modelo: el editor parte de una nueva por modelo, que no se guarda.
- `bimModelVisualizationsPanel`: el panel integrado en el visor, con las pestañas Visualizaciones (`bimModelVisualizationsList`,
  solo si se pide) y Piezas (`pieceList`, `piecePicker` y `pieceDetail`). Con `CanEdit` las piezas se editan; sin él, solo se ven.
  No sabe de dónde salen los datos: recibe todo por `@Input` y avisa de lo que el usuario pide; quien conecta ambas cosas es
  `bimModelWorkspace`. Las pestañas se identifican por un enumerado.
- Las piezas del visor se reparten así: `bimViewer` (visor agnóstico), `bimModelDownloadPanel` (muestra el estado de una descarga y
  emite cancelar y reintentar), `bimModelViewerToolbar` (botones y menú de estilos, que emite lo que se elige),
  `bimMarkerTooltip` (información emergente de un marcador, que se opera con `Show` y `Hide`) y `bimModelWorkspace` (las junta y
  traduce nuestro modelo de datos a lo que cada una entiende).
- El visor 3D tiene dos capas: `bimViewer` (capa 0, agnóstica de la aplicación; ver su `CLAUDE.md`) y `bimModelWorkspace` (capa 1:
  descarga del modelo, barra, estilos, avisos y una capa por tipo de pieza, que traduce las piezas a la capa 0), que usan las
  pantallas. Los marcadores y líneas de la capa 0 llevan un id `string`: es el `LocalId` de la pieza que representan.
- El editor comprueba que el modelo tenga `FileName` antes de pasarlo a la previsualización.
- `pieceList`: la lista de piezas de la visualización abierta y el botón de añadir, que abre un panel flotante anclado a él.
- `piecePicker`: el panel flotante con una ficha por tipo de pieza (sale del catálogo `VisualizationPieceTypes`).
- `pieceDetail`: el detalle de la pieza seleccionada. **No conoce los datos de ningún tipo**: pone la cabecera común (tipo,
  «ir a la pieza», quitar) y, con un `@switch` sobre el tipo, el subpanel de ese tipo.
- `markerPanel` y `polylinePanel`: los subpaneles de los tipos marcador y multilínea. Cada uno es el único que conoce la clase de su tipo
  (`BimModelVisualizationMarkerPiece`, `BimModelVisualizationPolylinePiece`).

## Añadir un tipo de pieza nuevo

1. **Back:** su clase de dominio (hereda de `VisualizationPiece`), su DTO, su mapper y su lectura/escritura del JSON de `content`
   (ver `directrices-back.md`). No hay cambios de esquema.
2. **Front, modelo:** una clase que herede de `VisualizationPiece` (`shared/models/visualization/`) e implemente
   `GetFocusPoint`, `GetLabel`, `GetTooltip` (lo que dice la información emergente al pasar el puntero, o `null` si no tiene) y
   `Move`, y `createCopy` (la copia de sus datos; `Clone` es de la base y ya le pone
   el `LocalId`). **La clase no conoce su DTO:** no tiene `ToDto` ni importa nada de `dtos.definitions.ts`. Su DTO (compatible con
   `VisualizationPieceDto`, la base con `id` y `type`) va en `dtos.definitions.ts` y la conversión en un mapper
   (`shared/utils/mappers/`) con `ToDto(pieza)` y `ToModel(dto)`. El mapper de piezas (`VisualizationPieceMapper`) no se toca:
   pregunta al catálogo.
3. **Catálogo:** el valor en `VisualizationPieceType` (`shared/definitions/visualization.definitions.ts`) y su registro en
   `VisualizationPieceTypes.buildCatalog()` con nombre, descripción, icono, cómo se crea (`Create`; recibe el clic o `null`), si se
   coloca con un clic en el modelo (`IsPlacedByClick`: si es `false`, se añade ya, sin clic, y se completa en su panel), su capa del visor
   (`CreateLayer`, con `import()` diferido para que `three` no entre en el paquete inicial), el mapper que la convierte con el API
   (`Mapper`: el mapper estático del tipo, que cumple `IVisualizationPieceMapper` y es el único que conoce el DTO del tipo) y sus
   reglas al guardar (`Validate`, o `null` si no tiene; `VisualizationValidator` las recoge de todas las piezas).
   Los textos, en las tres hojas de idioma
   (`WEB_PIECE_<TIPO>_NAME` y `_DESCRIPTION`).
   **La capa** (`<Tipo>PieceLayer`, `shared/utils/visualization/`) implementa `IVisualizationPieceLayer`: se une al visor con
   `Attach` (que le da el `Access` del visor y dónde avisar de lo que ocurre: `OnPieceClicked`, `OnPieceHovered`, `OnPieceMoved`),
   recibe solo las piezas de su tipo en `SetPieces`, sabe si se puede editar (`SetEditable`) y se quita con `Dispose`. El espacio de
   trabajo crea una por tipo del catálogo; el visor no sabe qué tipos hay.
4. **Detalle:** un subpanel nuevo (`<tipo>Panel`), su import en el `imports` de `pieceDetail.component.ts`, una constante
   pública `<TIPO>_TYPE` en ese componente y su `@case` en `pieceDetail.component.html`. Ese es el único sitio donde
   se distingue el tipo de la pieza. El subpanel recibe `[Piece]` y `[PieceEditorAccess]`
   (`IVisualizationPieceEditorAccess`: anclar la pieza seleccionada, pedir los elementos del modelo y entregar los clics sobre el modelo con
   `SetPointPicking`) y usa solo lo que necesita;
   si hace falta otra capacidad del visor, se añade a esa interfaz y la implementa `bimModelWorkspace`, sin tocar los
   componentes intermedios.
5. Nada más: la lista, el selector y el espacio de trabajo no cambian. Cada tipo sigue en los ficheros de las carpetas compartidas; no
   hay una carpeta por tipo.
6. **Si el tipo pinta algo que el visor aún no sabe pintar**, se añade una capa genérica al visor (`IBimViewerLayer`, con
   `Access.AddLayer`; como `BimViewerMarkerLayer` o `BimViewerLineLayer`) sin conceptos de la aplicación, y la capa del tipo la usa.

## Reglas propias

- Quien trabaja con piezas no usa `instanceof` ni propiedades de un solo tipo: se añade un método al contrato de la base.
- La lista, el visor y la selección identifican una pieza por su `LocalId` (identificador propio de la sesión de edición, que
  conservan las copias de la pieza), nunca por su posición en `Draft.Pieces`; el `Id` del API no sirve porque una pieza nueva aún
  no lo tiene. Tras cualquier cambio, `refreshPieces()` (en `bimModelWorkspace`) vuelve a calcular lo que se muestra.
- Las pestañas se identifican por un enumerado y se pintan con `mat-tab-nav-bar` (`<button mat-tab-link>` + `@switch` sobre la
  pestaña abierta), no con `mat-tab-group`: Material solo sabe de posiciones.
- Los elementos del modelo (para el desplegable de anclaje) se piden al visor solo cuando hacen falta, una vez por modelo, a través
  del `PieceEditorAccess` que `bimModelWorkspace` pasa hacia abajo; si el modelo cambia mientras llegan, se descartan.
- El panel de piezas arranca plegado y se abre con el botón de la barra del visor; se queda como lo dejó el usuario al abrir otra
  visualización, y al plegarlo se cierra el selector de tipos.
- Las piezas no se pueden cambiar (`CanEditPieces`) mientras no estén cargadas: si la carga falla, `Draft.Pieces` es `null`.
- Los números de las llamadas al API (profundidad de la consulta, borrado lógico) salen de las constantes de
  `visualization.definitions.ts`, no se escriben a mano.

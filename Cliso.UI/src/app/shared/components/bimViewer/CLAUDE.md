# Visor 3D de modelos IFC (`bimViewer`, capa 0)

Normas de esta carpeta, además de las de `.ai/directrices-front.md`. La carpeta es **autocontenida y agnóstica de la aplicación**:
se podría copiar a otra aplicación Angular que tenga `check.utils.ts` y `constants.definitions.ts`.

## Qué es y qué no es

- Recibe por `@Input` el aspecto de la escena (`SceneStyle`), marcadores genéricos (`Markers`), resaltados ya calculados
  (`Highlights`) y la vista por defecto de la cámara; el IFC y la vista inicial se ponen con `Access.SetContent`; emite eventos en su propio lenguaje (`BimViewerHit`, `BimViewerView`...).
- **No sabe nada de Cliso:** sin i18n (`LanguageManager`), sin Angular Material, sin tokens CSS de la aplicación, sin conceptos de
  dominio (piezas, visualizaciones), sin descarga, sin barra de herramientas ni tooltip. Todo eso es de la capa 1
  (`shared/components/bimModelWorkspace`), que traduce la aplicación a este lenguaje. Lo único que pinta sobre el modelo son los avisos
  de su propio estado (sin modelo, cargando, error), con los textos que le llegan por `@Input` (`EmptyText`, `ProcessingText`,
  `ErrorText`) y los colores de `--bim-viewer-overlay-background` y `--bim-viewer-overlay-color`.
- El visor no decide nada por su cuenta: `markerClicked` solo avisa (quien lo usa decide qué se selecciona) y el anclaje de un
  marcador solo se resalta a partir de `SelectedMarkerId` o de `Highlights`.
- SCSS: solo `:host`, el lienzo al 100 % y la capa de avisos de estado (`.bv_overlay`).

## Cómo se usa

```html
<app-bim-viewer
	[SceneStyle]="sceneStyle"
	[Markers]="markers"
	(compiled)="OnCompiled($event)"
	(loadStateChanged)="OnLoadStateChanged($event)"
/>
```

- `compiled` entrega un `IBimViewerAccess` (`FocusPoint`, `GetCurrentView`, `ResetView`, `SetContent`, `GetElements`, `GetElementCenter`).
  `SetContent(content, initialView)` termina cuando el modelo está cargado (o sin más si otra carga posterior lo supera) y lanza el
  fallo si no se pudo cargar; hasta que no llega `compiled` no hay `Access`, así que quien lo usa guarda el contenido que le llegue antes.
  `GetElements` y `GetElementCenter` esperan a que acabe la carga en curso. Quien guarda el `Access` lo pone a `null` al destruirse el visor; si se usa tarde, el motor ya liberado no hace nada.
- `loadStateChanged` (`BimViewerLoadState`: `EMPTY`, `PROCESSING`, `READY`, `ERROR`) permite pintar avisos fuera del visor.
- El id de un marcador es un `string` opaco que elige quien lo crea.
- Los recursos del motor (`web-ifc.wasm` y el worker de Fragments) se sirven desde `thatopen/`; `EngineAssets` lo cambia. Solo se
  lee al arrancar.

## Excepciones acordadas a las directrices del front

- **Definiciones dentro de la carpeta (F8):** en vez de `shared/definitions` y `shared/models`, esta carpeta lleva las suyas
  (`bimViewer.definitions.ts`, `models/`, `utils/`), para poder copiarla entera.
- **Genéricos de las librerías (F9):** solo aquí se permite escribir los genéricos que exigen los tipos de three y ThatOpen
  (por ejemplo `OBC.SimpleWorld<...>`). No se definen genéricos propios.

## Reglas propias

- **Importaciones:** solo de esta carpeta, de `shared/utils/check.utils` y de `shared/definitions/constants.definitions`, y nada de
  `@angular/material`. Lo comprueba la regla `no-restricted-imports` de `eslint.config.js`.
- El motor (`BimViewerEngine`) lleva el modelo, la cámara y el resaltado; la capa de marcadores (`BimViewerMarkerLayer`), los
  sprites y su agrupación; el pintor (`BimViewerMarkerPainter`), la imagen de cada marcador. El componente solo los une y
  traduce sus avisos a `@Output`.
- Una carga nueva descarta la anterior: cada carga recuerda su contenido y, si el último pedido ya es otro al terminar, no toca el estado.
- Los marcadores solo se vuelven a dibujar si cambia su firma (cómo se ven); si cambia solo la posición o el tamaño, se recolocan.
- El motor se libera una sola vez (`Dispose` protege contra la doble liberación de `Components`).

# Directrices del proyecto Cliso

Normas ya acordadas con el autor. Aplícalas sin que haya que repetirlas. Si una norma choca con lo que se pide,
pregunta antes de saltártela.

Este fichero tiene lo **común** a todo el repositorio. Cada proyecto tiene además el suyo, y solo se aplica a lo suyo:

| Fichero | Se aplica a | Se carga desde |
|---|---|---|
| `.ai/directrices-back.md` | `Cliso.API` (Python, FastAPI) y `Documentation/Database` (diagrama de la base de datos) | `Cliso.API/CLAUDE.md` |
| `.ai/directrices-front.md` | `Cliso.UI` (Angular) y `Documentation/UI` (guía de estilo y diagramas) | `Cliso.UI/CLAUDE.md` |

Además, `.ai/directrices-academicas.md` resume los requisitos académicos del proyecto (entrega, criterios de
evaluación, estructura de la memoria, defensa). Aplica a todo el repositorio: consúltalo al decidir alcance,
funcionalidades y documentación.

Antes de tocar algo de un proyecto, lee su fichero si no está ya cargado (por ejemplo, al editar `Documentation/UI` o
`Documentation/Database` desde la raíz). Las normas de un proyecto **no se aplican al otro**: el back usa tabuladores, punto y coma y regiones;
el front se rige por su `.editorconfig`.

## Cómo trabajar

- **Idioma:** español, tanto en la conversación como en comentarios, docstrings, README y mensajes de excepciones
  y de log. Los nombres de código van en inglés.
- **Haz solo lo pedido.** No añadas funcionalidades, ajustes ni ficheros extra por iniciativa propia. Si crees que
  hace falta algo más, propónlo y pregunta.
- **Edita con las herramientas del editor (`Edit` / `Write`), nunca con scripts de shell (`sed`, `python -`,
  heredocs, PowerShell: `Set-Content`, `Out-File`, `-replace`...).** Todo cambio de código o de documentación se
  hace en el editor para que el autor vea lo que cambia. El shell solo para ejecutar, comprobar y limpiar (y, como
  mucho, mover o borrar ficheros).
- **README:** no se actualiza nunca durante las sesiones de código. Se actualiza solo cuando el autor lo pide, con el
  botón "Pedir a Claude que actualice el README" del panel de Cliso (`/cliso-tracker`), que envía los cambios
  anotados desde la última actualización. Tampoco toques la sección "Estado del proyecto y hoja de ruta" hasta
  que se pida expresamente.
- **Explicaciones:** el autor viene de C#. Explica los conceptos de Python o TypeScript comparándolos con su
  equivalente en C# (`with` ≈ `using`, `ClassVar` ≈ `static`, `__init__.py` ≈ namespace...), sin jerga innecesaria
  y con ejemplos.
- **Prefiere lo explícito a lo abstracto:** sin magia que oculte lo que ocurre.
- **Entorno ligero:** pocas dependencias, y sus ficheros de dependencias al día. No se sube nada a git.
- **Tras probar, limpia:** borra los ficheros temporales y de caché que hayas generado (cada proyecto detalla cuáles).
- No dejes servidores de prueba en marcha.

## Piezas y clases compartidas (norma común a back y front)

Las piezas de una visualización serán cada vez más distintas (marcadores, multilíneas, paneles, planos de corte...), así
que lo común se mantiene al mínimo y se comparte con orden:

- **Base mínima.** La base de las piezas (`VisualizationPiece`) lleva solo lo que tendrá **cualquier** pieza, también las
  que aún no existen: hoy `id`, `type`, `title` y `layer_order` (la posición de la pieza entre las de su visualización, como las capas de un editor: la asigna el servidor al guardar, según el orden de la lista). No se sube una propiedad porque dos tipos se parezcan.
- **Lo compartido se compone.** Un grupo de propiedades que varios tipos comparten (la apariencia, una coordenada) es una
  clase propia que cada tipo incluye como propiedad si la necesita (`appearance`, `position`). La herencia es para
  relaciones «es un» (`BIMModelNamedPoint` es un `BIMModelPoint`), siempre simple y sin *mixins*.
- **Misma jerarquía en back y front**, DTO incluido, y los límites de los valores (rangos, formatos) se definen una sola
  vez, en la clase compartida.
- **Sin parecidos engañosos.** Dos propiedades con el mismo aspecto pero distinto significado (`size` / `width`) no se
  unifican.
- **Un tipo de pieza nuevo** toca solo lo suyo. Back: clase de dominio, DTO, mapper REST, mapper de contenido, su línea en
  los despachadores, builders y tests de sincronía. Front: modelo, mapper y entrada en el catálogo de tipos, y textos.
  Ninguna otra clase cambia.

## Tests (norma común a back y front)

El objetivo es que el proyecto sea sólido: si alguien modifica algo y se rompe algo, **un test debe fallar**. Cada
proyecto detalla en su fichero las herramientas, las rutas y lo que cubre; estas reglas valen para los dos.

1. **Código nuevo:** se escribe con sus tests en el mismo cambio, en la medida de lo posible. Lo que no se pueda
   probar (por ejemplo, componentes o routers) se dice, no se calla.
2. **Código modificado:** no debe romper nada. Se mantienen al día los tests existentes (si cambia el comportamiento,
   se cambia el test a propósito, nunca para "que pase") y todos siguen en verde.
3. **Un test que falla es una alarma, no un estorbo.** Nunca se borra, se silencia (`skip`, `xit`, `@unittest.skip`) ni
   se afloja para que pase sin decírselo al autor. Si un test descubre un fallo en el código, se informa; no se corrige
   en el mismo cambio salvo que se pida.
4. **Autonomía:** cada test se basta a sí mismo, para que dé OK aunque no haya nada más disponible. No depende de un
   servidor (API, MySQL), de la red, de datos del autor (`data/`, `settings.json`), del reloj real, del orden de
   ejecución ni de otro test. Lo que necesita (dobles en memoria, base temporal, carpetas temporales) lo crea y lo borra
   él. Probar contra algo externo real, si hace falta, es un complemento manual: **un test no se da por bueno porque lo
   haya pasado contra un recurso externo**, y esa comprobación manual se anota como "no verificado en automático".
5. **Cuándo se ejecutan:** durante el trabajo, solo los tests de lo que se toca. La **batería completa** (más tipos y
   lint) la pasa la revisión de la tarea (`/cliso-revisar-tarea`), no cada cambio. Ninguna tarea se da por cerrada sin
   esa revisión en OK.
6. **Informar con claridad:** al terminar se dice qué se ha ejecutado y con qué resultado, y qué **no** se ha podido
   probar (y por qué). Nunca se da por verificado lo que no se ha ejecutado.

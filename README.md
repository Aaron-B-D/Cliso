# Cliso

**Cliso** es una aplicación web para la gestión integral de modelos 3D BIM, alimentada mediante una API REST.

Permite cargar, almacenar, eliminar y visualizar modelos BIM, y añadir sobre ellos capas de información
independientes del archivo original (cambios de color, marcadores, etiquetas, paneles informativos, valores,
posiciones de cámara...) mediante un editor web, **sin alterar el modelo original**.

> Proyecto de fin de ciclo (DAW). Se desarrolla con fines profesionales, por lo que la versión entregada es una
> versión funcional y básica que demuestra la viabilidad de la arquitectura, no el alcance completo previsto
> para producción.

| Dato | Valor |
|---|---|
| Autor | Aarón Barreira Diz |
| Ciclo | Desarrollo de Aplicaciones Web (grado superior, régimen a distancia) |
| Módulo | MP0374 · Proyecto de Desarrollo de Aplicaciones Web |
| Centro | I.E.S. Fernando Wirtz Suárez (A Coruña) |
| Curso | 2026-2027 |
| Tutores | Eva Naveira Domínguez y Fernando Prado Espiñeira |

## Índice

1. [Descripción](#descripción)
2. [Alcance de la versión entregada](#alcance-de-la-versión-entregada)
3. [Arquitectura y tecnología](#arquitectura-y-tecnología)
4. [Estructura del repositorio](#estructura-del-repositorio)
5. [Diseño de la interfaz (front)](#diseño-de-la-interfaz-front)
6. [Clases: objetos de dominio y DTO](#clases-objetos-de-dominio-y-dto)
7. [Arquitectura hexagonal del back](#arquitectura-hexagonal-del-back)
8. [Puesta en marcha](#puesta-en-marcha)
9. [Configuración y modo demo](#configuración-y-modo-demo)
10. [Estado del proyecto y hoja de ruta](#estado-del-proyecto-y-hoja-de-ruta)
11. [Convenciones](#convenciones)
12. [Planificación y medios](#planificación-y-medios)
13. [Control de versiones del documento](#control-de-versiones-del-documento)

## Descripción

Los modelos BIM representan digitalmente una infraestructura o instalación mediante modelos tridimensionales con
información sobre sus elementos. Un mismo modelo puede necesitar distintas formas de representación o consulta
según el usuario. Cliso resuelve esto permitiendo que varios usuarios trabajen sobre el mismo modelo y creen sobre
él visualizaciones independientes entre sí.

El sistema gira en torno a tres elementos relacionados:

- **Usuarios**: acceso a la aplicación mediante credenciales.
- **Modelos BIM**: base tridimensional común.
- **Visualizaciones**: configuraciones independientes de cada usuario sobre un modelo.

El modelo BIM es la base común; las visualizaciones son aportaciones independientes de cada usuario sobre esa base.

### Funcionalidades previstas

- Gestión de usuarios y control de acceso mediante credenciales.
- Incorporación y gestión de modelos BIM.
- Creación de una o varias visualizaciones sobre un mismo modelo, cada una con su propia configuración.
- Configuración de visualizaciones: posiciones de cámara, colores, marcadores, etiquetas, paneles y otra
  información gráfica.
- Visor de modelos y visualizaciones.
- Restauración de la última sesión activa no caducada tras recargar la pestaña del navegador.
- Interfaz web responsiva.

## Alcance de la versión entregada

Como mínimo, la versión entregada incluye:

- Sistema de usuarios y acceso mediante credenciales.
- Incorporación y gestión de modelos BIM.
- Creación de visualizaciones sobre los modelos.
- Almacenamiento de datos de sesión en cookie.
- Persistencia de la información en base de datos.
- Gestión de los ficheros asociados a los modelos BIM.
- Interfaz web para gestionar e interactuar con modelos y visualizaciones.
- API para la gestión de usuarios, modelos, visualizaciones y datos asociados.

## Arquitectura y tecnología

| Parte | Tecnología |
|---|---|
| Front (`Cliso.UI`) | Angular 20 (TypeScript) con Angular Material |
| Visor 3D (front) | ThatOpen Components, sobre three.js y web-ifc: carga y muestra modelos IFC |
| Fechas (front) | Temporal, con `temporal-polyfill` (hasta que los navegadores y TypeScript lo traigan de serie) |
| Back (`Cliso.API`) | FastAPI (Python) |
| Base de datos | SQLite (por defecto, un fichero local) o MySQL, a elegir con `database_provider` |
| Ficheros de modelos | Gestionados por la propia aplicación |
| Sesión | Inicio de sesión con nick y contraseña; la sesión vive en la memoria de la API y su token viaja en una cookie `HttpOnly` |
| Entorno local | Docker Compose (`Cliso.Docker`): nginx sirve la UI y reenvía `/api` a la API; MySQL opcional |
| Entrega | Imágenes Docker descargables de ghcr.io sin clonar el código (`Cliso.Release`, publicadas por un workflow de GitHub Actions) o empaquetadas para instalar sin internet (`Cliso.Installer`), por roles en uno o varios equipos |
| Estado del servidor | `GET /health` público de la API (comprobaciones ligeras, con caché) y un punto de color en la barra lateral del front |
| Herramientas | Windows 10, Visual Studio Code, GitHub, Trello |

## Estructura del repositorio

```
Proyecto/
├── .ai/           # Directrices de trabajo con el asistente (comunes, back, front y académicas)
├── .claude/       # Skills del asistente (cliso-mensaje-commit y cliso-revisar-tarea) y plugin cliso-tracker (panel de progreso, cambios pendientes del README y control de Docker)
├── .claude-plugin/  # marketplace.json: registra el plugin cliso-tracker
├── .github/
│   └── workflows/docker.yml  # Al subir un tag vX.Y.Z, construye las imágenes de la API y la UI y las publica en ghcr.io
├── Cliso.API/     # API REST (FastAPI)
│   ├── app/       # Código de la aplicación (ver "Arquitectura hexagonal del back")
│   ├── tests/     # Tests (`unittest`), con la misma estructura que `app/`, y sus dobles (fakes), constructores y ayudas
│   └── settings.json  # Parámetros de arranque (ver "Configuración y modo demo")
├── Cliso.UI/      # Front web (Angular)
│   └── src/
│       ├── app/          # core/ (arranque, guard e interceptor de sesión), modules/ (una carpeta por pantalla), shared/ (lo común) y validators/ (validación de formularios)
│       ├── resources/    # img/icons (iconos SVG) y languages (textos multidioma)
│       ├── styles.scss   # Estilos globales (importa src/styles/)
│       └── styles/       # Tokens de diseño, breakpoints, rejilla, tema de Material, base, utilidades de texto y estilos de las directivas
├── Cliso.Docker/  # Entorno local con Docker Compose (ver "Con Docker")
│   ├── api/       # Dockerfile de la API y sus settings (SQLite y MySQL)
│   ├── ui/        # Dockerfile de la UI (Node compila, nginx sirve); la plantilla de nginx está en Cliso.Release
│   ├── docker-compose.yml  # Servicios api, ui y db (MySQL, con perfil opcional)
│   ├── .env.example        # Puertos y contraseña de MySQL (se copia a .env, que no se sube a git)
│   ├── cliso-docker.bat    # Arranca y detiene servicios sueltos (lo usa el panel de Cliso)
│   └── README.md           # Detalle de uso
├── Cliso.Release/  # Ejecutar Cliso sin clonar el código: descarga las imágenes de ghcr.io (ver "Sin clonar el código")
│   ├── docker-compose.yml  # Roles ui, api y db con las imágenes ghcr.io/aaron-b-d/cliso-api y cliso-ui
│   ├── cliso.env.example   # Configuración de ejemplo (se copia a cliso.env)
│   ├── nginx.conf.template # Plantilla de nginx, con la API a la que reenvía como variable (única copia: la usan también Cliso.Docker y Cliso.Installer)
│   └── README.md           # Guía de uso
├── Cliso.Installer/  # Entrega por imágenes Docker (ver "Instalación con imágenes (Release)")
│   ├── build-release.bat   # Construye las imágenes y genera la carpeta Release\ (no se sube a git)
│   ├── run-release.bat     # Controla los servicios del Release en local (lo usa el panel de Cliso)
│   └── templates/          # Lo que se copia al Release: docker-compose.yml, cliso.env.example, install.bat e install.sh
├── Documentation/ # Documentación del proyecto
│   ├── Academic/  # Memoria (V0, V1, V2 y PDF), requisitos, diagrama de Gantt (Planificación) y presentación de la defensa (Defensa)
│   ├── Database/  # Diseño de la base de datos: diagrama UML .drawio
│   ├── Deploy/    # Guía de instalación rápida de las imágenes Docker
│   └── UI/        # Diseño de la interfaz: guía de estilo y diagramas .drawio
└── README.md
```

Los dos proyectos tienen tests. El back, en `Cliso.API/tests/` con `unittest` (la librería estándar, sin dependencias
nuevas): casos de uso con dobles en memoria de los puertos de salida, DTO, mappers y manejadores de excepciones, SQLite
contra una base de datos temporal real, y MySQL con conexiones simuladas y comprobación de que su esquema y sus datos
básicos coinciden con los de SQLite (no hay servidor MySQL en los tests, así que el SQL real de MySQL se valida a mano).
Dos tests comprueban la coherencia de las piezas: uno recorre de forma recursiva toda la jerarquía de clases de pieza y
exige que cada una tenga su DTO y sus mappers, y otro que los límites de los valores (rangos, formatos, listas
cerradas) que usan el DTO y el lector del contenido guardado salen de las constantes de la clase de dominio.
El front, como ficheros `*.spec.ts` junto al código (Karma y Jasmine): modelos, mappers, utilidades, validadores, el
catálogo de tipos de pieza, los servicios de acceso a datos (con `HttpTestingController`), el interceptor y el guard de
sesión y las partes puras del visor; los componentes no tienen tests.

Decisiones de los tests del back:

- **Dentro de `Cliso.API/tests/`, no en un proyecto aparte:** comparten entorno virtual e imports `app.*`, y no hace falta
  nada más que la biblioteca estándar.
- **Primera versión sin base de datos:** la lógica de negocio (casos de uso) se prueba con dobles en memoria de los
  puertos de salida, así que no depende de ninguna base de datos.
- **Cómo probar la base de datos:** SQLite se prueba contra una base de datos temporal real, que es barata y fiel. Un
  servidor MySQL en los tests costaría una instalación, datos y limpieza por prueba; por eso MySQL se prueba con
  conexiones simuladas y con una comprobación de paridad de esquema y datos básicos respecto a SQLite. Lo que no queda
  cubierto (el SQL real de MySQL) se valida a mano contra un servidor.

La memoria del proyecto (formato `.odt`) se guarda en la carpeta `Documentation`, pero no se sube a git.

## Diseño de la interfaz (front)

La guía completa está en [`Documentation/UI/[Diseño] Cliso.UI - Guía de estilo.md`](<Documentation/UI/[Diseño] Cliso.UI - Guía de estilo.md>). Lo esencial:

- **Estilo inspirado en X:** fondo negro, texto blanco y grises; el blanco es el único acento y los colores solo se
  usan para estados (error, éxito). Bordes finos en lugar de sombras, botones en píldora y campos con esquinas de 8 px. Única excepción:
  las fichas de las listas de los editores llevan un borde y una sombra sólida y sin desenfoque (`--shadow-item`),
  para que se distingan unas de otras.
- **Solo tema oscuro.** Tipografía del sistema, tamaño base de 15 px.
- **Mobile-first y rejilla de Bootstrap** (solo las columnas, `Cliso.UI/src/styles/_grid.scss`): se diseña primero
  para móvil y todo es redimensionable. Los breakpoints están en `Cliso.UI/src/styles/_breakpoints.scss`, el alto de
  pantalla usa `100dvh` y lo que se pulsa respeta un tamaño táctil mínimo (`--touch-target`, ≈ 44 px). Toda
  comprobación visual incluye una prueba a 360 px.
- **Angular Material** es la librería de componentes. Se adapta al estilo anterior mediante los tokens
  `--mat-sys-*` (tema en `Cliso.UI/src/styles/_material.scss`), sin elevaciones, con densidad compacta en el editor.
  Los iconos son SVG propios (trazo, 24×24) en `Cliso.UI/src/resources/img/icons/`, sin librería de iconos. Los textos multidioma (gallego, castellano e inglés)
  viven en `Cliso.UI/src/resources/languages/` y los gestiona `LanguageManager`.
- **Estructura del código del front** (`Cliso.UI/src`): `app/core` (arranque, guard de rutas e interceptor de sesión), `app/modules` (una
  carpeta por pantalla), `app/shared` (lo común: definiciones, directivas, interfaces generales, modelos, servicios, utilidades),
  `app/validators` (validadores de formularios), `resources` (imágenes
  y textos multidioma) y `styles`. Las llamadas al API pasan por `DataAccessService`, agrupadas por concepto
  (`Auth`, `BimModels`, `Users`...), y se esperan con `RequestUtils.AwaitRequest` (o `AwaitRequestWithProgress`, para subir y descargar
  ficheros con su porcentaje). La capa de acceso a datos devuelve y recibe modelos (`BimModel`, `User`, `Visualization`...):
  aplica los mappers por dentro y el JSON del API no sale de ella. Las normas
  de código (nombres, regiones, control de flujo, comentarios, HTML y CSS) están en `.ai/directrices-front.md`. El
  formato lo fija Prettier (tabuladores, 130 columnas) y `npm run lint` pasa ESLint sobre `src`.
- **Tokens de diseño** (colores, espaciado, formas) como propiedades CSS en `Cliso.UI/src/styles/_variables.scss`;
  los componentes los leen con `var(--color-...)` y no llevan valores sueltos.
- **Editores** (modelos, parámetros, usuarios y visualizaciones): modal redimensionable con lista y buscador a la
  izquierda (con un splitter siempre visible, plegable), detalle a la derecha (en pestañas si tiene más de una) y un pie solo con iconos
  pequeños: añadir, editar y borrar y, mientras se edita, guardar y descartar. El detalle es de solo lectura hasta
  pulsar editar, y con cambios sin guardar se pide confirmación antes de cerrar, cambiar de ficha o descartar.
  Comparten el esqueleto `EditorShell` (en `shared/components`), que da al detalle su alto como contenedor (`cqh`)
  para que lo aprovechen los elementos de dentro (por ejemplo, la previsualización). Cada editor puede ocultar los
  botones de añadir y borrar (`CanAdd`, `CanDelete`), desactivar el borrado de la ficha seleccionada
  (`CanDeleteSelection`) y fijar su alto inicial (`Height`).
- **Campos en solo lectura:** se ven como el resto, sin atenuar, y con el cursor de acción no permitida. Los de texto
  usan la directiva `appReadOnly` (en vez de `[readonly]`) y los selectores, `appSelectReadOnly` sobre su
  `mat-form-field` (en vez de `[disabled]`): ni el ratón ni el teclado abren la lista; las casillas y los interruptores,
  `appCheckboxReadOnly` (ni el ratón ni el teclado cambian su valor); los selectores de color, `appColorReadOnly` (ni el
  ratón ni el teclado abren la paleta). Las directivas están en
  `shared/directives` y sus estilos globales, en `styles/_directives.scss`.
- **Validación de formularios:** cada editor valida al guardar con un validador propio (`NombreClaseValidator`, en
  `app/validators`, uno por clase o formulario) que hereda de `ValidatorBase`, donde están las comprobaciones comunes
  (obligatorio, coincidencia, número, rango y extensión de fichero). Cada regla incumplida es una `BrokenRule` (clase
  abstracta, con su `BrokenRuleType` y un mensaje multidioma con parámetros, por ejemplo el rango esperado y el valor
  introducido) y el validador devuelve un `ValidationResult` con todas. El editor no guarda si hay reglas rotas: las
  muestra todas en un botón de alerta con contador en el pie (`ValidationAlert`, dentro de `EditorShell`), que abre un
  panel flotante y se abre solo tras un guardado fallido, y pone en rojo los campos afectados con las directivas
  `appInvalid` (campos de texto) y `appSelectInvalid` (selectores), que no llevan texto de error propio. Se exige el
  nombre y apellido, el nick, la contraseña y el rol en usuarios, el nombre en modelos BIM (el fichero es opcional), el
  nombre y el modelo en visualizaciones, y un valor válido en los parámetros de la aplicación. Un fichero que no es
  `.ifc` se descarta al elegirlo, con un aviso, y no llega al formulario. Estas validaciones no sustituyen a las del API.
- **Avisos y confirmaciones:** `NotificationService` muestra un toast arriba al centro (3 s) con el color de su nivel
  (peligro en rojo, éxito en verde, aviso con borde blanco, informativo con el borde normal) y
  `ConfirmDialogService.Show(mensaje, tipo)` abre un diálogo según su tipo (`ConfirmDialogType`): `QUESTION` (cancelar
  y aceptar), `DANGER` (el aceptar, en rojo, va a la izquierda del de cancelar; por ejemplo, en un borrado) e
  `INFORMATION` (solo aceptar, para un mensaje que no pide decidir nada). `Send` admite un identificador opcional: si el
  aviso con ese id sigue en pantalla, no se repite. `SendApiError(error, mensaje, nivel)` es el que usan los fallos de
  llamadas al API: si el fallo es del servidor (sin respuesta, 408, 502, 503 y 504, o un 5xx con el servidor mal), avisa de
  que el servidor falla en lugar del mensaje de la llamada; si no, muestra el mensaje de la llamada. Además
  `WatchServer()` y `UnwatchServer()` (los llaman el login y la barra lateral al crearse y destruirse, con un contador
  porque al navegar se crea la pantalla nueva antes de destruir la anterior) avisan una vez cuando el servidor empeora o no
  responde, sin repetir en cada comprobación.
- **Textos con valores:** llevan marcadores (`{0}`, `{1}`...) que se sustituyen con `StringUtils.Format`, como el
  `string.Format` de C#.
- **Fechas:** el API manda texto ISO 8601 y el front trabaja con fechas con las que se puede operar. El constructor
  de un model con fechas acepta cualquier `DateInput` (texto, número, `Date` o un tipo de Temporal) y `DateUtils.Parse`
  lo convierte en un `Temporal.ZonedDateTime`. El texto sin zona (como lo manda hoy el back) se entiende como hora local
  del navegador. Hoy ningún model del front las usa (`BimModel` ignora la fecha de creación, que la UI no muestra),
  pero la utilidad queda lista.
- El diseño de pantallas está en los diagramas `.drawio` de `Documentation/UI/` (barra de herramientas, editor, editor de
  visualizaciones, home, inicio de sesión, parámetros, usuarios y validación de formularios). Cada uno incluye páginas «(móvil)» de ≈ 360 px que sirven de referencia de responsividad: la
  barra lateral pasa a barra superior con menú desplegable, el Home muestra las fichas en una columna con los paneles
  apilados, los editores ocupan la pantalla completa con lista y detalle en dos pasos y el inicio de sesión es una
  tarjeta centrada a ancho completo menos el margen.

### Estado del front

Implementado hasta ahora (`Cliso.UI/src/app`):

- **Shell y navegación:** con sesión, la aplicación arranca en `/home`, con la barra lateral (botón de inicio, botón
  *Edición* y, abajo, el usuario actual, que abre un panel con *Cerrar sesión*; en móvil, barra superior con menú
  desplegable en el que *Edición* se despliega como un acordeón y *Cerrar sesión* va al final) y el Home a la
  derecha (ver más abajo). *Edición* abre un panel a la derecha de su botón con
  *Modelos*, *Parámetros*, *Usuarios* y *Visualizaciones*; una entrada que el usuario no puede usar
  no se muestra. Rutas en `app.routes.ts`
  (`AppRoute`): `/login` va aparte, sin barra lateral, y el resto cuelgan de `MainLayoutComponent` (la barra lateral
  y el contenido) con `AuthGuard`, que sin sesión lleva a `/login`.
- **Estado del servidor** (`shared/components/serverStatusIndicator`): un punto de color a la derecha del usuario en la
  barra lateral (en móvil, a la derecha de la barra superior), siempre a la vista: verde (`--color-success`) si el
  servidor está operativo, rojo (`--color-danger`) si tiene problemas (base de datos lenta o inaccesible, poco disco) y
  gris (`--color-muted`) si no se puede contactar con él. Al pulsarlo abre un panel flotante (`cdkConnectedOverlay`) con el
  estado, su explicación (multidioma, claves `SSI_*`) y la hora de la última comprobación. Además refuerza el punto con un
  toast cuando el servidor empeora o no responde (ver «Avisos y confirmaciones»). Lo
  alimenta `ServerHealthMonitor` (`shared/utils/serverHealth/`, estático): pregunta a `GET /health` al arrancar y cada 30 s,
  adelanta la comprobación si el navegador recupera la red o si llegan 5 llamadas seguidas al API que fallan sin respuesta
  del servidor (estados 0, 408, 502, 503 y 504), da por sin conexión al servidor si el navegador pierde la red, y solo
  tiene una comprobación pendiente a la vez. El API responde siempre 200 con un código (`ServerHealthCode`: `OK`,
  `DATABASE_UNREACHABLE`, `DATABASE_SLOW` o `LOW_DISK_SPACE`) y el front lo convierte en un estado (`ServerHealthStatus`:
  `HEALTHY`, `UNHEALTHY` o `DISCONNECTED`) con su mapper y su modelo (`ServerHealth`); un fallo de la propia
  petición, o su tiempo agotado (5 s), es «sin conexión».
- **Arranque** (`AppBootstrapUtils`): pone en marcha el monitor del estado del servidor (sin esperarlo), fija el idioma del inicio de sesión (ver más abajo) y pregunta al API
  (`GET /auth/me`) si el navegador ya tiene una sesión abierta, porque la cookie sobrevive a recargar la página. Si la
  hay, recupera del API los parámetros de la aplicación (`LoadApplicationSettings`), los guarda en
  `ApplicationSettingsManager` y fija el idioma con el suyo; si fallan, lo deja en la consola y sigue con los valores
  por defecto. Al iniciar sesión se hace lo mismo antes de ir al Home. Los modelos BIM y las visualizaciones los pide
  el Home al abrirse.
- **Inicio de sesión** (`modules/login`): tarjeta centrada, sin barra lateral, con un selector de *Idioma*, *Nombre de usuario*
  (el nick) y *Contraseña*. El selector parte del último idioma elegido en él (guardado con `LocalStorageManager`, clave
  `LOGIN_LANGUAGE`) o, si no hay ninguno, del primero de los preferidos del navegador que se admita (inglés si
  ninguno); cambia al momento los textos de la pantalla y solo vale para ella: al entrar manda el parámetro `LANGUAGE`.
  Al volver al login tras cerrar sesión o caducar, recupera su idioma. Un fallo
  se explica bajo los campos si es de los datos: datos incorrectos (401), demasiados intentos (429) o sesión caducada por
  inactividad. Si es del servidor (sin conexión o con problemas) o inesperado, sale como un aviso (toast), con el del
  servidor si esa es la causa; el login también avisa si el servidor está caído al abrirlo. `SessionManager` (estático) guarda la sesión actual (`Session`: `UserId`, `Nick`, `Role` y `Permissions`). La
  barra lateral muestra el nick, porque la sesión del API no trae el nombre completo.
- **Sesión en las llamadas** (`core/interceptors/session.interceptor.ts`): un interceptor de clase añade la cookie
  (`withCredentials`) solo a las llamadas a `Environment.API_URL`. Si el API responde 401 teniendo sesión (caducó por
  inactividad), cierra los diálogos abiertos, lleva a `/login` y la pantalla de login lo explica. Un 401 sin sesión
  (un login fallido) no hace nada. Además avisa a `ServerHealthMonitor` de cada llamada al API que falla (menos la de
  `/health`), para que cuente las que no obtienen respuesta del servidor.
- **Parámetros de la aplicación** (`ApplicationSettingsManager`): guarda un parámetro por cada valor de
  `ApplicationSettingsParameter` (`LANGUAGE`, `BIM_MODELS_DIRECTORY`, `BIM_MODELS_REFRESH_INTERVAL`,
  `SESSION_TIMEOUT_MILLISECONDS` y `BIM_MODEL_MAX_FILE_SIZE_MEGABYTES`), cada uno con su clase en `shared/models/applicationSettings`. Arranca con valores
  por defecto y `SetParameters` los sustituye por los recuperados del API (`DataAccessService.ApplicationSettings`, con
  `ApplicationSettingsMapper`, que descarta los tipos que el front no conoce). Sus nombres, descripciones y
  observaciones están en los textos multidioma (`AS_*`).
- **Editor de parámetros** (`modules/applicationSettingsEditor`, se abre desde *Edición → Parámetros* y va en el
  bundle principal, porque es ligero): usa `EditorShell` sin añadir ni borrar (los parámetros son fijos) y con un alto inicial menor (26 rem).
  La lista muestra una ficha por parámetro (nombre y valor actual) con buscador; el detalle, su descripción,
  observaciones y valor por defecto, y un panel según el tipo: texto libre (carpeta de los modelos), número (intervalo
  de refresco, caducidad de la sesión y tamaño máximo del fichero de un modelo, este en megabytes) o lista de idiomas. Junto al campo, un botón restaura el valor por defecto.
  Antes de guardar se comprueba lo básico (número entero mayor que cero, carpeta no vacía, el intervalo de refresco
  entre 5 segundos y 1 día, la caducidad de la sesión de 1 año como máximo y el tamaño máximo del fichero de al
  menos 1 megabyte, con los límites `MIN_VALUE` y `MAX_VALUE`
  de cada clase de parámetro) y el resto lo valida el API.
  El campo numérico recibe esos límites (`Min`, `Max`): las flechas no los superan y, al salir del campo, un número
  fuera de ellos se lleva al más cercano
  (un 400 se muestra bajo el campo). Al guardar, un diálogo informativo avisa de que el cambio se aplica al recargar
  la página y, en la carpeta de los modelos y la caducidad de la sesión, además al reiniciar la API.
- **Permisos en la interfaz** (`LoggedUserManager`, estático): responde a quién es el usuario de la sesión
  (`GetNick`, `GetUserId`) y a qué puede hacer (`HasPermission`, con el enumerado `Permission`, que replica el de la API; los
  permisos salen de la lista `permissions` de la sesión). Solo decide qué se muestra, porque la API exige los permisos
  igualmente: el botón *Edición* de la barra lateral solo aparece si el usuario puede abrir alguno de los editores, y
  cada opción (*Modelos*, *Parámetros*, *Usuarios*, *Visualizaciones*) solo si tiene su permiso (`BIM_MODELS_EDIT`,
  `APPLICATION_PARAMETERS_EDIT`, `USERS_MANAGE`, `VISUALIZATIONS_CREATE`); el editor de modelos solo muestra el botón de
  borrar con `BIM_MODELS_DELETE` y el de visualizaciones deja editar o borrar la seleccionada según sea propia o de otro
  usuario (`VISUALIZATIONS_EDIT_OWN` o `_ANY`, `VISUALIZATIONS_DELETE_OWN` o `_ANY`).
- **Home** (`modules/home`): catálogo con dos grupos, *Modelos* y *Visualizaciones*
  (las de todos los modelos que el usuario puede ver), cada uno con su título y su número de fichas. Cada grupo es una
  sola fila de fichas que se desliza de lado (con tope en cada ficha) y, si hay fichas fuera de la vista, un botón
  *Ver todas* la pasa a rejilla (*Ver menos* la devuelve a la fila); el botón solo aparece cuando hay algo que ver (lo
  mide `OverflowDirective`). Pide los modelos y las visualizaciones al API al abrirse (con barra de carga) y el buscador
  filtra las dos listas por nombre y descripción (y las visualizaciones también por el nombre de su modelo), con
  mensajes para «no hay modelos» y «nada coincide»; al buscar, los grupos pasan a rejilla para ver todos los
  resultados. Cada cierto tiempo, marcado por el parámetro `BIM_MODELS_REFRESH_INTERVAL` (30 s por defecto; si el valor
  recibido está fuera de 5 s – 1 día, se usa el de por defecto), vuelve a pedirlos para mostrar los que otro usuario o
  otra sesión añada, y solo cambia las listas si hay diferencias (`BimModel.Equals`, de la interfaz `IComparable`; en
  las visualizaciones, sus datos).
  - **Fichas:** la de un modelo (`HomeModelCardComponent`, de `mat-card`: portada con un icono genérico mientras los
    modelos no tengan una propia, y debajo nombre y descripción) y la de una visualización (`HomeVisualizationCardComponent`:
    nombre, modelo, descripción y si es pública o privada). Al pasar el ratón se marca el borde. La de un modelo lleva,
    si el modelo tiene visualizaciones, un botón *Visualizaciones (n)* que abre un panel flotante con ellas, para ir
    directamente a una; la de una visualización lleva el botón *Ver el modelo*. Los tooltips solo dicen lo que la ficha
    no enseña (qué abre y con qué alcance, el fichero del modelo, la descripción de cada visualización).
  - **Abrir:** al pulsar una ficha se pide confirmación (un modelo sin fichero IFC avisa y no se abre) y el visor
    sustituye al catálogo, con el botón *Volver a la lista*; el visor ocupa todo el alto que queda. Pulsar un modelo (o
    *Ver el modelo*) lo abre con todas sus visualizaciones en el panel del visor; pulsar una visualización abre el modelo
    **solo con esa visualización**: el encabezado muestra su nombre (con el modelo debajo), el panel solo lleva sus
    piezas y el botón *Ver el modelo con todas las visualizaciones* pasa al modo completo sin volver al catálogo.
    Mientras se descarga el fichero se ve el panel de descarga y, al terminar, el visor con su barra de herramientas (ver
    «Espacio de trabajo del modelo»). Las piezas de la visualización elegida se piden al elegirla y se descartan al volver
    al catálogo o abrir otro modelo.
  - **Sesión:** si se recarga la página con un modelo abierto, al volver a Home pregunta si se recupera la sesión anterior
    y, si se acepta, reabre el modelo con su configuración y la visualización elegida (ver «Espacio de trabajo del modelo»;
    no se recuerda que se viera una sola); al volver a la lista, al salir de Home por la aplicación o al cerrar sesión,
    esa sesión se borra. Va ligada al usuario que la guardó: si al volver a entrar es otro usuario, no se le ofrece y se
    descarta; si es el mismo (por ejemplo, tras caducar la sesión), sí. Aún no hay portadas de los modelos.
  - **Editar:** con el visor abierto, un botón del encabezado (icono de mini modal en una esquina) abre en su editor lo que se
    está viendo: la visualización, si se ve una sola, o el modelo (ver «Acceso rápido entre Home y los editores»). Solo
    aparece con permiso: `VISUALIZATIONS_CREATE` para una visualización y `BIM_MODELS_EDIT` para un modelo.
- **Editor de modelos BIM** (`modules/bimModelEditor`, se abre desde *Edición → Modelos*): lista de modelos con
  buscador (con una barra de carga mientras llegan, y vacía si no se pueden recuperar), detalle con las pestañas
  *General* (nombre, descripción, observaciones y carga del fichero IFC, que se sube al guardar con su porcentaje; si supera el tamaño máximo del parámetro, se avisa al elegirlo, sin llamar a la API, y un 413 del API muestra el mismo aviso) y
  *Previsualización* (visor 3D, que ocupa casi todo el alto de la pestaña y muestra también el fichero elegido
  aunque aún no se haya subido, por ejemplo al añadir un modelo). Añadir (que abre la pestaña *General*), editar y
  borrar (borrado lógico, con confirmación), con un aviso de éxito en cada caso. Mientras se guarda o se borra, el
  diálogo no se puede cerrar (ni con Escape ni pulsando fuera), para no cancelar la operación a medias. Las fichas de la lista llevan borde
  y sombra sólida; la lista tiene su propio scroll vertical. El editor va en el bundle principal, con el visor 3D incluido
  (no hay carga diferida), para que el modal abra sin esperas. La previsualización es el espacio de trabajo del modelo
  (`BimModelWorkspace`, sin barra de herramientas ni panel): se crea la primera vez que se abre la pestaña y desde
  entonces solo se oculta (`[hidden]`), igual que *General*, para no volver a cargar el modelo al cambiar de pestaña.
  Qué muestra se le pide con su `Access`: el fichero elegido (`SetContent`), el modelo guardado (`SetModel`) o nada
  (`ClearModel`). Con un modelo seleccionado que tenga fichero IFC, el botón *Ver en Inicio* del pie lo cierra y lo muestra en
  Home (ver «Acceso rápido entre Home y los editores»).
- **Editor de usuarios** (`modules/userEditor`, se abre desde *Edición → Usuarios*): lista de usuarios ordenada por
  nick (nick y nombre completo) con buscador por nick, nombre y apellidos, y un detalle sin pestañas con *Nombre de
  usuario*, *Nombre*, *Apellidos* y *Rol*. Las longitudes máximas de los campos replican las del API.
  - **Añadir:** el nombre de usuario solo se escribe al añadir; después es intocable. Al añadir se piden
    *Contraseña* y *Repetir contraseña*.
  - **Modificar:** un botón *Cambiar contraseña* abre un submodal (`UserEditorPasswordDialog`) que la pide dos veces.
    La contraseña nueva se envía con el resto de datos al guardar y, si no se cambia, se conserva la actual.
  - **Contraseñas:** cada campo de contraseña (`UserEditorPasswordField`) tiene su propio botón para verla u ocultarla.
    Si el API la rechaza por débil, se listan los requisitos que no cumple (`PasswordRequirement`).
  - **Avisos:** un nick repetido (409) se avisa aparte.
  - **Borrar:** es un borrado lógico, con confirmación, y está desactivado para el usuario de la sesión y para `admin`.
  - **Rol:** no se puede cambiar el de `admin` ni el propio.
- **Editor de visualizaciones** (`modules/visualizationEditor`, se abre desde *Edición → Visualizaciones* y va en el
  bundle principal): lista de visualizaciones con buscador por nombre y descripción, con
  un icono que distingue las propias de las de otros usuarios, y un detalle con dos pestañas.
  - **General:** modelo BIM (solo se elige al añadir; después no se puede cambiar, porque las piezas guardan
    coordenadas y elementos de ese modelo), nombre, descripción, observaciones y si es pública.
  - **Piezas:** el visor 3D del modelo con las piezas pintadas encima y un panel lateral plegable (por defecto plegado,
    para dar todo el sitio al visor) con la lista de piezas, el botón de añadir y el detalle de la seleccionada. Todo
    esto lo junta el espacio de trabajo del modelo (`BimModelWorkspace`, el mismo que usan Home y el editor de modelos), al
    que el editor le pide el modelo (`SetModel`) y las piezas (`SetPieces`) con su `Access`. Sin barra de herramientas
    (`ShowToolbar` a `false`), porque la visualización no guarda el aspecto del visor; el panel se despliega con un botón
    suelto sobre el visor. Cada pieza nueva lleva un nombre por defecto con el primer número libre (nunca repite el de otra).
  - **Colocación:** al editar, *Añadir pieza* abre un panel flotante (`cdkConnectedOverlay`) con un tipo por ficha (hoy,
    *Marcador*); al elegirlo, el siguiente clic en el modelo coloca la pieza, anclada al elemento del modelo que haya bajo
    el clic. Se pueden arrastrar con el ratón, llevar la vista a una pieza (botón de diana) y quitarlas. El detalle
    (`pieceDetail`) no conoce los datos de ningún tipo: pone la cabecera común y, según el tipo, el subpanel de ese tipo
    (`markerPanel`, para el marcador).
  - **Aspecto compartido:** el color, la opacidad y si la pieza se ve a través del modelo se editan con un mismo panel
    (`appearancePanel`), que usan el marcador y la multilínea y recibe la apariencia de la pieza.
  - **Marcador:** título (y dónde se escribe: encima, debajo, a la derecha u oculto), descripción, enlace (solo `http` o
    `https`, y si se abre en la pestaña actual o en una ventana nueva), icono (chincheta, información, aviso, comprobación
    o bandera), tamaño, color, opacidad, color del título, si se ve a través del modelo, si se atenúa cuando el ratón
    no está encima, si al pulsarlo se resalta su elemento, sus coordenadas X, Y y Z y el elemento al que está anclado
    (desplegable con búsqueda; los elementos se piden al visor solo cuando hacen falta). Un marcador anclado se mueve al
    centro de su elemento. Los marcadores muy cercanos en pantalla se agrupan en un círculo con su número y, al pulsarlo,
    la cámara se acerca a ellos; al pasar el ratón por un marcador sale una información emergente con su título, su
    descripción y su enlace.
  - **Multilínea:** une con una línea, en orden, una serie de puntos del modelo: título, descripción, color, grosor, opacidad y si
    se ve a través del modelo (`polylinePanel`), y su lista de puntos, cada uno con nombre, descripción y coordenadas, que se
    pueden añadir (con el modo *Añadir puntos*, que entrega al panel los clics sobre el modelo; hasta un máximo de 500, tras el
    cual avisa), reordenar, editar y quitar. La
    multilínea no se coloca con un clic al elegir el tipo: nace vacía y se le van añadiendo puntos. Se pinta en el visor con
    un trazado del grosor y la opacidad indicados y, al pasar el ratón o pulsar, se selecciona.
  - **Edición:** se trabaja sobre una copia de la visualización y solo se guarda al pulsar guardar; con cambios sin
    guardar se pide confirmación antes de cerrar, volver o cambiar de ficha. Las piezas se piden al abrir la
    visualización (`depth=1`), en una petición aparte que se cancela al abrir otra; mientras no están cargadas, o si la
    carga falla, no se pueden editar (y guardar no las toca). El diálogo no se cierra mientras se guarda o se borra.
    Editar y borrar dependen de los permisos (`VISUALIZATIONS_*_OWN` o `_ANY`). Se abre más alto que los demás editores.
  - **Ver en Inicio:** con una visualización seleccionada cuyo modelo tenga fichero IFC, el botón del pie cierra el editor y la
    muestra en Home (ver «Acceso rápido entre Home y los editores»).
- **Directivas** (`shared/directives`): `ReadOnlyDirective` (`appReadOnly`), `SelectReadOnlyDirective`
  (`appSelectReadOnly`), `CheckboxReadOnlyDirective` (`appCheckboxReadOnly`, para casillas e interruptores) y
  `ColorReadOnlyDirective` (`appColorReadOnly`, para los selectores de color), ver
  «Campos en solo lectura»; `InvalidDirective` (`appInvalid`) y `SelectInvalidDirective` (`appSelectInvalid`), que
  marcan en rojo un campo de texto o un selector con una regla rota, ver «Validación de formularios»; y
  `OverflowDirective` (`appOverflow`), que avisa (`overflowChanged`) de si el contenido de un elemento se sale por los
  lados, al cargar y cuando cambia su tamaño o lo que lleva dentro.
- **Visor 3D reutilizable** (`shared/components/bimViewer`, capa 0; el motor es `BimViewerEngine`, una clase sin
  Angular): carga un IFC (`Blob`) con ThatOpen, lo encuadra, permite orbitar y acercar y emite lo que se alcanza al hacer
  clic sobre el modelo (`BimViewerHit`: el punto en coordenadas del mundo y el elemento que hay bajo él). Lo que se pinta
  encima lo ponen capas que se le añaden con el `Access` (`AddLayer` y `RemoveLayer`): la de marcadores
  (`BimViewerMarkerLayer`; `BimViewerMarker`, con icono, título, tamaño, opacidad, color y más: cada uno es una figura que
  mira siempre a la cámara, dibujada en un lienzo con `BimViewerMarkerPainter`, clase estática sin Angular, que se puede
  arrastrar y se agrupa con los cercanos) y la de líneas (`BimViewerLineLayer`, con `BimViewerLine`). Es **agnóstico de la aplicación**: la carpeta lleva dentro sus
  definiciones, modelos y utilidades, sin i18n, sin Material, sin tokens CSS y sin conceptos de dominio (piezas,
  visualizaciones), y una regla de ESLint (`no-restricted-imports`) le impide importar nada de fuera salvo dos utilidades,
  de modo que se pueda copiar a otra aplicación (su `CLAUDE.md` lo explica). Pinta los avisos de su propio estado
  (sin modelo, procesando y error) con los textos que le llegan por entrada y los colores de dos variables CSS. El aspecto
  (`BimViewerSceneStyle`: el motor 3D no lee variables CSS, así que quien lo usa le pasa los colores ya resueltos),
  los resaltados (`BimViewerHighlight`, ya calculados) y la vista por defecto entran como `@Input`. Las acciones y los cambios de contenido no se piden con entradas: el visor emite `compiled`
  (`BimViewerCompiledEvent`) cuando está listo, con un `Access` (`IBimViewerAccess`) para operarlo: `SetContent` (pone el
  IFC, o lo vacía con `null`, con su vista inicial; termina al acabar la carga y lanza el fallo si no se pudo cargar),
  `ResetView`, `GetCurrentView`, `FocusPoint`, `GetElements`, `GetElementCenter`, `AddLayer`, `RemoveLayer` y
  `SetSelectionHighlight` (el resaltado de lo seleccionado). Emite `loadStateChanged`
  (`EMPTY`, `PROCESSING`, `READY`, `ERROR`) y `viewChanged` con la posición de la cámara 500 ms después de que deje de
  moverse. Una carga nueva descarta la anterior comparando su contenido, sin contadores. Los colores se manejan con la
  clase `Color` (`shared/models/color`, hexadecimal por dentro y hex, rgb, rgba, hsl y hsla por fuera). El `.wasm` de
  `web-ifc` y el worker de ThatOpen se sirven como assets (`angular.json`, carpeta `thatopen/`).
- **Espacio de trabajo del modelo** (`shared/components/bimModelWorkspace`, capa 1; el que usan Home, el editor de
  modelos y el editor de visualizaciones): junta las piezas del visor y traduce los datos de la aplicación (modelo,
  configuración y piezas) a lo que entiende cada una:
  - `bimModelDownloadPanel`: el estado de una descarga (descargando, detenida o error, con un enumerado que decide cómo
    se ve), con los datos del modelo, la barra de progreso y los botones *Cancelar* y *Reintentar*.
  - `bimModelViewerToolbar`: los botones (volver a la vista inicial, fijar la vista actual como inicial, resaltar
    elementos al hacer clic, mostrar la rejilla y, si lleva panel, desplegarlo) y un menú de estilos con el color de
    fondo, el del resaltado y el de la rejilla, y el tamaño de las cuadrículas. Los de vista esperan a que el visor esté
    listo.
  - `bimModelVisualizationsPanel`: el panel plegable integrado en el visor, con una pestaña *Visualizaciones*
    (`bimModelVisualizationsList`: las propias y las compartidas por otros, solo si se pide) y otra *Piezas*
    (`pieceList`, `piecePicker` y `pieceDetail`, que viven en `shared/components` porque también los usa Home en solo
    lectura). Las pestañas se identifican por un enumerado y se pintan con `mat-tab-nav-bar`. No sabe de dónde salen los
    datos: pinta lo que recibe y avisa de lo que se pide.
  - `bimMarkerTooltip`: la información emergente de una pieza (título, descripción y enlace, lo que devuelve su `GetTooltip`),
    que cubre el visor sin quitarle el puntero y se coloca junto a él sin salirse; se opera con `Show` y `Hide`.
  - `VisualizationPiecesSession` (`shared/utils/visualization`, sin Angular): la lista de piezas con la que se trabaja y
    la seleccionada; añade, mueve y quita piezas y calcula las fichas de la lista.
  - **Cómo se opera:** el espacio de trabajo emite `compiled` con un `Access` (`IBimModelWorkspaceAccess`):
    `SetModel` (descarga y muestra un modelo guardado; si ya es el que está puesto no hace nada, salvo que su descarga se
    haya parado o fallado), `SetContent` (un IFC suelto), `ClearModel` y `SetPieces`. Las entradas `ShowToolbar` y
    `ShowPanel` quitan la barra y el panel (el editor de modelos los quita), `ShowVisualizations` añade la pestaña de
    visualizaciones (Home, salvo cuando se ve una sola), `CanEdit` deja cambiar piezas y emite `changed` (piezas),
    `configurationChanged` (aspecto y vistas) y `visualizationSelected`.
  - **Configuración:** trabaja con una copia de una `BimModelViewerConfiguration` (`shared/models/bimModelViewer`: id del
    modelo, aspecto, vista inicial y última posición de la cámara, y la visualización elegida) y emite una copia cada vez
    que cambia. El Home la guarda en el almacenamiento local del navegador con `LocalStorageManager` (clave
    `LAST_BIM_MODEL_CONFIGURATION`, sin cifrar, y el id del usuario en `LAST_BIM_MODEL_USER_ID` para no ofrecérsela a
    otro): el JSON es la propia clase (`JSON.stringify`) y `Convert` hace el camino inverso, dejando el valor por defecto
    en lo que falte o no sea válido.
- **Acceso rápido entre Home y los editores** (`QuickAccessService`, en `shared/services`): concentra las acciones rápidas, sin
  rutas en la URL. `OpenModelInEditor` y `OpenVisualizationInEditor` abren el editor en un diálogo (con `MatDialog.open` y
  `data`) y esperan a que se cierre; la barra lateral los usa también para *Edición*, sin elemento preseleccionado. Los
  argumentos y el resultado de cada editor (`BimModelEditorArgs` / `BimModelEditorResult`, `VisualizationEditorArgs` /
  `VisualizationEditorResult`), las acciones de cierre (`EditorCloseAction`) y el tamaño de los diálogos
  (`EDITOR_MAX_HEIGHT`, `EDITOR_MAX_WIDTH`) están juntos en `shared/definitions/dialogs.definitions.ts`, y el servicio los
  usa como tipos explícitos de `MatDialog.open`, así que el compilador avisa si cambia uno y el otro no. Home se registra
  con `RegisterHome` al abrirse (y con `UnregisterHome` al destruirse) y ofrece `IHomeAccess` (`Refresh`, `ShowModel`,
  `ShowVisualization`). Al cerrarse un editor, Home recarga sus listas (no al guardar), y, si el editor pidió
  `EditorCloseAction.SHOW_IN_HOME`, muestra lo elegido sin reabrir antes el modelo que tuviera, para no cargarlo dos veces; si
  ese modelo ya estaba en el visor, conserva su aspecto actual (se considera el mismo modelo si coinciden su `Id`, el nombre
  y el tamaño del fichero: un IFC sustituido por otro con exactamente el mismo nombre y tamaño no se vuelve a cargar hasta
  reabrir el modelo). Si la visualización que se veía se borró en el editor, Home muestra el modelo general y avisa
  (`HOME_VISUALIZATION_REMOVED`). Si Home no se puede actualizar, el usuario recibe un aviso
  (`WEB_HOME_REFRESH_ERROR`) y el flujo sigue. Con un editor ya abierto, otra petición de abrir se ignora (un doble clic no
  abre dos), y al cerrarse el foco vuelve al botón que lo abrió. Pedir cualquiera de los dos saltos (*Editar* en Home, *Ver
  en Inicio* en el editor) abre siempre una confirmación, y *Ver en Inicio* solo aparece si lo seleccionado tiene fichero
  IFC. Los dos editores van en el bundle principal (importación estática).
- **Componentes compartidos** (`shared/components`): `EditorShell` (esqueleto de los editores), `EditorCard` (la ficha de
  las listas de los editores), `ValidationAlert` (botón de alerta y panel con los errores de un formulario),
  `ConfirmDialog`, el visor 3D (`BimViewer`) y el espacio de trabajo del modelo con sus piezas (`BimModelWorkspace`,
  `BimModelDownloadPanel`, `BimModelViewerToolbar`, `BimModelVisualizationsPanel`, `BimModelVisualizationsList` y
  `BimMarkerTooltip`), más los componentes de piezas (`PieceList`, `PiecePicker`, `PieceDetail`, `AppearancePanel`, `MarkerPanel` y `PolylinePanel`).
- **Acceso al API:** `DataAccessService` agrupa las llamadas por concepto; hoy `Auth` (iniciar y cerrar sesión, y
  consultar la actual), `BimModels` (listar, obtener, crear, modificar, borrar, y subir y descargar el IFC, con
  progreso), `ApplicationSettings` (listar los parámetros y modificar el valor de uno), `Users` (listar, crear,
  modificar y borrar) y `Visualizations` (listar y obtener, con la profundidad `depth` que decide si traen las piezas,
  crear, modificar y borrar). La URL base, `Environment.API_URL`, es
  `http://localhost:8000` en desarrollo y la ruta relativa `/api` en el build de producción, que el servidor web
  reenvía a la API. Cada concepto tiene su DTO (`dtos.definitions.ts`, campos como los manda el API), su model
  (`shared/models`) y su mapper (`shared/utils/mappers`). También `RequestUtils` (`AwaitRequest` y
  `AwaitRequestWithProgress`) y `HttpRequestCanceller`.
- **Fechas:** `DateUtils` y el tipo `DateInput`, con tests.
- **Avisos y confirmaciones:** `NotificationService` y `ConfirmDialogService` (ver «Diseño de la interfaz»).
- **Textos multidioma:** gallego, castellano e inglés (`LanguageGl`, `LanguageEs`, `LanguageEn`), con `LanguageManager`,
  que además da los idiomas que se pueden elegir (`GetOptions`, cada uno con su nombre en su idioma) y el preferido
  del navegador (`GetBrowserLanguage`).
- **Pendiente** (según los diagramas): más tipos de pieza además del marcador y la multilínea, los permisos de los usuarios en su
  editor, Configuración y las portadas de los modelos. Con `ng serve` (front en `localhost:4200`, API en
  `localhost:8000`) el navegador solo deja pasar las llamadas, y guarda la cookie de la sesión, si el API autoriza ese
  origen (CORS, con credenciales): en modo demo acepta todos y, si no, solo los de `allowed_origins` (ver
  «Configuración y modo demo»). Con Docker no hace falta, porque nginx sirve la UI y reenvía `/api`.

### Decisiones técnicas del front (para la memoria)

- **Visor 3D con ThatOpen** (sobre three.js y web-ifc): es lo que carga IFC directamente en el navegador, sin
  convertirlo antes. Pesa mucho (ronda los 5 MB), así que el motor está aislado del resto: un
  motor sin Angular (`BimViewerEngine`) y un componente fino que lo envuelve. Va en el bundle inicial (sin carga diferida), de modo que el
  editor de modelos y el Home lo tienen disponible al abrirse; a cambio, el bundle inicial es mayor (abajo).
- **`web-ifc` fijado a la 0.0.77:** la 0.0.78 publicada es inconsistente (su JS llama a `StreamMeshes` con 4
  argumentos y su `.wasm` espera 3) y la carga del IFC falla. Todas las versiones de las librerías del visor van sin
  rango (exactas) en `package.json`.
- **Temporal en vez de moment, luxon o `Date`:** es la API nueva del lenguaje (fechas inmutables y con aritmética),
  aún sin soporte en todos los navegadores ni tipos en TypeScript 5.9, y Angular 20 impide subir a TypeScript 6; por
  eso se usa su polyfill, que se retirará sin tocar el resto del código.
- **Avisos con `MatSnackBar`** en lugar de una librería de toasts (Notyf, que se usó en otro proyecto): Material ya
  está instalado y las directrices piden pocas dependencias.
- **Tests de la lógica y del contrato con la API, no de los componentes:** modelos, mappers, utilidades, validadores,
  servicios HTTP, interceptor y guard. Así, un cambio en la forma de los datos que manda el API o en una regla de
  negocio del front rompe un test. El comportamiento de los componentes se comprobó a mano, en escritorio y a 360 px.
- **Sesión con un interceptor de clase:** enviar la cookie y reaccionar a un 401 son cosas que valen para todas las
  llamadas al API, así que van en un solo sitio (`SessionInterceptor`) y los servicios de acceso a datos siguen usando
  `HttpClient` sin saber nada de la sesión. Es una clase (`HttpInterceptor`) y no una función para respetar la norma de
  no tener funciones sueltas; solo toca las llamadas a la URL del API, para no enviar la cookie a otras direcciones.
- **Operar un componente con un `Access`** (como en el proyecto de referencia Carmen): las acciones que un componente
  deja hacer no se piden con un `@Input()` de órdenes ni con `@ViewChild`; el componente emite `compiled` con un objeto
  que implementa una interfaz de métodos (`IBimViewerAccess`) y quien lo recibe lo guarda y llama a sus métodos. La
  clase del evento se declara en el propio componente que lo emite. Los datos de estado siguen entrando por `@Input()`.
  **Cambiar o recargar algo (un modelo, un contenido, una lista de piezas) también es una acción:** va por un método
  `Set...` del `Access` que devuelve una `Promise`, no por un `@Input` cuyo cambio haya que detectar en `ngOnChanges`. Así
  no hace falta recordar el valor anterior ni numerar las cargas para saber cuál sigue vigente: el propio método descarta
  la superada (comparando su `HttpRequestCanceller` renovado o su contenido, no un contador).
- **Los parámetros se aplican al recargar:** el front los lee al arrancar o al iniciar sesión y los componentes copian
  sus textos y valores al crearse, así que aplicar un cambio en caliente obligaría a recrear la interfaz. Por eso el
  editor de parámetros guarda el valor y avisa de cuándo surte efecto (recargar la página y, para lo que la API lee
  al arrancar, reiniciarla), en lugar de aplicarlo a medias.
- **Idioma del inicio de sesión aparte del de la aplicación:** antes de iniciar sesión no se pueden pedir los
  parámetros (exigen sesión), así que el login usa el último idioma elegido en él o el del navegador, y al entrar
  manda el parámetro `LANGUAGE`.
- **Solo lectura con directivas en vez de `disabled`:** un campo desactivado se ve atenuado (opacidad 0,5) y parece
  que no tiene valor o que falla; en solo lectura se lee igual que al editar y solo cambia el cursor. Para el
  selector no basta con `[readonly]` (Material no lo admite), así que su directiva bloquea el ratón con estilos y las
  teclas que lo abrirían; las casillas y los interruptores siguen el mismo patrón.
- **Piezas polimórficas, con un catálogo de tipos:** una visualización lleva piezas de distintos tipos (hoy, el marcador y la multilínea;
  al cargar una visualización salta las piezas de un tipo que no está en
  el catálogo y avisa por consola y al usuario («Piezas sin cargar: N»), sin impedir ver y operar las demás).
  La clase base (`VisualizationPiece`) fija lo común (`Clone`, `GetFocusPoint`, `GetLabel`, `GetTooltip` y `Move`) y cada
  tipo lo implementa, así que ni la lista, ni el visor, ni el editor usan `instanceof` ni un `switch`
  por tipo: solo el panel de detalle conoce el tipo para elegir su subpanel. El catálogo (`VisualizationPieceTypes`)
  declara cada tipo con su nombre, descripción, icono, cómo se crea, si se coloca con un clic (`IsPlacedByClick`), su capa
  (`CreateLayer`, que se carga bajo demanda con `import()` para que three.js no entre en el bundle inicial) y el mapper que la convierte con el API (`Mapper`,
  con la forma `IVisualizationPieceMapper`): el DTO lo gestiona solo el mapper, nunca la clase de la pieza ni el catálogo, y el mapper de piezas tampoco
  distingue tipos, porque todas comparten un DTO base (`id`, `layer_order`, `title` y `type`). Para consultarlo hay dos métodos con el mismo
  comportamiento: `Get`, que lanza un error si el tipo no está (lo usa el mapper), y `TryGet`, que devuelve un `TryGetResult`
  para comprobar `Success` antes (lo usan la lista y el detalle). Los subpaneles de cada tipo
  reciben un `Access` (`IVisualizationPieceEditorAccess`) con lo que pueden hacer con el modelo, en vez de una cadena de
  eventos por los componentes intermedios. Añadir un tipo está explicado, paso a paso, en el `CLAUDE.md` de la carpeta del
  editor.
- **Pieza y elemento:** una *pieza* es lo que el usuario añade sobre el modelo; un *elemento* es una parte del propio
  modelo IFC (un muro, una puerta...), a la que se puede anclar una pieza. No se mezclan en el código ni en los textos.
  El anclaje guarda el identificador local del elemento dentro del modelo (`anchor_id`).
- **El visor se reparte en piezas con una sola responsabilidad y un espacio de trabajo que las junta:** el visor
  agnóstico (`bimViewer`), el panel de descarga, la barra de herramientas, el panel de visualizaciones, el tooltip de
  los marcadores y la sesión de piezas (`VisualizationPiecesSession`, sin Angular). `BimModelWorkspace` es el único
  componente que gestiona la vista 3D de un modelo, y lo usan Home y los dos editores, así que no hay dos visores
  distintos. Es dueño del visor y de su `Access`, y quien usa el espacio de trabajo guarda el suyo y lo pone a `null`
  al destruirse, para no apuntar a algo ya destruido.
- **El catálogo del Home, en filas y no en acordeones:** con muchos modelos y visualizaciones, llegar a las
  visualizaciones obligaba a recorrer antes todos los modelos. Un acordeón plegado dejaba la pantalla pobre, así que cada
  grupo es una fila que se desliza, con *Ver todas* solo cuando hay fichas fuera de la vista (se mide con
  `OverflowDirective`). Se descartó un carrusel propio (Material no tiene) y agrandar las fichas por niveles (cada
  pulsación cambiaría el tamaño sin que se sepa cuántas hacen falta). Las fichas se llevan entre sí (de un modelo a sus
  visualizaciones y de una visualización a su modelo) porque el usuario puede saber una cosa y no la otra.
- **Tooltips que aportan:** un tooltip que repite el texto que ya se ve no se pone; el de una ficha dice qué abre, o
  da el dato que no enseña (el fichero del modelo, la descripción de cada visualización). Solo los controles de
  icono llevan siempre el suyo.
- **El visor se amplía con capas, y cada tipo de pieza trae la suya:** el visor agnóstico (capa 0) no conoce ni marcadores ni
  líneas: guarda un registro de capas (`IBimViewerLayer`, con `Access.AddLayer` y `RemoveLayer`) a las que da un contexto
  (lienzo, contenedor, búsqueda bajo el puntero y mundo 3D). Las capas que pinta hoy son la de marcadores
  (`BimViewerMarkerLayer`) y la de líneas (`BimViewerLineLayer`, con `BimViewerScreenLine` y `BimViewerScreenPoint`). El espacio
  de trabajo crea una capa de pieza (`IVisualizationPieceLayer`: `MarkerPieceLayer` y `PolylinePieceLayer`) por cada tipo del
  catálogo; cada una traduce sus piezas al lenguaje del visor y convierte lo que ocurre (pulsar, pasar el puntero, arrastrar) en
  eventos de la pieza. Así marcadores y multilíneas siguen el mismo canal y un tipo nuevo no toca el visor.
- **Los marcadores se pintan en un lienzo:** el motor 3D (three.js) no lee las variables CSS,
  así que cada marcador es una figura (`Sprite`) con una imagen que se dibuja en un lienzo (`BimViewerMarkerPainter`) y
  siempre mira a la cámara; los colores y medidas del lienzo van como constantes de esa clase.
- **Submodal de contraseña con un servicio que devuelve una promesa:** como `ConfirmDialogService`, convierte el
  cierre del diálogo (un `Observable` de Material) en una promesa, para que el editor siga usando `await`. Al
  modificar un usuario la contraseña es un botón aparte porque casi siempre se cambian solo sus datos.
- **Las reglas del API se replican en el front solo como ayuda:** las longitudes máximas y el usuario protegido están
  copiados en el front para avisar antes de enviar; el API los vuelve a comprobar y es quien manda. Los requisitos de
  la contraseña los comprueba solo el API, y el front muestra los que no se cumplen.
- **Carga diferida y tamaño del bundle:** hasta el acceso rápido entre Home y los editores, los editores de modelos y de
  visualizaciones se descargaban aparte (`import()` al pulsar, con precarga al arrancar la barra lateral) y el bundle inicial
  rondaba 1 MB. Ahora `QuickAccessService`, que los abre desde Home y desde la barra lateral, los importa de forma estática:
  van en el bundle inicial y ya no hay precarga. Además se han quitado todos los `@defer`: el visor 3D también va en el bundle inicial, que queda en ≈ 6,48 MB sin
  comprimir (unos 817 kB transferidos). Se acepta el aumento y los avisos del presupuesto suben a 7 MB (aviso) y 8 MB (error).
  Solo siguen cargándose aparte, bajo demanda, las capas de pieza (`import()`).

## Clases: objetos de dominio y DTO

Cada concepto (`BIMModel`, `User`, `Visualization`, `VisualizationPiece`, `ApplicationParameter` y `Session`) tiene dos clases:

| Clase | Ubicación | Qué es |
|---|---|---|
| **Objeto de dominio** (dataclass) | `app/domain/models/` | Representa una fila de la base de datos dentro de la aplicación. Lo usan los casos de uso y lo devuelven los repositorios. |
| **DTO** (Pydantic) | `app/adapters/inbound/rest/dtos/` | Lo que entra y sale por la API (`BIMModelDto`, `UserDto`, `UserCreationDto`, `UserModificationDto`, `VisualizationDto`, `BIMModelVisualizationMarkerPieceDto`, `BIMModelVisualizationPolylinePieceDto`, `BIMModelPointDto`, `BIMModelNamedPointDto`, `ApplicationParameterDto`, `ApplicationParametersDto`, `LoginDto`, `SessionDto`), sin campos internos: el de usuario nunca lleva la contraseña, ni siquiera hasheada. |
| **Mapper** (clase estática) | `app/adapters/inbound/rest/mappers/` | Convierte, campo a campo y de forma explícita, entre dominio y DTO (`to_dto`, `to_domain`). Sin conversión automática. |

Además, un **wrapper** (`app/domain/wrappers/`) es un objeto de dominio con datos extra calculados al consultarlo:
`BIMModelWrapper` extiende `BIMModel` con `file_size`, el tamaño en bytes del fichero IFC guardado (0 si aún no
tiene). El servicio de modelos BIM devuelve wrappers y `BIMModelDto` expone `file_size`.

Se accede a la base de datos con **SQL escrito a mano** (módulo `sqlite3` de la librería estándar y `PyMySQL`), sin
ORM: el esquema está en `app/adapters/outbound/persistence/sqlite/sqlite_schema.sql` (SQLite) y
`.../mysql/mysql_schema.sql` (MySQL) y cada repositorio escribe sus consultas y convierte las filas en objetos de
dominio.

El código se comprueba con `pyright` en modo estricto (`pyrightconfig.json`): `python -m pyright` desde `Cliso.API`.

Se describen a continuación los objetos de dominio.

### `BIMModel` (implementado: `Cliso.API/app/domain/models/bim_model.py`)

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `int` | Identificador único. |
| `name` | `str` | Nombre del modelo. |
| `description` | `str` | Descripción del modelo. |
| `observations` | `str` | Observaciones adicionales. |
| `file_name` | `str` | Nombre original del fichero asociado (vacío hasta que se sube uno). |
| `stored_file_name` | `str` | Nombre aleatorio y único (`<uuid>.ifc`) con el que se guarda el fichero en disco. Se genera al crear el modelo y no cambia nunca. |
| `active` | `bool` | `True` activo, `False` borrado (borrado lógico). |
| `creation_date` | `datetime` | Fecha y hora de creación. |
| `update_date` | `datetime \| None` | Fecha y hora de la última modificación (`None` si nunca se ha modificado). |

### `User` (implementado: `Cliso.API/app/domain/models/user.py`)

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `int` | Identificador único. |
| `nick` | `str` | Alias del usuario, **único**, siempre en minúsculas y que no se puede cambiar. |
| `name` | `str` | Nombre. |
| `surname` | `str` | Apellidos. |
| `password` | `str` | Contraseña ya hasheada (nunca en texto plano). |
| `role` | `UserRole` | Rol del usuario: `ADMIN`, `OPERATOR` o `VIEWER`. |
| `active` | `bool` | `True` activo, `False` borrado (borrado lógico). |
| `creation_date` | `datetime` | Fecha y hora de creación. |
| `update_date` | `datetime \| None` | Fecha y hora de la última modificación (`None` si nunca se ha modificado). |

### `Visualization` (implementado: `Cliso.API/app/domain/models/visualization.py`)

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `int` | Identificador único. |
| `user_id` | `int` | Usuario propietario (único que puede modificarla). |
| `bim_model_id` | `int` | Modelo BIM sobre el que trabaja. |
| `name` | `str` | Nombre. |
| `description` | `str` | Descripción. |
| `observations` | `str` | Observaciones. |
| `is_public` | `bool` | Si es `True`, otros usuarios pueden verla pero no modificarla. |
| `active` | `bool` | `True` activa, `False` borrada (borrado lógico). |
| `creation_date` | `datetime` | Fecha y hora de creación. |
| `update_date` | `datetime \| None` | Fecha y hora de la última modificación (`None` si nunca se ha modificado). |
| `pieces` | `list[VisualizationPiece] \| None` | Piezas, por orden de capa. `None` si no se han cargado (o, al modificar, si no se quieren tocar). |

### `VisualizationPiece` (implementado: `Cliso.API/app/domain/models/visualization_piece.py`)

Cada una de las piezas que el usuario ha añadido a una visualización, por orden de capa (`layer_order`). Es una
clase base: cada tipo de pieza la especializa con los datos que necesita para mostrarse.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `int` | Identificador único. Lo asigna la base de datos al guardar; cada guardado de la lista de piezas lo regenera. |
| `type` | `VisualizationPieceType` | Tipo de la pieza. |
| `layer_order` | `int` | Posición de la pieza entre las de su visualización, como las capas de un editor (0 es la primera). La asigna el servidor al guardar, según el orden de la lista, y descarta el que envíe el cliente. Se guarda en el JSON del contenido; si falta, vale 0. |
| `title` | `str` | Título, con el que se distingue de las demás (hasta 100 caracteres). Vacío por defecto. |

La base lleva solo lo que tendrá **cualquier** pieza, también las que aún no existen. Lo que varios tipos comparten no se
sube a la base: es una clase propia que cada tipo incluye como propiedad si la necesita (composición, no herencia):
`VisualizationPieceAppearance` (`appearance`: `color`, `opacity` y `visible_through_model`) y `BIMModelPoint`
(`position`: `x`, `y` y `z`, `float`). La herencia queda para las relaciones «es un» (`BIMModelNamedPoint` es un
`BIMModelPoint`). Los límites de cada valor (rangos, formatos, listas cerradas) se definen una sola vez, como constantes de la clase de
dominio (`VisualizationPieceAppearance.COLOR_PATTERN`, `OPACITY_MIN` y `OPACITY_MAX`; `SIZE_MIN`, `SIZE_MAX`, `ICONS`...
del marcador; `POINTS_MIN`, `POINTS_MAX`, `WIDTH_MIN` y `WIDTH_MAX` de la multilínea), y las usan tanto el DTO como el
lector del contenido guardado. El color del aspecto y el del título del marcador comparten el formato `#RRGGBB`. La
jerarquía es la misma en el DTO y en el front.

| Campo de `VisualizationPieceAppearance` | Tipo | Descripción |
|---|---|---|
| `color` | `str` | Color, en hexadecimal `#RRGGBB`. Por defecto `#FF0000`. |
| `opacity` | `float` | Opacidad, de 0 a 1. Por defecto `1`. |
| `visible_through_model` | `bool` | Si se ve a través del modelo cuando hay elementos delante. Por defecto `True`. |

Hay dos tipos: `BIMModelVisualizationMarkerPiece` (`type = MARKER`) y `BIMModelVisualizationPolylinePiece`
(`type = POLYLINE`, más abajo). El marcador pinta un icono de un color, con título, en una coordenada del modelo BIM,
libre o anclado a un elemento del modelo:

| Campo | Tipo | Descripción |
|---|---|---|
| `position` | `BIMModelPoint` | Coordenada del marcador en el modelo BIM (`x`, `y` y `z`). |
| `appearance` | `VisualizationPieceAppearance` | Color del icono, opacidad y si se ve a través del modelo. |
| `anchor_id` | `int \| None` | Identificador local, dentro del modelo BIM, del elemento al que está anclado (≥ 0); `None` si está libre. |
| `title_position` | `str` | Dónde se escribe el título: `ABOVE`, `BELOW` (por defecto), `RIGHT` o `HIDDEN` (sin título). |
| `text_color` | `str` | Color del título, `#RRGGBB`. Por defecto `#FFFFFF`. |
| `description` | `str` | Descripción (hasta 1000 caracteres), que se muestra en la información emergente. |
| `link` | `str` | Enlace (hasta 2000 caracteres; solo `http://` o `https://`, o vacío). |
| `link_target` | `str` | Dónde se abre el enlace: `CURRENT_TAB` o `NEW_WINDOW` (por defecto). |
| `icon` | `str` | Icono: `PIN` (por defecto), `INFO`, `WARNING`, `CHECK` o `FLAG`. |
| `size` | `float` | Tamaño como factor del normal (mayor que 0 y hasta 10). Por defecto `1`. |
| `dim_when_idle` | `bool` | Si se atenúa mientras el ratón no está encima. Por defecto `False`. |
| `highlight_on_select` | `bool` | Si al pulsarlo se resalta el elemento anclado. Por defecto `False`. |

La multilínea (`BIMModelVisualizationPolylinePiece`, `type = POLYLINE`) une con una línea, en el orden en que se
guardaron, una serie de puntos del modelo BIM (un recorrido, una ruta...):

| Campo | Tipo | Descripción |
|---|---|---|
| `points` | `list[BIMModelNamedPoint]` | Puntos de la línea, en orden. Un `BIMModelNamedPoint` es un `BIMModelPoint` (`x`, `y` y `z`, `float`) con un `name` (hasta 100 caracteres) y una `description` (hasta 1000), ambos vacíos por defecto. La API exige de 2 a 500. |
| `appearance` | `VisualizationPieceAppearance` | Color de la línea, opacidad y si se ve a través del modelo. |
| `description` | `str` | Descripción (hasta 1000 caracteres). Por defecto vacía. |
| `width` | `float` | Grosor de la línea, en píxeles (mayor que 0 y hasta 10). Por defecto `1`. |

El front ya la pinta y la edita (ver «Estado del front»).

### `ApplicationParameter` (implementado: `Cliso.API/app/domain/models/application_parameter.py`)

| Campo | Tipo | Descripción |
|---|---|---|
| `type` | `ApplicationParameterType` | Enumerado que identifica el parámetro (`LANGUAGE`, `BIM_MODELS_DIRECTORY`, `SESSION_TIMEOUT_MILLISECONDS`, `BIM_MODELS_REFRESH_INTERVAL` y `BIM_MODEL_MAX_FILE_SIZE_MEGABYTES`). |
| `default_value` | `str` | Valor con el que se creó el parámetro. |
| `value` | `str` | Valor actual (en la tabla, `current_value`). |

### `Session` (implementado: `Cliso.API/app/domain/models/session.py`)

Una sesión abierta. **No se guarda en la base de datos**: vive en la memoria de la API (ver «Servicio de autenticación»).

| Campo | Tipo | Descripción |
|---|---|---|
| `token` | `str` | Token aleatorio (`secrets.token_urlsafe(32)`) que identifica la sesión; viaja solo en la cookie. |
| `user_id` | `int` | Usuario de la sesión. |
| `nick` | `str` | Alias del usuario. |
| `role` | `UserRole` | Rol del usuario cuando inició sesión. |
| `ip_address` | `str` | IP desde la que se inició; el token no sirve desde otra. |
| `creation_date` | `datetime` | Cuándo se inició la sesión. |
| `last_access_date` | `datetime` | Última petición con sesión válida; de ella se cuenta la inactividad. |

### Enumerados

Son enumerados de texto (`StrEnum`), cada uno en su fichero de `Cliso.API/app/domain/models/`.

| Enumerado | Valores | Para qué sirve |
|---|---|---|
| `UserRole` | `ADMIN`, `OPERATOR`, `VIEWER` | Rol de un usuario; se guarda como texto en `user.role`. Hay solo tres, para que los permisos sean sencillos. `ADMIN` ve y gestiona todo (modelos, usuarios, parámetros de la aplicación...); `OPERATOR` consulta, crea y modifica los modelos BIM (no los borra) y gestiona sus propias visualizaciones, pero no gestiona usuarios ni parámetros; `VIEWER` solo consulta los modelos BIM y ve las visualizaciones públicas y las suyas. Los permisos de cada rol los aplica la API (ver «Servicio de permisos»). |
| `Permission` | `USERS_MANAGE`, `APPLICATION_PARAMETERS_EDIT`, `BIM_MODELS_READ`, `BIM_MODELS_EDIT`, `BIM_MODELS_DELETE`, `VISUALIZATIONS_VIEW_ANY`, `VISUALIZATIONS_CREATE`, `VISUALIZATIONS_EDIT_OWN`, `VISUALIZATIONS_EDIT_ANY`, `VISUALIZATIONS_DELETE_OWN`, `VISUALIZATIONS_DELETE_ANY` | Permiso para hacer una operación en la aplicación. No se guarda en la base de datos: qué permisos tiene cada rol lo dice la matriz de `PermissionService`. Los que acaban en `_OWN` valen para lo propio y los que acaban en `_ANY`, para lo de otros usuarios. |
| `PasswordRequirement` | `MIN_LENGTH`, `UPPERCASE`, `LOWERCASE`, `DIGIT`, `SYMBOL` | Requisito mínimo que debe cumplir una contraseña. Su valor es el código que recibe el cliente cuando la contraseña se rechaza, para que el front ponga el texto en cada idioma. |
| `VisualizationPieceType` | `MARKER`, `POLYLINE` | Tipo de una pieza de visualización. Decide a qué clase de pieza se deserializa su JSON. Se guarda en la columna `type` de `visualization_piece`, con clave ajena a `visualization_piece_type`, y no dentro del JSON. Cada clase de pieza lo fija a su valor: no se indica al crearla. |

> Los `id` son `int` en Python (sin límite de tamaño); el tipo `long` (64 bits, `BIGINT`) se aplica en la
> base de datos. La unicidad de `nick` la garantiza un `UNIQUE` en la base de datos (`UserAlreadyExistsError`).

Relaciones: un usuario tiene muchas visualizaciones; un modelo BIM tiene muchas visualizaciones; cada
visualización pertenece a un único usuario y a un único modelo, y tiene muchas piezas.

```
User 1 ───< Visualization >─── 1 BIMModel
                 1
                 │
                 └───< VisualizationPiece
```

### Diseño de la base de datos

El diagrama UML está en [`Documentation/Database/[Diseño] Cliso.API - Base de datos.drawio`](<Documentation/Database/[Diseño] Cliso.API - Base de datos.drawio>)
(se abre con drawio). Distingue las tablas obligatorias de las opcionales (en esta versión todas son obligatorias) y
marca en cursiva gris las columnas que admiten `NULL`.

> Los esquemas SQL (`sqlite_schema.sql` y `mysql_schema.sql`) y el diagrama `.drawio` se mantienen a la vez. Los repositorios y servicios ya existen para `application_parameter`, `user`, `bim_model` y
> `visualization` (el repositorio de visualizaciones guarda también `visualization_piece`). Los
> esquemas solo se aplican al **crear** la base de datos: una base de datos creada con un esquema anterior no se
> migra, hay que borrarla y dejar que se cree de nuevo.

| Tabla | Qué guarda |
|---|---|
| `user` | Usuarios, con su rol (`role`: `ADMIN`, `OPERATOR` o `VIEWER`). |
| `bim_model` | Modelos BIM y el fichero asociado. |
| `visualization` | Visualización de un usuario (`user_id`) sobre un modelo (`bim_model_id`). |
| `visualization_piece_type` | Tipos de pieza que admite una visualización (`MARKER` y `POLYLINE`), cargados con los datos básicos. Su `id` es el valor del enumerado `VisualizationPieceType`. |
| `visualization_piece` | Piezas de una visualización (hoy, marcadores y multilíneas; después colores, cámaras...): su tipo, la versión del formato de su contenido y el contenido en JSON. |
| `application_parameter` | Parámetros propios de la aplicación, editables por la API. La carpeta de modelos y la caducidad de la sesión solo surten efecto al reiniciarla. |

Decisiones de diseño (para la memoria):

- Nombres en `snake_case` y singular. Los `id` son `long` (`BIGINT`) autoincrementales, salvo el de
  `visualization_piece_type`, una tabla de catálogo cuyo `id` es el propio valor del enumerado (texto, clave primaria
  sin autoincremento), para no duplicar el identificador con un número sin significado. Las fechas son ISO en
  texto en SQLite y `DATETIME` en MySQL; `update_date` es opcional (`NULL` hasta la primera modificación).
- **Borrado lógico** con `active` en `user`, `bim_model` y `visualization`. Las piezas se borran
  físicamente, en cascada, al borrar su visualización. Un usuario borrado lógicamente no se puede recuperar desde
  la aplicación: habría que contactar con el técnico.
- `user.nick` es único **entre todos los usuarios, activos o no** (un `UNIQUE` normal), se guarda siempre en
  minúsculas (`Admin` y `admin` son el mismo) y **no se puede cambiar** una vez guardado.
- `user.password` guarda el hash con su sal dentro del mismo texto, sin columna aparte: `scrypt$n$r$p$sal$hash`
  (algoritmo `scrypt` de la librería estándar de Python, sin dependencias nuevas).
- `user.role` es un enumerado guardado como texto, no una tabla: son solo tres roles fijos. Cubre el criterio
  académico de perfiles o roles de usuario.
- `update_date` (en `user`, `bim_model` y `visualization`) es `NULL` hasta la primera modificación; se rellena al
  modificar y al borrar lógicamente. `creation_date` no cambia nunca.
- **Visualizaciones compartidas:** `visualization.is_public` indica si la ven todos. Solo su propietario
  (`user_id`) puede modificarla; los demás, si es pública, solo pueden verla.
- `bim_model.file_name` es el nombre original del fichero (el que verá el usuario) y `stored_file_name` el nombre
  aleatorio único (`<uuid>.ifc`) con el que se guarda en disco, para evitar colisiones y rutas adivinables. Se genera
  al crear el modelo, aunque todavía no tenga fichero.
- **Cada pieza guarda tres datos:** `type` (columna con clave ajena a `visualization_piece_type.id`, que dice a qué
  clase se convierte), `content_version` (la versión del formato del JSON de ese tipo, hoy la `1`) y `content`, un JSON
  con la estructura de la pieza, sin el `id` ni el tipo. Por ejemplo, un marcador:
  `{"title": "Entrada", "position": {"x": 0.0, "y": 0.0, "z": 0.0}, "appearance": {"color": "#FF0000", "opacity": 1.0,
  "visible_through_model": true}, "icon": "PIN", ...}`, con los campos de la tabla de `BIMModelVisualizationMarkerPiece`;
  una multilínea guarda su lista `points`, de objetos `{"x", "y", "z", "name", "description"}`, y también `appearance`.
  Como los campos viven en el JSON, añadir uno nuevo no cambia el esquema: al leer, lo que falta en una pieza guardada
  antes toma su valor por defecto (solo `position` y `appearance` son obligatorios) y lo que sí está se valida (listas
  permitidas, rangos y color), con un error claro si no es válido. **Todavía no hay conversiones entre versiones:** una
  pieza guardada con una versión del contenido distinta de la actual de su tipo no se puede leer, y se informa del error;
  cuando cambie el formato, se subirá la versión y se añadirá la conversión. Al leer, el JSON se deserializa en la clase
  de dominio que indica su tipo antes de llegar al front; el `id` de la pieza es el de su fila. El orden de las piezas
  es el de su `id`, sin columna de posición: reordenar es guardar la lista en el orden nuevo.
- `application_parameter` guarda `type` (único), `default_value` y `current_value` como texto, sin tipo: la
  aplicación los parsea según el parámetro. No guarda nombres ni descripciones: los pone el front, en cada idioma
  (textos `AS_*`). Los parámetros de arranque (`is_demo`, `database_provider`, MySQL...) siguen en `settings.json`
  porque deciden qué base de datos se abre; todo lo demás va a la tabla.
- **Las sesiones no se guardan en base de datos:** viven en memoria de la API, en el servicio de autenticación. Si la
  API se reinicia, todos los usuarios se desconectan; tampoco funcionaría con varios procesos (`--workers`), porque
  cada uno tendría su propia memoria. El tiempo de caducidad sale de `application_parameter`
  (`SESSION_TIMEOUT_MILLISECONDS`).

Parámetros iniciales de `application_parameter` (los que carga la autoinstalación, en `sqlite_basic_data.sql` y
`mysql_basic_data.sql`):

| Parámetro (`type`) | Qué es | Valor por defecto |
|---|---|---|
| `LANGUAGE` | Idioma de la aplicación, con código internacional (por ejemplo, `es-ES`). | `es-ES` |
| `BIM_MODELS_DIRECTORY` | Ruta, relativa o absoluta, de la carpeta donde se guardan los ficheros `.ifc` de los modelos BIM. Si es relativa, lo es a `Cliso.API`, como `data/` y `logs/`. **No cambia en caliente:** la API lo lee al arrancar, así que un cambio requiere reiniciarla (y los ficheros ya subidos no se mueven). | `data/models` |
| `SESSION_TIMEOUT_MILLISECONDS` | Milisegundos de inactividad tras los que caduca una sesión (en milisegundos para poder fijar plazos muy cortos). Debe ser un entero mayor que cero y de 1 año (`31536000000`) como máximo, o la API no arranca. **No cambia en caliente:** la API lo lee al arrancar, así que un cambio requiere reiniciarla. | `1800000` (30 minutos) |
| `BIM_MODELS_REFRESH_INTERVAL` | Cada cuántos milisegundos comprueba el front si hay modelos BIM nuevos. La API no lo usa. | `30000` (30 segundos) |
| `BIM_MODEL_MAX_FILE_SIZE_MEGABYTES` | Tamaño máximo, en megabytes, del fichero IFC de un modelo BIM. | `10240` (10 GB) |

Una base de datos creada antes de añadir un parámetro no lo tiene, y la API no arranca (error «no existe el parámetro de
la aplicación»): como el arranque no toca una base de datos existente, hay que insertar la fila a mano o recrear la
base de datos. En modo demo no hace falta, porque se rehace en cada arranque.

## Arquitectura hexagonal del back

El back sigue una **arquitectura hexagonal (puertos y adaptadores)**: el núcleo del negocio no depende de ninguna
tecnología, y todo lo externo (HTTP, bases de datos) se conecta a él mediante adaptadores.

```
Cliso.API/app/
├── main.py                       # Raíz de composición: elige los adaptadores y los conecta
├── app_startup_configurator.py   # AppStartupConfigurator (estático): CORS, respuestas HTTP a las excepciones y log de las peticiones, que solo se registran al crear la aplicación
├── config/                       # StartupParameters (parámetros de arranque), StartupParametersManager (estático, lee el JSON) y los enumerados DatabaseProvider y SessionCookieSameSite
├── logger/                       # Logger estático (debug, info, warning, error): cola de mensajes, hilo escritor y escritura segura en fichero; y el enumerado LogLevel
├── utils/                        # PathUtils (rutas), FileUtils (carpetas y ficheros), PasswordUtils (hash y requisitos de contraseña) y ApplicationParameterUtils (comprobaciones del valor de un parámetro), estáticas
├── initializer/                  # DatabaseInitializer (prepara la base de datos al arrancar), DemoData (usuarios y modelos demo) y DemoVisualizationData (visualizaciones demo), como objetos de dominio
│
├── domain/                       # NÚCLEO: conceptos del negocio, sin dependencias externas
│   ├── models/                   #   BIMModel, User, Visualization, VisualizationPiece, BIMModelVisualizationMarkerPiece, BIMModelVisualizationPolylinePiece, VisualizationPieceAppearance, BIMModelPoint, BIMModelNamedPoint, ApplicationParameter, Session (dataclasses) y los enumerados ApplicationParameterType, UserRole, Permission, PasswordRequirement, VisualizationPieceType y ServerHealthCode
│   └── wrappers/                 #   Objetos de dominio con datos calculados (BIMModelWrapper)
│
├── application/                  # NÚCLEO: casos de uso y puertos
│   ├── ports/
│   │   ├── inbound/              #   Puertos de entrada: lo que se puede pedir a la aplicación (BIMModelServiceBase, UserServiceBase, VisualizationServiceBase, ApplicationParameterServiceBase, AuthServiceBase, PermissionServiceBase, ServerHealthServiceBase)
│   │   └── outbound/             #   Puertos de salida: lo que la aplicación necesita (BIMModelRepositoryBase, BIMModelFileStorageBase, UserRepositoryBase, VisualizationRepositoryBase, ApplicationParameterRepositoryBase, ServerHealthProbeBase)
│   ├── use_cases/                #   Casos de uso (BIMModelService, UserService, VisualizationService, ApplicationParameterService, AuthService, PermissionService, ServerHealthService)
│   └── exceptions/               #   Excepciones del contrato de los puertos, agrupadas por tema: application_parameter/, auth/, bim_model/, user/ y visualization/ (más PermissionDeniedError, PersistenceError y FileStorageError)
│
└── adapters/                     # EXTERIOR: conectan el núcleo con el mundo
    ├── inbound/rest/             #   Adaptador de entrada: routers FastAPI (BIMModelRouter.create(service, auth_service), UserRouter, AuthRouter, VisualizationRouter, ServerHealthRouter...), SessionDependency (exige la sesión), ExceptionHandlers, RequestLogger (anota cada petición en el log), dtos/ y mappers/
    └── outbound/                 #   Adaptadores de salida
        ├── storage/              #     Ficheros: LocalBIMModelFileStorage (carpeta del disco)
        ├── local_server_health_probe.py  #  LocalServerHealthProbe: mide la base de datos (un `SELECT 1`) y el espacio libre del disco de la carpeta de modelos
        └── persistence/          #     Base de datos
            ├── database_*_base.py    #       Contratos: DatabaseAdapterBase (raíz), DatabaseConnectionProviderBase, DatabaseConnectionBase, DatabaseCursorBase y DatabaseRowBase
            ├── piece_content/        #       Contenido guardado de las piezas (lo comparten SQLite y MySQL): VisualizationPieceContentMapper elige el mapper de cada tipo, hay un mapper por clase (marcador, multilínea, punto, punto con nombre y apariencia) y VisualizationPieceContentReader lee y valida cada dato del JSON
            ├── sqlite/               #       SQLite: SQLiteAdapter, repositorios, sqlite_schema.sql y sqlite_basic_data.sql
            ├── mysql/                #       MySQL: MySQLAdapter, repositorios, mysql_schema.sql y mysql_basic_data.sql
            └── exceptions/           #       Errores de base de datos (DatabaseError y derivadas)
```

Cada capa es dueña de sus excepciones: las guarda en un subdirectorio `exceptions/` de su propio namespace
(`app/config/exceptions/` para los errores de los parámetros de arranque), que se reexporta desde el namespace. En la
capa de aplicación, que tiene muchas, se agrupan además en subcarpetas por tema (`application_parameter/`,
`auth/`, `bim_model/`, `user/` y `visualization/`); aun así, desde fuera se importan todas de `app.application.exceptions`.

Regla de dependencias: **todo apunta hacia el núcleo**. `adapters` depende de `application` y `domain`; `application`
depende de `domain`; `domain` no importa nada de la aplicación. Nunca al revés. Los puertos son las interfaces:
los de entrada los implementan los casos de uso, y los de salida los implementan los adaptadores de salida.

Flujo típico (crear un modelo BIM): endpoint REST (`adapters/inbound`) → puerto de entrada → caso de uso
(`application/use_cases`) → puerto de salida (`application/ports/outbound`) → adaptador de persistencia
(`adapters/outbound/persistence`) → base de datos. El endpoint recibe y devuelve DTOs; el núcleo trabaja con objetos
de dominio.

Cada paquete agrupa y expone sus clases en su `__init__.py` (por ejemplo, `from app.config import
StartupParametersFileError`). Una clase por fichero y, como mucho, tres capas de paquete tras `app` en los imports.

## Puesta en marcha

### Requisitos

- Python 3.12 o superior (el código usa los genéricos con la sintaxis nativa, `def _read[T](...)`)
- Node.js y npm (para Angular CLI)

### Back (`Cliso.API`)

```bash
cd Cliso.API
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Documentación interactiva de la API: <http://127.0.0.1:8000/docs>

> `requirements-dev.txt` instala lo mismo que `requirements.txt` y además `pyright`, para comprobar el tipado estricto.

Tests del back (con el entorno virtual activado y desde `Cliso.API`; tarda unos segundos, casi todo el tiempo es el
hash de las contraseñas):

```bash
python -m unittest discover -s tests -t .
python -m pyright tests
```

> Al crear la base de datos se crea el usuario `admin` (contraseña inicial `admin`); en modo demo, además, `operator`, `operator2` y
> `viewer`; la base de datos demo se rehace en cada arranque. Una base de datos **real** creada con una versión anterior
> del esquema no se migra: se borra y se vuelve a crear.

Todos los endpoints, salvo `/auth/login` y `/health`, exigen una sesión iniciada (ver «Servicio de autenticación»): sin
ella responden 401. La documentación interactiva (`/docs`) no la exige.

### Front (`Cliso.UI`)

```bash
cd Cliso.UI
npm install
ng serve
```

La aplicación queda disponible en <http://localhost:4200/>, empieza por el inicio de sesión (`admin` / `admin`; en
modo demo, también `operator` / `operator`, `operator2` / `operator2` y `viewer` / `viewer`) y llama al API en la URL de
`Cliso.UI/src/environments/` (`http://localhost:8000`). El API debe autorizar el origen de `ng serve` (CORS): en modo demo, que es el de
`settings.json` por defecto, acepta todos; con `is_demo` a `false` hay que añadir `http://localhost:4200` a
`allowed_origins`. Para probar la aplicación completa en local también se puede usar Docker (abajo). Con la caché vacía, la primera vez el servidor de desarrollo recarga la página unas veces
mientras prepara las dependencias: conviene esperar a que termine antes de usarla. El servidor de desarrollo
trabaja sin HMR (`"hmr": false` en `angular.json`); el motivo original (con HMR Angular carga de golpe los `@defer`) ya
no existe porque no queda ninguno, pero el ajuste se mantiene.

Otros comandos: `ng build` (compilación de producción en `dist/`; los avisos de
tamaño del bundle inicial están en 7 MB, aviso, y 8 MB, error), `ng test` (tests unitarios con Karma; necesita Chrome, y para una sola
pasada sin interfaz, `ng test --watch=false --browsers=ChromeHeadless`) y `npm run lint` (ESLint, que debe dar 0 avisos).

### Con Docker (`Cliso.Docker`)

Levanta la UI y la API sin instalar Python ni Node (hace falta Docker con Compose). Desde la carpeta `Cliso.Docker`:

```bash
docker compose up --build
```

La aplicación queda en <http://localhost:8080>. La UI se compila con `ng build` y la sirve nginx, que reenvía `/api` a
la API (quitando el prefijo): el navegador solo habla con un origen y no hace falta CORS. La documentación interactiva
de la API está en <http://localhost:8080/docs>. La API también se publica en el equipo, solo en `127.0.0.1`
(<http://localhost:8000>, puerto `API_PORT`), para poder apuntar a ella desde una web local con `ng serve`; no se
puede alcanzar desde otros equipos de la red.

- **Modo simple (por defecto):** UI + API con SQLite. La base de datos y los ficheros IFC se guardan en el volumen
  `cliso-data` (`/app/data`) y el log en `cliso-logs`.
- **Modo MySQL (opcional):** UI + API + MySQL. Se copia `.env.example` a `.env`, se pone
  `CLISO_SETTINGS_FILE=settings.docker.mysql.json` y se arranca con `docker compose --profile mysql up --build`. La
  contraseña de `settings.docker.mysql.json` debe coincidir con `MYSQL_ROOT_PASSWORD` de `.env`; el usuario necesita
  permiso de `CREATE DATABASE`. Es una credencial de desarrollo local: no se usa fuera del equipo.
- La API lee su configuración del fichero que indica `CLISO_SETTINGS` (en el contenedor, `/config/settings.json`, que el
  compose monta desde `api/settings.docker.json` o `api/settings.docker.mysql.json` según `CLISO_SETTINGS_FILE`; ambos con
  `is_demo` a `true`). nginx no limita el tamaño de los ficheros IFC.
- nginx reenvía la IP real del cliente (`X-Forwarded-For`) y uvicorn arranca con `--proxy-headers`, pero solo se fía de
  esa cabecera si viene de las redes de Docker (`FORWARDED_ALLOW_IPS=172.16.0.0/12` en `docker-compose.yml`). Sin eso,
  la API vería siempre la IP de nginx y la sesión ligada a la IP y el límite de intentos de acceso no distinguirían
  a unos usuarios de otros.
- `cliso-docker.bat <acción>` (y la pestaña **Docker** del panel de Cliso) arranca o detiene solo lo que haga falta,
  por ejemplo la API con MySQL, y muestra el estado de los servicios y si las imágenes deben reconstruirse. En modo
  MySQL, la base de datos solo se publica en `127.0.0.1` (`MYSQL_PORT`).
- `docker compose down` conserva los datos; con `-v` también borra los volúmenes.

El detalle de uso está en `Cliso.Docker/README.md`.

La configuración de nginx es una plantilla (`Cliso.Release/nginx.conf.template`, la misma que usa la entrega) que `docker-compose.yml` monta en la
imagen: al arrancar, nginx sustituye `API_UPSTREAM` (por defecto `api:8000`, el servicio de este compose; si la API está en
otro equipo, su IP y puerto) y resuelve la dirección de la API en cada petición, así que la web puede arrancar sin la API.

### Sin clonar el código (`Cliso.Release`)

Para ejecutar Cliso en cualquier equipo con Docker (Compose 2.23.1 o superior) sin el código ni compilar nada. Bastan los
tres ficheros de `Cliso.Release` en una carpeta (`docker-compose.yml`, `nginx.conf.template` y `cliso.env.example`, este
último copiado a `cliso.env`); después:

```
docker compose --env-file cliso.env up -d
```

Docker descarga `ghcr.io/aaron-b-d/cliso-api` y `cliso-ui` (la versión sale de `CLISO_VERSION`, por defecto `latest`) y
la aplicación queda en <http://localhost:8080>. Los roles (web, API, MySQL) se eligen con `COMPOSE_PROFILES` en `cliso.env`,
como en la instalación con `.tar` de abajo. La guía completa (modos, variables, comandos y problemas frecuentes) está en
`Cliso.Release/README.md`.

Las imágenes las publica el workflow `.github/workflows/docker.yml` al subir un tag de versión (`git tag v1.0.0` y
`git push origin v1.0.0`): construye la API y la UI con los Dockerfile de `Cliso.Docker` para `linux/amd64` y `linux/arm64` y
las sube a ghcr.io con la etiqueta de la versión y `latest` (un prerrelease como `v1.1.0-rc1` no mueve `latest`). Los paquetes
deben ser públicos para poder descargarlos sin iniciar sesión.

### Instalación con imágenes (Release, `Cliso.Installer`)

Para instalar Cliso en otros equipos sin el código ni internet. `Cliso.Installer\build-release.bat [versión]` construye
las imágenes con `Cliso.Docker` y genera la carpeta `Cliso.Installer\Release\` (no se sube a git) con una imagen por rol
(`cliso-ui.tar`, `cliso-api.tar` y `cliso-db.tar`, esta última la de MySQL oficial), `docker-compose.yml`,
`nginx.conf.template`, `cliso.env.example`, `install.bat`, `install.sh`, `version.env` y `manifest.json`. Se copia la
carpeta al equipo de destino (con Docker Compose 2.23.1 o superior) y se ejecuta `install.bat` (Windows) o
`sh install.sh` (Linux), que carga las imágenes, genera `cliso.env` y arranca lo que toque. Los roles (web, API, base de
datos) pueden ir en el mismo equipo o en equipos distintos:

| Caso | Orden |
|---|---|
| Todo en un equipo | `install.bat todo-sqlite` o `install.bat todo-mysql` |
| Web y API separadas (SQLite) | `install.bat api-sqlite --bind IP-API --web IP-WEB` y `install.bat web --api IP-API:8000` |
| Web, API (MySQL) y base de datos separadas | `install.bat db --bind IP-DB`, `install.bat api-mysql --bind IP-API --web IP-WEB --mysql IP-DB --password CONTRASEÑA` y `install.bat web --api IP-API:8000` |

Sin `--real` la base de datos es la demo (se rehace en cada arranque); con ella, la real, que se conserva.
`run-release.bat <acción>` (y el panel de Cliso) controla en local los servicios del Release con valores de desarrollo.
Limitaciones: las imágenes de los `.tar` son de una sola arquitectura de CPU (la del equipo que las genera; las de ghcr.io
sí son multiarquitectura) y la comunicación entre
equipos va en HTTP sin cifrar. Los pasos detallados están en
[`Documentation/Deploy/[Guía] Cliso - Instalación rápida de imágenes.md`](<Documentation/Deploy/[Guía] Cliso - Instalación rápida de imágenes.md>).

## Configuración y modo demo

Al arrancar, `StartupParametersManager.load()` lee `Cliso.API/settings.json` (o el fichero indicado en la variable de
entorno `CLISO_SETTINGS`) y devuelve los `StartupParameters`. Si el fichero no existe se usan los valores por defecto;
las claves que faltan toman su valor por defecto y las desconocidas se ignoran. Son solo los parámetros imprescindibles
para arrancar (abrir la base de datos, escribir el log y decidir qué webs pueden llamar a la API y cómo se envía la
cookie de la sesión); el resto de la
configuración (idioma, carpeta de los modelos BIM...) vive en la tabla `application_parameter`. Como el CORS se
configura al crear la aplicación, antes del `lifespan`, `AppStartupConfigurator.register_cors()` (en
`app/app_startup_configurator.py`) lee estos parámetros por su cuenta y registra el middleware; el `lifespan` los
vuelve a leer para elegir los adaptadores y configurar el log (ver «Log»).

```json
{
	"is_demo": true,
	"database_provider": "sqlite",
	"sqlite_directory": "data",
	"log_file_path": "logs/cliso.log",
	"log_level": "info",
	"mysql_host": "localhost",
	"mysql_port": 3306,
	"mysql_user": "",
	"mysql_password": "",
	"mysql_database": "cliso",
	"allowed_origins": [],
	"session_cookie_same_site": "lax",
	"health_cache_seconds": 10,
	"health_database_timeout_seconds": 2,
	"health_database_slow_milliseconds": 1000,
	"health_min_free_disk_megabytes": 500
}
```

| Clave | Descripción | Por defecto |
|---|---|---|
| `is_demo` | `true`: se usa una base de datos demo, `cliso-demo`, con cualquier proveedor, que se borra y se rehace en cada arranque de la API. `false`: la base de datos real. | `true` |
| `database_provider` | Proveedor de base de datos: `sqlite` (un fichero local, sin servidor) o `mysql` (en un servidor). | `sqlite` |
| `sqlite_directory` | Carpeta de los ficheros SQLite (relativa a `Cliso.API` si no es absoluta). Se crea si no existe. | `data` |
| `log_file_path` | Fichero de log (relativo a `Cliso.API` si no es absoluto). Se crea la carpeta si no existe. | `logs/cliso.log` |
| `log_level` | Nivel mínimo de los mensajes que se escriben en el log: `debug`, `info`, `warning` o `error`. Los de un nivel menos grave se descartan. Otro valor detiene el arranque. | `info` |
| `mysql_host`, `mysql_port`, `mysql_user`, `mysql_password`, `mysql_database` | Conexión a MySQL (solo con `database_provider` a `mysql`). | `localhost`, `3306`, vacío, vacío, `cliso` |
| `allowed_origins` | Lista de orígenes completos (`http://host:puerto`) de las webs que pueden llamar a la API desde el navegador (CORS). Con `is_demo` a `true` se aceptan todos y se ignora. Con la lista vacía no se autoriza ninguno, que es lo correcto cuando la web se sirve desde el mismo origen (como detrás de nginx). Debe ser una lista de textos. El CORS se registra con credenciales, para que el navegador envíe y guarde la cookie de la sesión. | `[]` |
| `session_cookie_same_site` | Política `SameSite` de la cookie de la sesión: `lax` (web y API en el mismo sitio), `strict` o `none` (web y API en dominios distintos; exige https y la cookie va siempre `Secure`). Otro valor detiene el arranque. | `lax` |
| `health_cache_seconds` | Segundos que se reutiliza el resultado de la comprobación de salud (`GET /health`) antes de repetirla. Mínimo 1; un valor menor detiene el arranque. | `10` |
| `health_database_timeout_seconds` | Segundos que puede tardar la base de datos en responder a la comprobación antes de darla por inaccesible. Mínimo 1. | `2` |
| `health_database_slow_milliseconds` | Milisegundos a partir de los cuales la base de datos se considera lenta. Mínimo 1. | `1000` |
| `health_min_free_disk_megabytes` | Megabytes libres mínimos en la unidad de la carpeta de modelos BIM; por debajo, la comprobación avisa de poco espacio. Mínimo 1. | `500` |

Los umbrales `health_*` están en el fichero de arranque y no en la tabla `application_parameter` (excepción acordada):
la comprobación de salud no puede depender de la base de datos que vigila, porque si cae no podría leerlos, y los
umbrales dependen de la máquina que aloja la API, no del negocio.

El nombre de la base de datos depende del modo: en modo demo es `cliso-demo` con cualquier proveedor (en SQLite, el
fichero `<sqlite_directory>/cliso-demo.db`); en modo real es `cliso` (fichero `cliso.db`) en SQLite y `mysql_database`
en MySQL.

En modo demo el `DatabaseInitializer` borra la base de datos `cliso-demo` si existe y la crea de nuevo en cada
arranque, con los valores por defecto y los datos de `DemoData`: cada sesión de pruebas empieza limpia, sin esperar a
otro día ni gestionar versiones del esquema. Es la única base de datos que el arranque borra (además de la que acaba de
crear si falla su carga inicial); en modo real una base de datos existente se usa tal cual. Los ficheros IFC de la
carpeta de modelos no se borran.

### Adaptadores de base de datos

Los contratos (clases abstractas, sufijo `Base`) están en la raíz de `app/adapters/outbound/persistence/` y sus
implementaciones en las subcarpetas `sqlite/` y `mysql/`: `DatabaseAdapterBase`, `DatabaseConnectionBase` (su cursor es
un `DatabaseCursorBase` que devuelve filas `DatabaseRowBase`, de modo que los repositorios no dependen de `sqlite3` ni
de `pymysql`) y `DatabaseConnectionProviderBase` (que solo sabe entregar conexiones con `connect()`). Los adaptadores implementan
`DatabaseAdapterBase`, que es además un proveedor de conexiones. Los repositorios solo reciben el proveedor (lo
mínimo que necesitan: no pueden borrar ni crear la base de datos). Cada método del repositorio es autosuficiente y
se lee de arriba abajo: pide la conexión, ejecuta su sentencia SQL escrita a mano, cierra la conexión en un
`finally` y traduce los fallos del motor a `PersistenceError`. Es verboso a propósito: cualquiera que empiece con
Python debe poder entenderlo sin conocer nada avanzado. Un pool de conexiones, si hace falta, irá en el proveedor,
sin tocar los repositorios.

Cada operación hace una sola cosa y, si no puede hacerla, **lanza una excepción**
(`app/adapters/outbound/persistence/exceptions/`) en lugar de continuar a medias:

| Operación | `SQLiteAdapter` | `MySQLAdapter` |
|---|---|---|
| `exists()` | ¿Existe el fichero? | ¿Existe la base de datos en el servidor? |
| `delete()` | Borra el fichero. | `DROP DATABASE` (irreversible). |
| `create()` | Crea el fichero (y su carpeta) con las tablas vacías. | `CREATE DATABASE` y sus tablas. Si falla, borra lo creado. |
| `load_basic_data()` | Carga los datos básicos (`sqlite_basic_data.sql`: los parámetros de la aplicación). | Carga los datos básicos (`mysql_basic_data.sql`: los parámetros de la aplicación). |
| `connect(timeout_seconds=None)` | Abre una conexión `sqlite3`. El tiempo máximo, si se da, es lo que espera si el fichero está bloqueado. | Abre una conexión `pymysql`. El tiempo máximo, si se da, limita abrirla y lo que tarda cada consulta (lectura y escritura). |

Excepciones: `DatabaseNotFoundError` (la base de datos no existe), `DatabaseAlreadyExistsError` (ya existe al crearla)
y `DatabaseOperationError` (falla el motor: conexión, SQL, permisos). Las cargas son atómicas: si fallan no se
inserta nada.

### Inicializador de la base de datos

Al arrancar (en el `lifespan` de `main.py`), se crea el adaptador y los repositorios según el proveedor y el modo de
los parámetros de arranque, y se llama a `DatabaseInitializer` (`app/initializer/`):

- En modo **real**, si la base de datos **ya existe**, no se toca nunca. En modo **demo** se borra y se rehace de cero en
  cada arranque, para que empiece siempre limpia.
- Si **no existe** (o es la demo), la crea con sus tablas y carga siempre los datos básicos: los parámetros de la aplicación (desde
  los `.sql`) y el usuario `admin` (con rol `ADMIN` y contraseña inicial `admin`, cámbiala), que se guarda desde
  Python con el repositorio porque su contraseña va hasheada. En modo demo carga además los datos de `DemoData` y
  `DemoVisualizationData`, que son objetos de dominio (`BIMModel`, `User` y `Visualization`) guardados con los
  repositorios de la API, sin ficheros ni sentencias SQL aparte: cuatro modelos (con su fichero IFC, que se copia desde
  `app/initializer/demo_models/` a la carpeta de modelos del parámetro `BIM_MODELS_DIRECTORY`, con nombre fijo: casa de
  muestra, edificio dúplex, Digital Hub y centro de bienestar Sama), tres usuarios, `operator` y `operator2` (rol
  `OPERATOR`) y `viewer` (rol `VIEWER`), cuya contraseña es su propio nick, y veintitrés visualizaciones repartidas entre
  `admin` y los dos operadores (cada modelo tiene al menos tres; unas públicas y otras privadas, con marcadores libres y
  anclados, multilíneas (recorridos, rutas, instalaciones, alguna oculta tras el modelo) y las distintas opciones de aspecto y
  comportamiento, para probar el editor y el visor). Los anclajes y
  las coordenadas de los marcadores demo (y los puntos de las multilíneas, que reutilizan coordenadas de esos marcadores) dependen de los identificadores de los elementos de esos IFC: si se cambia
  un fichero, hay que revisarlos. Estos usuarios iniciales no pasan por las reglas de contraseña del servicio.
- Si algo falla después de crearla, **la borra**, para no dejar una base de datos a medias que el siguiente arranque
  daría por buena. Aparte de la demo, que se rehace a propósito, el arranque solo borra una base de datos que acaba de
  crear él mismo.

Cualquier error de base de datos
detiene el arranque. La carpeta `data/` (ficheros SQLite) no se versiona.

### Parámetros de la aplicación

Los parámetros de la tabla `application_parameter` los sirve `ApplicationParameterService` (puerto de entrada
`ApplicationParameterServiceBase`) con `ApplicationParameterRepositoryBase` (`SQLiteApplicationParameterRepository` y
`MySQLApplicationParameterRepository`). Cada parámetro es un objeto de dominio `ApplicationParameter` (y un
`ApplicationParameterDto` en la API) con su tipo (enumerado `ApplicationParameterType`) y sus valores por defecto y
actual. La API no envía nombres ni descripciones: los pone el front en cada idioma. Al arrancar, `main.py` lee de aquí
el idioma, la carpeta de los modelos BIM y el tiempo de caducidad de la sesión; el intervalo de refresco de los
modelos (`BIM_MODELS_REFRESH_INTERVAL`, en milisegundos) es para el front, y el tamaño máximo del fichero de un modelo
(`BIM_MODEL_MAX_FILE_SIZE_MEGABYTES`, en megabytes) lo lee `BIMModelService` en cada subida. Los endpoints exigen sesión; consultarlos
no exige ningún permiso (los lee el arranque, sin sesión, y los ve cualquier usuario con sesión) y modificarlos exige el
permiso `APPLICATION_PARAMETERS_EDIT`, que solo tiene `ADMIN`.

| Endpoint | Qué hace | Respuestas |
|---|---|---|
| `GET /application-parameters` | Lista todos los parámetros (`ApplicationParametersDto`). | 200 |
| `GET /application-parameters/{parameter_type}` | Devuelve un parámetro por su tipo (`LANGUAGE`, `BIM_MODELS_DIRECTORY`, `SESSION_TIMEOUT_MILLISECONDS`, `BIM_MODELS_REFRESH_INTERVAL`, `BIM_MODEL_MAX_FILE_SIZE_MEGABYTES`). | 200, 400 si el tipo no es válido, 404 si no existe |
| `PUT /application-parameters/{parameter_type}` | Modifica el valor actual de un parámetro (`ApplicationParameterModificationDto`, solo `value`; el tipo va en la ruta) y devuelve el parámetro ya modificado. El valor por defecto no cambia nunca. | 200, 400 si el valor no es válido para ese parámetro o el tipo o el cuerpo no son válidos, 401, 403 si el rol no puede modificarlos, 404 si no existe |

```json
{
	"type": "LANGUAGE",
	"default_value": "es-ES",
	"value": "es-ES"
}
```

Cada respuesta lleva `default_value`, así que el front puede restaurar un parámetro enviando ese valor en un `PUT`.

**Validación del valor** (`ApplicationParameterValidationError` → 400): `ApplicationParameterService` decide con un
`match` sobre el tipo y un método privado por parámetro, que apoyan en las comprobaciones comunes de
`ApplicationParameterUtils` (`app/utils/`):

| Parámetro | Valor válido |
|---|---|
| `LANGUAGE` | Un código de idioma con la forma `xx-XX` (por ejemplo, `es-ES`). |
| `BIM_MODELS_DIRECTORY` | Un texto que no esté vacío ni en blanco y no empiece ni acabe con espacios. No se comprueba que la carpeta exista y el mensaje de error no repite el valor, para no usar la API para averiguar las carpetas del servidor. |
| `BIM_MODELS_REFRESH_INTERVAL` | Un número entero escrito solo con dígitos, entre `5000` (5 segundos, para no saturar la API) y `86400000` (1 día; el navegador no admite temporizadores de más de unos 24 días). |
| `SESSION_TIMEOUT_MILLISECONDS` | Un número entero mayor que cero, escrito solo con dígitos, de `31536000000` (1 año) como máximo. |
| `BIM_MODEL_MAX_FILE_SIZE_MEGABYTES` | Un número entero escrito solo con dígitos, entre `1` y `102400` (100 GB, diez veces el valor por defecto de `10240`, es decir, 10 GB). Es el tamaño máximo del fichero IFC de un modelo, en megabytes (1 MB = 1024 × 1024 bytes). |

Para añadir un parámetro nuevo: un valor en `ApplicationParameterType`, una fila en los dos ficheros de datos básicos
(`sqlite_basic_data.sql` y `mysql_basic_data.sql`) y su regla de validación en el servicio.

Límite conocido: `main.py` lee el idioma, la carpeta de los modelos BIM y el tiempo de caducidad solo al arrancar, así
que un cambio hecho con el `PUT` queda guardado, pero la API no lo aplica hasta que se reinicia. El tamaño máximo del
fichero de un modelo no tiene este límite: se lee en cada subida, así que un cambio vale desde la siguiente. Como los
datos básicos solo se cargan al crear la base de datos, una base de datos real creada antes de añadir un parámetro no lo
tiene (ver la nota de «Puesta en marcha»).

### Servicios y errores

Cada router recibe solo el servicio (o servicios) que necesita, por constructor: no hay ningún proveedor global del
que cualquiera pueda pedir cualquier servicio. Los servicios usan el repositorio que les haya dado `main.py`. Los
routers protegidos reciben además el servicio de autenticación, y `AuthRouter` el servicio de permisos (para informar al cliente de los permisos de su sesión) y la política `SameSite` de la cookie. Los servicios cuyas operaciones exigen un permiso reciben el servicio de permisos.

Los repositorios
traducen cualquier fallo de la base de datos a `PersistenceError` (`app/application/exceptions/`), que no depende de la
tecnología. Los routers no capturan errores: las excepciones se escapan y las traducen a HTTP los handlers de
`ExceptionHandlers` (`adapters/inbound/rest`), que se registran por bloques de código de respuesta en
`AppStartupConfigurator.register_exception_handlers()`: las de «no encontrado» (`BIMModelNotFoundError`, `BIMModelContentNotFoundError`,
`UserNotFoundError`, `VisualizationNotFoundError`, `ApplicationParameterNotFoundError`) → 404; los datos no válidos
(`ApplicationParameterValidationError`, `BIMModelValidationError`, `UserValidationError`, `VisualizationValidationError`) → 400, y `UserPasswordValidationError` → 400
también, con los códigos de los requisitos que falla; los errores de validación de FastAPI y Pydantic
(`RequestValidationError`: cuerpo, ruta o parámetros no válidos) → 400 con el mismo formato `{"detail": "..."}`, en
español, que nombra los campos sin repetir los valores recibidos (la API no responde 422); `BIMModelContentTooLargeError` → 413; `AuthInvalidCredentialsError` y `AuthSessionNotValidError` → 401;
`PermissionDeniedError`, `UserProtectedError` y `UserSelfDeletionError` → 403; `UserAlreadyExistsError` → 409; `AuthTooManyAttemptsError` → 429; y `PersistenceError` y `FileStorageError` → 500 (se
registra en el log y al cliente no se le da el detalle). Cualquier otra excepción no prevista también responde 500 y
se registra en el log.
Un endpoint nuevo no necesita `try/except`; si aparece una excepción nueva, se
añade una línea en `register_exception_handlers()` de `AppStartupConfigurator`.

### Servicio de estado del servidor

`GET /health` es público (no exige sesión) y responde siempre 200 con `{ "code": "..." }`; el front lo traduce a un
mensaje en cada idioma. `ServerHealthService` (puerto `ServerHealthServiceBase`) usa el puerto de salida
`ServerHealthProbeBase`, que implementa `LocalServerHealthProbe` (`measure_database_milliseconds()`, un `SELECT 1` con la
conexión limitada a `health_database_timeout_seconds` para que una base de datos que no contesta no deje colgada la
comprobación, y
`get_free_disk_megabytes()`, con `shutil.disk_usage` sobre la carpeta de modelos BIM). Los códigos (`ServerHealthCode`),
por orden de comprobación:

| Código | Cuándo |
|---|---|
| `DATABASE_UNREACHABLE` | La base de datos falla o tarda más de `health_database_timeout_seconds`. |
| `DATABASE_SLOW` | Responde, pero tarda más de `health_database_slow_milliseconds`. |
| `LOW_DISK_SPACE` | Quedan menos de `health_min_free_disk_megabytes` MB libres. Si no se puede medir el disco, solo se anota en el log. |
| `OK` | Todo en orden. |

La comprobación es ligera y no se puede usar para tumbar la API a base de peticiones: el resultado se guarda
`health_cache_seconds` segundos en memoria y solo se hace una comprobación a la vez; las peticiones que llegan mientras
tanto no esperan y reciben el último código (o `DATABASE_UNREACHABLE` si la que está en curso ya ha superado el
tiempo de espera). El código solo se anota en el log cuando cambia.

### Servicio de autenticación

`AuthService` (implementa el puerto `AuthServiceBase`) usa `UserRepositoryBase` (con `get_by_nick`, que solo devuelve
usuarios activos) y `PasswordUtils` para comprobar la contraseña. Lo crea `main.py` con el tiempo de caducidad
(`SESSION_TIMEOUT_MILLISECONDS`) y se lo entrega a `AuthRouter` y a los routers protegidos.

| Endpoint | Qué hace | Respuestas |
|---|---|---|
| `POST /auth/login` | Inicia sesión con `LoginDto` (`nick`, `password`), pone la cookie `cliso_session` y devuelve `SessionDto` (`user_id`, `nick`, `role` y `permissions`, la lista de permisos de su rol; nunca el token). | 200, 401 si el nick o la contraseña no son correctos, 429 si ya ha fallado demasiadas veces |
| `POST /auth/logout` | Cierra la sesión y borra la cookie. Si no había sesión, responde igual. | 204 |
| `GET /auth/me` | Devuelve la sesión actual, con sus permisos (el front lo usa al recargar la página). | 200, 401 |

Los routers de usuarios, modelos BIM, visualizaciones y parámetros de la aplicación aplican `SessionDependency` a todos sus
endpoints: sin cookie, con un token desconocido, con la sesión caducada o desde otra IP, responden 401 sin llegar al
endpoint. La documentación interactiva (`/docs`) y `/auth/login` no la exigen.

Reglas:

- **Token y cookie:** el token es aleatorio (`secrets.token_urlsafe(32)`) y viaja en la cookie `cliso_session`,
  `HttpOnly` (el JavaScript del navegador no puede leerla), con `path=/` y sin fecha de caducidad (dura hasta que se
  cierra el navegador; la caducidad por inactividad la controla la API). Va marcada `Secure` cuando la API se sirve
  por https o cuando `session_cookie_same_site` es `none`; su `SameSite` es el que indica ese parámetro (`lax` por defecto).
- **Sesión en memoria:** un diccionario `token → Session` protegido con un `Lock`, porque los endpoints se ejecutan en
  hilos. No se guarda en la base de datos.
- **Caducidad por inactividad:** cada petición con sesión válida renueva `last_access_date`; si pasa más de
  `SESSION_TIMEOUT_MILLISECONDS` sin peticiones, la sesión se borra y responde 401. Una dependencia creada con
  `renew=False` no renueva, para peticiones que el front repita sin que el usuario haga nada.
- **Varias sesiones y ligadas a la IP:** un usuario puede tener varias sesiones a la vez (por ejemplo, desde equipos
  distintos). Cada una queda ligada a la IP de la conexión (`request.client.host`, sin leer `X-Forwarded-For`): el
  token no sirve desde otra IP, aunque no cierra la sesión.
- **Cierre de sesiones:** al borrar un usuario o cambiarle el rol se cierran sus sesiones abiertas, para que no
  sigan con un rol antiguo.
- **Seguridad del login:** el nick se normaliza (sin espacios y en minúsculas) y, si no existe, se verifica la
  contraseña contra un hash falso para que la respuesta y el tiempo no delaten qué nicks existen. Cinco fallos en 15
  minutos por IP y nick bloquean ese intento con un 429; un login correcto pone el contador a cero.

Decisiones de diseño (para la memoria):

- **No es un Digest real.** La tarjeta pedía un Digest «u otro similar» con un token reutilizable, pero el Digest
  HTTP exige que el servidor conozca la contraseña (o un hash propio del esquema) y aquí se guarda con `scrypt`. Se
  ha preferido un inicio de sesión con nick y contraseña, una sesión en memoria y un token en cookie `HttpOnly`.
- **Límites conocidos:** al reiniciar la API se pierden las sesiones y los contadores de intentos, y no funciona con
  varios procesos (`--workers`) porque cada uno tendría su memoria; la sesión está ligada a la IP, así que un cambio de
  red obliga a iniciar sesión otra vez.
- **Alojar la web y la API en sitios distintos:** hace falta `session_cookie_same_site` a `none`, https, el origen de
  la web en `allowed_origins`, la URL completa de la API en el `Environment.API_URL` del front y, si hay un proxy
  delante, que uvicorn se fíe de él (`FORWARDED_ALLOW_IPS`) para ver la IP real del cliente.

### Servicio de permisos

`PermissionService` (implementa el puerto `PermissionServiceBase`) guarda la matriz que dice qué permisos
(`Permission`) tiene cada rol (`UserRole`) y solo sabe de roles. Lo crea `main.py` y se lo entrega a los servicios
de usuarios, modelos BIM, visualizaciones y parámetros de la aplicación, y a `AuthRouter`, que informa al cliente de
los permisos de su sesión. Tiene tres operaciones: `has(session, permiso)` (sí o no), `check(session, permiso)` (lanza
`PermissionDeniedError` → 403 si el rol no lo tiene) y `get_permissions(rol)`.

| Permiso | `ADMIN` | `OPERATOR` | `VIEWER` | Qué permite |
|---|---|---|---|---|
| `USERS_MANAGE` | Sí | No | No | Consultar, crear, modificar y borrar usuarios. |
| `APPLICATION_PARAMETERS_EDIT` | Sí | No | No | Modificar los parámetros de la aplicación. |
| `BIM_MODELS_READ` | Sí | Sí | Sí | Consultar los modelos BIM y descargar sus ficheros. |
| `BIM_MODELS_EDIT` | Sí | Sí | No | Crear y modificar modelos BIM y subir sus ficheros. |
| `BIM_MODELS_DELETE` | Sí | No | No | Borrar modelos BIM. |
| `VISUALIZATIONS_VIEW_ANY` | Sí | No | No | Ver las visualizaciones privadas de otros usuarios. |
| `VISUALIZATIONS_CREATE` | Sí | Sí | No | Crear visualizaciones. |
| `VISUALIZATIONS_EDIT_OWN` | Sí | Sí | No | Modificar las visualizaciones propias. |
| `VISUALIZATIONS_EDIT_ANY` | Sí | No | No | Modificar las visualizaciones de otros usuarios. |
| `VISUALIZATIONS_DELETE_OWN` | Sí | Sí | No | Borrar las visualizaciones propias. |
| `VISUALIZATIONS_DELETE_ANY` | Sí | No | No | Borrar las visualizaciones de otros usuarios. |

Reglas:

- **Quién comprueba el permiso:** el router entrega la `Session` (`Depends(require_session)` como parámetro del
  endpoint) al servicio de la operación, y es este quien llama a `PermissionService.check`. Un endpoint nuevo que no
  pase por el servicio de permisos queda abierto a todos los roles: nada lo comprueba por él.
- **Lo que depende del dato:** el servicio de permisos no sabe de datos. Por ejemplo, si una visualización es del
  usuario lo decide `VisualizationService`, que elige el permiso que toca (`..._OWN` o `..._ANY`).
- **Consultar parámetros de la aplicación:** no lleva permiso, porque los lee el arranque, sin sesión, y los ve
  cualquier usuario con sesión.
- **Lado cliente:** el front usa la lista `permissions` de la sesión solo para decidir qué opciones muestra; la API
  los exige igualmente en cada operación.

### Servicio de usuarios

`UserService` (implementa el puerto `UserServiceBase`) usa el puerto de salida `UserRepositoryBase`
(`SQLiteUserRepository` y `MySQLUserRepository`, con SQL escrito a mano), `PasswordUtils` (`app/utils/`) y el servicio
de autenticación, para cerrar las sesiones de un usuario al borrarlo o cambiarle el rol.
`main.py` entrega el servicio a `UserRouter.create(service, auth_service)`. El servicio trabaja con objetos de dominio
`User`; `UserMapper` los convierte en `UserDto`, que nunca lleva la contraseña. Todos los endpoints exigen sesión y actúan en nombre de su usuario: el servicio exige el
permiso `USERS_MANAGE` (solo `ADMIN`) y responde 403 si el rol no lo tiene.

| Endpoint | Qué hace | Respuestas |
|---|---|---|
| `GET /users` | Lista los usuarios activos (`UserDto`: `id`, `nick`, `name`, `surname`, `role`, `active`). | 200, 403 |
| `GET /users/{id}` | Devuelve un usuario activo. | 200, 403, 404 (también si está desactivado) |
| `POST /users` | Crea un usuario (`UserCreationDto`: `nick`, `name`, `surname`, `role`, `password` en texto plano). | 201, 400, 403, 409 si el nick ya existe |
| `PUT /users/{id}` | Modifica `name`, `surname` y `role`, y opcionalmente `password` (`UserModificationDto`; el `nick` debe ser el que ya tiene). Sin `password`, conserva la suya. | 200, 400, 403, 404 |
| `DELETE /users/{id}?force=false` | Borrado lógico (`active = 0`): se conservan los datos y las visualizaciones. Con `force=true` se borran de verdad el usuario y sus visualizaciones. | 204, 403 si es `admin`, si es el propio usuario de la sesión o si el rol no puede gestionar usuarios, 404 |

Reglas:

- **Datos:** el `nick`, el nombre y los apellidos no pueden estar vacíos ni superar 50, 100 y 150 caracteres
  (`UserValidationError` → 400). El nick se guarda sin espacios sobrantes y siempre en minúsculas, y no se puede
  cambiar: un `PUT` con otro nick responde 400.
- **Contraseña:** como mínimo 8 caracteres, con una mayúscula, una minúscula, un número y un símbolo. Se valida en el
  servidor, al crear y al modificar, y se guarda hasheada con `scrypt` y una sal aleatoria (`PasswordUtils`). Si no
  cumple, la respuesta 400 incluye los códigos de los requisitos incumplidos (`PasswordRequirement`), para que el
  front muestre el texto en cada idioma:

  ```json
  {
  	"detail": "La contraseña no cumple los requisitos: MIN_LENGTH, UPPERCASE",
  	"requirements": ["MIN_LENGTH", "UPPERCASE"]
  }
  ```

- **Usuario `admin`:** es el único punto de entrada garantizado, así que está protegido (`UserService.PROTECTED_NICK`):
  no se puede borrar, ni lógica ni físicamente, ni cambiarle el rol (`UserProtectedError` → 403). Sí se pueden
  cambiar su nombre, sus apellidos y su contraseña.
- **Borrado:** la aplicación web solo hará borrado lógico. Un usuario desactivado no se puede recuperar desde la
  aplicación (habría que contactar con el técnico); `force=true` queda para uso excepcional directo sobre la API.
- **Sesiones:** borrar un usuario o cambiarle el rol cierra sus sesiones abiertas. Un usuario desactivado no puede
  entrar (la búsqueda por nick solo devuelve usuarios activos).
- **Autoborrado:** un usuario no puede borrarse a sí mismo, ni lógica ni físicamente (`UserSelfDeletionError` → 403).

### Servicio de modelos BIM

`BIMModelService` (implementa el puerto `BIMModelServiceBase`) usa dos puertos de salida: `BIMModelRepositoryBase`
(los datos básicos, con `SQLiteBIMModelRepository` y `MySQLBIMModelRepository`, con SQL escrito a mano y sus propias constantes de columnas) y
`BIMModelFileStorageBase` (el fichero IFC, con `LocalBIMModelFileStorage`, que lo guarda en la carpeta del parámetro `BIM_MODELS_DIRECTORY`). El servicio devuelve `BIMModelWrapper`, es decir,
el modelo con el tamaño de su fichero (`file_size`).
`main.py` los crea y entrega el servicio a `BIMModelRouter.create(service, auth_service)`. Todos los endpoints exigen
sesión y actúan en nombre de su usuario: consultar modelos y descargar ficheros exige `BIM_MODELS_READ`; crearlos,
modificarlos y subir ficheros, `BIM_MODELS_EDIT`; y borrarlos, `BIM_MODELS_DELETE`. Si el rol no lo tiene, responde 403.

| Endpoint | Qué hace | Respuestas |
|---|---|---|
| `GET /bim-models` | Lista los modelos activos (`BIMModelDto`, con `file_size`). | 200, 403 |
| `GET /bim-models/{id}` | Devuelve un modelo activo. | 200, 403, 404 |
| `POST /bim-models` | Añade un modelo con sus datos básicos (`name`, `description`, `observations`). `id`, `file_name` y `creation_date` los asigna el sistema. | 201, 400 si el nombre está vacío o supera 200 caracteres, 403 |
| `PUT /bim-models/{id}` | Modifica `name`, `description` y `observations`; no toca el fichero. | 200, 400, 403, 404 |
| `PUT /bim-models/{id}/content?file_name=x.ifc` | Sube el fichero IFC como cuerpo binario (`application/octet-stream`), recibido por trozos. Si ya había fichero, lo sustituye. El tamaño no puede superar el parámetro `BIM_MODEL_MAX_FILE_SIZE_MEGABYTES` (10 GB por defecto). | 200, 400 si el nombre no acaba en `.ifc` o lleva ruta, 403, 404, 413 si el fichero supera el tamaño máximo |
| `GET /bim-models/{id}/content` | Descarga el fichero IFC por trozos, con su nombre original. | 200, 403, 404 si no existe el modelo o no tiene fichero |
| `DELETE /bim-models/{id}?force=false` | Borrado lógico (`active = 0`): se conservan datos, visualizaciones y fichero. Con `force=true` se borran de verdad el modelo, sus visualizaciones y su fichero. | 204, 403, 404 |

Notas de diseño:

- Los `id` de la URL deben estar entre 1 y 2^63-1 (el rango de un `BIGINT`); fuera de ese rango la API responde 400.
- **Tamaño máximo del fichero:** `BIMModelService` lee el parámetro `BIM_MODEL_MAX_FILE_SIZE_MEGABYTES` en cada subida,
  lo pasa a bytes y se lo da al almacenamiento, que no conoce los parámetros. Si el fichero lo supera, se aborta la
  subida, se borra el temporal (el fichero anterior se conserva) y la API responde 413. Una subida cortada también
  limpia su fichero parcial.
- El fichero se guarda con el nombre aleatorio único del modelo (`stored_file_name`, del tipo `<uuid>.ifc`): el nombre
  que envía el cliente solo se anota en `file_name`, así que nunca decide dónde se escribe en disco. El almacenamiento
  (`BIMModelFileStorageBase`) identifica cada fichero por ese nombre, no por el `id` del modelo. Se escribe primero en un `.tmp` y solo cuando está completo sustituye al anterior, de modo
  que una subida interrumpida no estropea el fichero que ya había.
- Un modelo recién creado tiene `file_name` vacío hasta que se sube su fichero.
- Con `force=true` se borra primero la base de datos (modelo y visualizaciones, en una sola transacción) y después el
  fichero. Los modelos borrados lógicamente solo se pueden purgar con `force=true`.
- La conexión MySQL usa la opción `FOUND_ROWS`, para que `rowcount` cuente las filas que cumplen el `WHERE` aunque el
  `UPDATE` no cambie nada (como en SQLite); sin ella, volver a subir un fichero con el mismo nombre daría un 404 falso.

### Servicio de visualizaciones

`VisualizationService` (implementa el puerto `VisualizationServiceBase`) usa dos puertos de salida:
`VisualizationRepositoryBase` (`SQLiteVisualizationRepository` y `MySQLVisualizationRepository`, con SQL escrito a
mano) y `BIMModelRepositoryBase` (para comprobar que existe el modelo de una visualización nueva), además del servicio de permisos. `main.py` entrega el
servicio a `VisualizationRouter.create(service, auth_service)`. Todos los endpoints exigen una sesión válida
(`SessionDependency`, como el resto de routers) y el servicio actúa en nombre de su usuario. El servicio trabaja con
objetos de dominio `Visualization`; `VisualizationMapper` y `VisualizationPieceMapper` los convierten en
`VisualizationDto` y el DTO de cada tipo de pieza (`BIMModelVisualizationMarkerPieceDto` o
`BIMModelVisualizationPolylinePieceDto`).

| Endpoint | Qué hace | Respuestas |
|---|---|---|
| `GET /visualizations?bim_model_id=N&depth=0` | Lista las visualizaciones activas que puede ver el usuario, todas o solo las del modelo `N`. | 200, 400 si `depth` o `bim_model_id` no son válidos, 401 |
| `GET /visualizations/{id}?depth=0` | Devuelve una visualización activa que el usuario pueda ver. | 200, 401, 404 (también si no puede verla) |
| `POST /visualizations` | Crea una visualización (`bim_model_id`, `name`, `description`, `observations`, `is_public` y, opcionalmente, `pieces`). `id`, `user_id` y el `id` de cada pieza los asigna el sistema; el propietario es el usuario de la sesión. | 201, 400 si el nombre no es válido o una coordenada no es finita, 401, 403 si es `VIEWER`, 404 si no existe el modelo |
| `PUT /visualizations/{id}` | Modifica `name`, `description`, `observations`, `is_public` y `pieces`. El propietario no cambia y `bim_model_id` debe ser el que ya tiene. | 200, 400 si el nombre no es válido, una coordenada no es finita o `bim_model_id` es otro, 401, 403 si no es suya y su rol no puede modificar las de otros, o es `VIEWER`, 404 |
| `DELETE /visualizations/{id}?force=false` | Borrado lógico (`active = 0`). Con `force=true` se borran de verdad la visualización y sus piezas. | 204, 401, 403 si no es suya y su rol no puede borrar las de otros, o es `VIEWER`, 404 |

Notas de diseño:

- **`depth`:** con `0` (por defecto) la visualización se recupera sin piezas y `pieces` vale `null`, para recuperaciones
  ligeras (por ejemplo, el listado del editor); con `1` incluye todas sus piezas, por orden de capa. Otros valores
  responden 400. `pieces: null` significa «no cargadas», distinto de `[]` (sin ninguna pieza). Con `depth=1`, el
  listado lee las piezas de todas las visualizaciones con **una sola consulta adicional** (un `JOIN` con el mismo
  filtro), no una por visualización, para que el coste no crezca con su número.
- **Modelo BIM:** una visualización no puede cambiar de modelo. Por eso el `PUT` exige `bim_model_id` (como el de los
  usuarios exige el `nick`) y responde 400 si no coincide con el guardado.
- **Piezas en el `PUT`:** si `pieces` es `null` o no se envía, las piezas guardadas no se tocan (renombrar una
  visualización no las borra); si es una lista, **sustituye a todas** las guardadas, en ese orden (`[]` las borra).
  Las piezas se guardan en una sola transacción junto con la visualización, así que un fallo a medias no deja la
  visualización sin piezas. Como se reinsertan, sus `id` cambian en cada guardado de la lista.
- **Tipo de pieza:** `MARKER` (`BIMModelVisualizationMarkerPieceDto`, con los campos de la tabla de
  `BIMModelVisualizationMarkerPiece`) y `POLYLINE` (`BIMModelVisualizationPolylinePieceDto`). El campo `type` es
  **obligatorio** en cada pieza y decide qué DTO la valida (unión discriminada de Pydantic, que OpenAPI publica como
  `oneOf`; la unión está en `SupportedVisualizationPieceDto`, el único sitio donde se enumeran los tipos de DTO). Todos
  los DTO de pieza heredan de `VisualizationPieceDto` (`id`, `layer_order` y `title`, de hasta 100 caracteres; el
  servidor reasigna `layer_order` al guardar, según el orden de la lista) y comparten
  `VisualizationPieceAppearanceDto` (`appearance`: `color` `#RRGGBB`, `opacity` de 0 a 1 y `visible_through_model`) y
  `BIMModelPointDto` (`position`). Un tipo desconocido o ausente en la entrada responde 400. La multilínea exige de 2 a 500
  `points` con coordenadas finitas, `width` mayor que 0 y hasta 10, `description` de hasta 1000 y, en cada punto
  (`BIMModelNamedPointDto`), `name` de hasta 100 y `description` de hasta 1000. El DTO del marcador valida cada campo de
  entrada: listas cerradas (`icon`, `link_target` y `title_position`), rangos (`size` mayor que 0
  y hasta 10, `anchor_id` mayor o igual que 0), longitudes máximas, el color de su título
  (`text_color`, `#RRGGBB`) y el enlace (solo `http://` o `https://` con algo detrás, o vacío); lo que
  no cumple responde 400. Las coordenadas deben ser números
  finitos: un `NaN` o un infinito responde 400, y se comprueba en el servicio y no en el DTO porque el error de
  validación de Pydantic repetiría el valor recibido y un `NaN` no se puede escribir en la respuesta JSON (daría un
  500). El servidor no abre el IFC, así que no comprueba que `anchor_id` sea un elemento que exista en el modelo.
  Un tipo de pieza nuevo toca solo lo suyo: su clase de dominio, su DTO, su mapper REST, su mapper de contenido y su línea
  en los despachadores.
- **Permisos según la sesión y el rol** (los aplica `VisualizationService` con los permisos `VISUALIZATIONS_*`; el
  servicio solo decide si la visualización es propia o ajena, y qué roles tienen cada permiso lo dice la matriz de
  «Servicio de permisos»):

  | Rol | Ver | Crear | Modificar y borrar |
  |---|---|---|---|
  | `ADMIN` | Todas | Sí | Las suyas y las de otros |
  | `OPERATOR` | Las públicas y las suyas | Sí | Solo las suyas |
  | `VIEWER` | Las públicas y las suyas | No (403) | No (403) |

  El propietario siempre es el usuario de la sesión: el `user_id` que envíe el cliente se ignora. Una visualización
  que el usuario no puede ver responde 404, como si no existiera, para no revelar que existe; una que sí ve pero no puede
  modificar responde 403. El filtro de visibilidad se aplica en la consulta SQL (también el de las piezas con
  `depth=1`), no en memoria, para que el coste no dependa de cuántas visualizaciones ajenas haya. Un administrador
  puede modificar y borrar también las de otros usuarios.
- Los `id` de la URL deben estar entre 1 y 2^63-1; fuera de ese rango la API responde 400.

### Log

`Logger` (`app/logger/`) escribe en el fichero de `log_file_path` con el formato `fecha [NIVEL] mensaje` y cuatro
niveles, de menos a más grave (enumerado `LogLevel`): `Logger.debug()`, `Logger.info()`, `Logger.warning()` y
`Logger.error()` (este último puede recibir la excepción y añade su traza). Se configura una vez al arrancar con
`Logger.setup()`, con el nivel mínimo del parámetro `log_level`: los mensajes de un nivel menos grave se descartan sin
llegar a escribirse. Cada línea sale también por la consola, para verla, por ejemplo, en Docker. Los saltos de línea
del mensaje se escriben como texto (`\n`), para que un dato que controla el cliente (un nick, una ruta) no pueda forjar
líneas falsas en el log; solo la traza de una excepción ocupa varias líneas.

Cómo escribe, para que ni el volumen de mensajes ni las peticiones en paralelo lo estropeen:

- **Cola de mensajes:** quien escribe un mensaje no espera al disco. Le da formato y lo mete en una cola con tamaño
  máximo (10 000 mensajes); si se llena, espera a que haya sitio, así no se pierde ninguno ni la memoria crece sin
  límite.
- **Hilo escritor:** un único hilo, en segundo plano, saca los mensajes de la cola y los escribe por lotes (hasta 500
  mensajes o 200 ms de espera, lo que ocurra antes). Un error al escribir no lo detiene: el lote se avisa por consola
  y el hilo sigue vaciando la cola.
- **Escritura segura:** cada lote se escribe primero en `<fichero>.tmp` (copia del log más las líneas nuevas, guardado
  en el disco con `fsync`) y después sustituye al log, así que un fallo a mitad no deja el log roto. Si el log supera
  los 5 MB se guarda como `<fichero>.1` (sustituye a la copia anterior) y se empieza uno nuevo. Con el log abierto en
  otro programa (en Windows, un editor) la sustitución puede fallar: ese lote solo queda en la consola.
- **Bloqueo:** un `Lock` impide que se metan mensajes mientras el log se configura o se cierra. Al cerrar
  (`Logger.close()`) se escriben todos los mensajes pendientes antes de parar el hilo. Escribir sin haber llamado antes
  a `setup()`, o después de `close()`, lanza `RuntimeError`.

La API registra:

- `ERROR`, con su traza, si falla la preparación de la base de datos o la lectura de sus parámetros (el arranque se
  aborta) y en las respuestas 500 (fallo de persistencia, del almacenamiento de ficheros o error no previsto).
- `WARNING`: un login fallido (con el nick y la IP), un login bloqueado por demasiados intentos, una sesión usada desde
  otra IP, una operación no permitida (403, con la ruta y la IP), una base de datos nueva que se borra porque falla su
  carga inicial y un fichero temporal de modelo que no se puede borrar.
- `INFO`: el arranque correcto (proveedor, modo e idioma), si la base de datos ya existía o se ha creado y el cierre
  ordenado de la aplicación (por ejemplo, con Ctrl+C); las sesiones que se inician y se cierran (con el nick, el rol y
  la IP); y, siempre con el usuario que lo hace, las altas, modificaciones, desactivaciones y borrados definitivos de
  usuarios, modelos BIM y visualizaciones, la subida de un fichero IFC y el cambio de un parámetro de la aplicación
  (con su valor anterior y el nuevo). Nunca se escribe una contraseña: un cambio de contraseña solo anota «contraseña
  cambiada».
- `DEBUG`: cada petición que recibe la API (`RequestLogger`, registrado por
  `AppStartupConfigurator.register_request_logging()`), con su método, ruta, código de respuesta y duración
  (`GET /users -> 403 (1 ms)`), sin cuerpo, cabeceras, cookies ni parámetros de la URL; las peticiones sin sesión
  válida (401), las sesiones caducadas y los pasos del arranque y de la creación de la base de datos.

Con el nivel por defecto (`info`) los mensajes de `DEBUG` se descartan antes de darles formato, así que registrar cada
petición no cuesta nada. Los mensajes se añaden al final del fichero (no se borra lo anterior). La carpeta `logs/` no
se versiona.

## Estado del proyecto y hoja de ruta

Estado actual: la API ya ofrece inicio de sesión, los parámetros de la aplicación, los usuarios, los modelos BIM (con su
fichero IFC) y las visualizaciones con sus piezas, sobre SQLite o MySQL, con autoinstalación y modo demo; el front tiene el esqueleto de
navegación, el arranque, los textos multidioma y las pantallas de inicio de sesión, Home con el visor 3D, modelos,
parámetros, usuarios y visualizaciones (ver «Estado del front»). Los dos proyectos tienen tests.

- [x] Entidades de dominio `BIMModel`, `User` y `Visualization` (y `VisualizationPiece`).
- [x] Base de datos: SQLite y MySQL con SQL escrito a mano (sin ORM), repositorios en `adapters`, autoinstalación y modo demo.
- [x] Casos de uso y endpoints de modelos BIM (CRUD).
- [x] Subida/descarga y almacenamiento de ficheros de modelos.
- [x] Casos de uso y endpoints de usuarios (roles y contraseñas hasheadas).
- [x] Casos de uso y endpoints de visualizaciones, con su primera pieza (marcador) y recuperación ligera o completa (`depth`).
- [x] Diagrama de base de datos para la memoria.
- [x] Entorno local con Docker Compose.
- [ ] Publicar las imágenes en ghcr.io: el workflow y `Cliso.Release` están creados, pero falta publicar la primera versión y probarlo.
- [x] Autenticación por credenciales y sesión en cookie; en las visualizaciones, ya con propietario y permisos por rol.
- [x] Permisos por rol en usuarios, modelos BIM, visualizaciones y parámetros de la aplicación.
- [x] Front: login, Home con visor 3D, gestión de modelos, parámetros, usuarios y editor de visualizaciones.
- [x] Tests del back (`Cliso.API/tests/`) y del front (`*.spec.ts`).
- [ ] Más tipos de pieza de visualización (etiquetas, paneles, cámaras...); el visor solo pinta marcadores.

## Convenciones

Las normas completas están en `.ai/` (`directrices.md` común, `directrices-back.md`, `directrices-front.md` y
`directrices-academicas.md`). Lo esencial:

- Idioma: español en comentarios, docstrings, README y mensajes; los nombres de código, en inglés.
- Back: `snake_case` (clases en `PascalCase`), sangría con tabuladores, punto y coma al final de cada sentencia,
  regiones, sin returns tempranos, una clase por fichero y tipado estricto con `pyright`.
- Front: lo fija su `.editorconfig` (Prettier con tabuladores y 130 columnas; ESLint con `npm run lint`), con regiones
  en cada clase (los decoradores de Angular, `@Input` y `@Output` entre ellos, en una región `DECORATORS` arriba del
  todo), fechas con Temporal y sin RxJS ni signals fuera de la capa HTTP (salvo los servicios que esperan el cierre
  de un diálogo).
- Cada campo/clase documentado con docstring (back) o comentario de documentación (front).
- Antes de subir una tarea, `/cliso-revisar-tarea` la revisa contra la tarjeta de Trello y las directrices (con un
  comprobador automático de estilo, esquemas, dependencias y limpieza); `/cliso-mensaje-commit` redacta el mensaje
  del commit.

## Planificación y medios

- **Recursos humanos**: 1 desarrollador principal (autor), tutor/a de proyecto (seguimiento académico) y
  responsable de departamento (seguimiento técnico).
- **Gestión de tareas**: Trello.
- **Control de versiones**: GitHub.

El detalle de tareas, tiempos y presupuesto se recoge en la memoria del proyecto (`Documentation/Academic/Memoria`). La
memoria actual (V2, 09/12/2026) tiene completos todos los apartados, con el diagrama de Gantt real
(`Documentation/Academic/Planificación`) y el diagrama de la base de datos.

## Control de versiones del documento

| Versión | Fecha | Observaciones |
|---|---|---|
| V0 | 23/09/2026 | Se cubren los primeros apartados exigidos para la definición del proyecto. |
| V1 | 03/11/2026 | Objetivo, descripción, alcance, planificación, medios, presupuesto y ejecución, con el estado del proyecto a 04/11/2026. |
| V2 | 09/12/2026 | Versión final de la memoria: diagrama de la base de datos, capturas, Gantt real, alcance y ejecución actualizados y grado de cumplimiento de los objetivos. |

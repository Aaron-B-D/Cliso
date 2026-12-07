@echo off
rem Control de los servicios de Cliso desde el Release (Cliso.Installer\Release). Lo usa el panel de Cliso (/cliso-tracker)
rem y se puede lanzar a mano:
rem   run-release.bat [accion]
rem Es el equivalente de Cliso.Docker\cliso-docker.bat, pero con lo que se entregaria: el compose, la plantilla de nginx y la
rem configuracion generada por el compose del Release. No carga los .tar: usa las imagenes cliso-api:dev y cliso-ui:dev que
rem deja build-release.bat en este equipo (la accion build las reconstruye, con el Release entero).
rem Servicios: api, ui (web) y db (MySQL). Configuracion de desarrollo: modo demo, contrasena cliso_dev y MySQL publicado
rem en 127.0.0.1:3307. La API solo se publica en 127.0.0.1 (puerto 8000) y la web en el 8080.
rem Solo ASCII y sin etiquetas ni goto: cmd lee mal los .bat con acentos (chcp) o con saltos de linea LF.
rem Codigos de salida: dentro de un bloque ( ... ) un "exit /b 1" que no es la ultima linea del bloque termina el script
rem pero con codigo 0, asi que cada accion es "comando && exit /b 0" y, como ultima linea, "exit /b 1".
setlocal
cd /d "%~dp0"

rem Las dos acciones que no necesitan el Release.
rem Reconstruye las imagenes y regenera el Release. Para usarlas hay que arrancar de nuevo los servicios (se recrean).
if /i "%~1"=="build" (
	call "%~dp0build-release.bat" dev && exit /b 0
	exit /b 1
)
rem IP local del equipo en la red (la del adaptador con puerta de enlace), no localhost.
if /i "%~1"=="ip" (
	powershell -NoProfile -Command "$c = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1; if ($c) { $c.IPv4Address.IPAddress }" && exit /b 0
	exit /b 1
)

if not exist "Release\version.env" (
	echo No existe Cliso.Installer\Release: construyelo antes con la accion build.
	exit /b 1
)
cd /d "%~dp0Release"

rem Valores de desarrollo; el compose del Release los lee del entorno (version.env solo da la version de las imagenes).
set "CLISO_DEMO=true"
set "MYSQL_PASSWORD=cliso_dev"
set "MYSQL_PUBLISHED_PORT=3307"
set "DC=docker compose --env-file version.env"

if /i "%~1"=="up-all-sqlite" (
	set "DATABASE_PROVIDER=sqlite"
	set "COMPOSE_PROFILES=ui,api"
	%DC% up -d && exit /b 0
	exit /b 1
)
if /i "%~1"=="up-all-mysql" (
	set "DATABASE_PROVIDER=mysql"
	set "COMPOSE_PROFILES=ui,api,db"
	%DC% up -d && exit /b 0
	exit /b 1
)
if /i "%~1"=="up-api-sqlite" (
	set "DATABASE_PROVIDER=sqlite"
	set "COMPOSE_PROFILES=api"
	%DC% up -d && exit /b 0
	exit /b 1
)
if /i "%~1"=="up-api-mysql" (
	set "DATABASE_PROVIDER=mysql"
	set "COMPOSE_PROFILES=api,db"
	%DC% up -d && exit /b 0
	exit /b 1
)
if /i "%~1"=="up-ui" (
	set "COMPOSE_PROFILES=ui"
	%DC% up -d && exit /b 0
	exit /b 1
)
if /i "%~1"=="up-db" (
	set "COMPOSE_PROFILES=db"
	%DC% up -d --wait && exit /b 0
	exit /b 1
)

rem Para detener, reiniciar o consultar se activan todos los perfiles, para que Compose conozca los tres servicios.
set "COMPOSE_PROFILES=ui,api,db"
if /i "%~1"=="stop-all" (
	%DC% stop && exit /b 0
	exit /b 1
)
if /i "%~1"=="stop-api" (
	%DC% stop api && exit /b 0
	exit /b 1
)
if /i "%~1"=="stop-ui" (
	%DC% stop ui && exit /b 0
	exit /b 1
)
if /i "%~1"=="stop-db" (
	%DC% stop db && exit /b 0
	exit /b 1
)
rem Reinicia la API sin recrearla. En modo demo la API borra y rehace su base de datos al arrancar, asi que queda limpia, con
rem sus valores por defecto (con SQLite o MySQL). Los ficheros IFC del volumen se conservan.
if /i "%~1"=="restart-api" (
	%DC% restart api && exit /b 0
	exit /b 1
)
rem Servicios existentes (tambien los parados), uno por linea en JSON.
if /i "%~1"=="ps" (
	%DC% ps -a --format json && exit /b 0
	exit /b 1
)
rem settings.json que usa la API en marcha (lo genera el compose a partir de las variables): dice la base de datos.
if /i "%~1"=="api-settings" (
	%DC% exec -T api cat /config/settings.json && exit /b 0
	exit /b 1
)

echo Uso: run-release.bat ^<accion^>
echo   up-all-sqlite, up-all-mysql, up-api-sqlite, up-api-mysql, up-ui, up-db
echo   stop-all, stop-api, stop-ui, stop-db, restart-api
echo   build, ps, api-settings, ip
exit /b 2

@echo off
rem Genera el Release de Cliso: la carpeta Release\ con todo lo que se entrega (no se sube a git).
rem   build-release.bat [version]
rem Si no se indica version se usa fecha y commit (por ejemplo 20261101-4fbe110).
rem Contenido de Release\: cliso-ui.tar, cliso-api.tar y cliso-db.tar (una imagen por rol), docker-compose.yml, nginx.conf.template,
rem cliso.env.example, install.bat, install.sh, version.env y manifest.json.
rem Las imagenes las construye Cliso.Docker; este script solo las recoge y las empaqueta.
rem TODO: el Release lleva imagenes de una sola arquitectura de CPU, la de este equipo (probablemente amd64). Si el destino
rem es de otra (por ejemplo un servidor ARM) las imagenes no valdran. Para cubrirlo habria que construirlas con
rem "docker buildx" para varias plataformas y comprobar como se exportan (docker save) y se cargan en el destino.
rem Solo ASCII y sin etiquetas ni goto: cmd lee mal los .bat con acentos (chcp) o con saltos de linea LF.
setlocal
cd /d "%~dp0"

set "MYSQL_VERSION=8.0"
set "COMMIT=sin-git"
for /f %%i in ('git rev-parse --short HEAD') do set "COMMIT=%%i"
set "STAMP="
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd"') do set "STAMP=%%i"
set "BUILT_AT="
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format s"') do set "BUILT_AT=%%i"
set "BUILT_AT_UNIX="
for /f %%i in ('powershell -NoProfile -Command "[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()"') do set "BUILT_AT_UNIX=%%i"

set "CLISO_VERSION=%~1"
if "%CLISO_VERSION%"=="" set "CLISO_VERSION=%STAMP%-%COMMIT%"

echo Construyendo las imagenes (version %CLISO_VERSION%)...
rem cliso-docker.bat cambia de carpeta: despues se vuelve a esta. CLISO_VERSION lo lee el docker-compose.yml de Cliso.Docker.
call "%~dp0..\Cliso.Docker\cliso-docker.bat" build || exit /b 1
cd /d "%~dp0"

rem La imagen de MySQL es la oficial: se incluye para que el destino no necesite internet.
docker image inspect mysql:%MYSQL_VERSION% >nul 2>&1 || docker pull mysql:%MYSQL_VERSION% || exit /b 1

if exist Release rmdir /s /q Release
mkdir Release || exit /b 1

rem Un .tar por rol (ui, api, db): cada equipo solo carga los de los roles que ejecuta.
echo Exportando las imagenes a Release\cliso-ui.tar, cliso-api.tar y cliso-db.tar...
docker save -o Release\cliso-ui.tar cliso-ui:%CLISO_VERSION% || exit /b 1
docker save -o Release\cliso-api.tar cliso-api:%CLISO_VERSION% || exit /b 1
docker save -o Release\cliso-db.tar mysql:%MYSQL_VERSION% || exit /b 1

copy /y templates\docker-compose.yml Release\ >nul || exit /b 1
copy /y templates\cliso.env.example Release\ >nul || exit /b 1
copy /y templates\install.bat Release\ >nul || exit /b 1
copy /y templates\install.sh Release\ >nul || exit /b 1
rem La plantilla de nginx es de Cliso.Docker (una sola fuente); el compose de entrega la monta desde la carpeta del Release.
copy /y ..\Cliso.Docker\ui\nginx.conf.template Release\ >nul || exit /b 1

rem version.env lo lee el instalador junto con cliso.env: asi la version de las imagenes no depende de la configuracion.
> Release\version.env echo CLISO_VERSION=%CLISO_VERSION%

(
echo {
echo 	"version": "%CLISO_VERSION%",
echo 	"commit": "%COMMIT%",
echo 	"built_at": "%BUILT_AT%",
echo 	"built_at_unix": %BUILT_AT_UNIX%,
echo 	"images": [
echo 		"cliso-api:%CLISO_VERSION%",
echo 		"cliso-ui:%CLISO_VERSION%",
echo 		"mysql:%MYSQL_VERSION%"
echo 	]
echo }
) > Release\manifest.json

echo Release generado en %~dp0Release (version %CLISO_VERSION%).
exit /b 0

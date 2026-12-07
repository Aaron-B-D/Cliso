@echo off
rem Instala Cliso en este equipo a partir de la carpeta Release. Requiere Docker con Docker Compose.
rem   install.bat <escenario> [opciones]   crea cliso.env para ese escenario, carga las imagenes y arranca los servicios
rem   install.bat                          repite la instalacion con el cliso.env que ya existe (por ejemplo, al actualizar)
rem Escenarios y opciones (lo que falte se pregunta):
rem   todo-sqlite                                                web y API en este equipo, con SQLite
rem   todo-mysql                                                 web, API y MySQL en este equipo
rem   web         --api IP:PUERTO                                solo la web; la API esta en otro equipo
rem   api-sqlite  --bind IP --web IP                             solo la API con SQLite; --bind es la IP de este equipo y --web la de la web
rem   api-mysql   --bind IP --web IP --mysql IP --password CLAVE solo la API; MySQL esta en otro equipo
rem   db          --bind IP [--password CLAVE]                   solo MySQL; --bind es la IP de este equipo
rem Opcion comun: --real usa la base de datos real, que se conserva. Por defecto es la demo, que se rehace en cada arranque.
rem Si ya existe cliso.env se conserva y no se genera de nuevo: borralo para elegir otro escenario.
rem La contrasena de MySQL no puede llevar comillas dobles, barras invertidas ni el simbolo del dolar.
rem Solo ASCII y sin etiquetas ni goto: cmd lee mal los .bat con acentos (chcp) o con saltos de linea LF.
setlocal enabledelayedexpansion
cd /d "%~dp0"

set "SCENARIO=%~1"
set "OPT_API="
set "OPT_WEB="
set "OPT_BIND="
set "OPT_MYSQL="
set "OPT_PASSWORD="
set "OPT_DEMO=true"
set "GENERATED="
set "NEXT="
for %%a in (%*) do (
	if defined NEXT (
		set "!NEXT!=%%~a"
		set "NEXT="
	) else (
		if /i "%%~a"=="--api" set "NEXT=OPT_API"
		if /i "%%~a"=="--web" set "NEXT=OPT_WEB"
		if /i "%%~a"=="--bind" set "NEXT=OPT_BIND"
		if /i "%%~a"=="--mysql" set "NEXT=OPT_MYSQL"
		if /i "%%~a"=="--password" set "NEXT=OPT_PASSWORD"
		if /i "%%~a"=="--real" set "OPT_DEMO=false"
	)
)

docker version >nul 2>&1 || (echo No se encuentra Docker o no esta en marcha. & exit /b 1)

rem Docker Compose 2.23.1 o superior (minimo estimado): genera el settings.json de la API con "configs: content".
set "CV="
for /f %%v in ('docker compose version --short 2^>nul') do set "CV=%%v"
if not defined CV (echo No se encuentra Docker Compose. & exit /b 1)
set "CV=!CV:v=!"
for /f "tokens=1-3 delims=.-" %%a in ("!CV!") do (
	set "CV1=%%a"
	set "CV2=%%b"
	set "CV3=%%c"
)
set "CV_OK=0"
if !CV1! gtr 2 set "CV_OK=1"
if !CV1! equ 2 if !CV2! gtr 23 set "CV_OK=1"
if !CV1! equ 2 if !CV2! equ 23 if !CV3! geq 1 set "CV_OK=1"
if "!CV_OK!"=="0" (echo Hace falta Docker Compose 2.23.1 o superior. Hay la !CV!. & exit /b 1)

if defined SCENARIO if exist cliso.env echo Ya existe cliso.env: se conserva. Borralo para elegir otro escenario.
if not defined SCENARIO if not exist cliso.env (
	echo Falta el escenario. Uso: install.bat ^<escenario^> [opciones]
	echo   todo-sqlite, todo-mysql, web, api-sqlite, api-mysql, db
	echo Mas detalles en la cabecera de este fichero.
	exit /b 2
)

rem Un "exit /b" que no es la ultima linea de su bloque termina el script con codigo 0: por eso se valida fuera del bloque grande.
set "SCENARIO_OK="
for %%s in (todo-sqlite todo-mysql web api-sqlite api-mysql db) do if /i "%%s"=="%SCENARIO%" set "SCENARIO_OK=1"
if defined SCENARIO if not exist cliso.env if not defined SCENARIO_OK (
	echo Escenario desconocido: %SCENARIO%. Escenarios: todo-sqlite, todo-mysql, web, api-sqlite, api-mysql, db.
	exit /b 2
)

if defined SCENARIO if not exist cliso.env (
	set "S_PROFILES="
	set "S_PROVIDER=sqlite"
	set "S_BINDVAR="
	set "NEED_API="
	set "NEED_WEB="
	set "NEED_BIND="
	set "NEED_MYSQL="
	set "NEED_PASSWORD="
	if /i "%SCENARIO%"=="todo-sqlite" set "S_PROFILES=ui,api"
	if /i "%SCENARIO%"=="todo-mysql" (
		set "S_PROFILES=ui,api,db"
		set "S_PROVIDER=mysql"
		set "NEED_PASSWORD=generate"
	)
	if /i "%SCENARIO%"=="web" (
		set "S_PROFILES=ui"
		set "NEED_API=1"
	)
	if /i "%SCENARIO%"=="api-sqlite" (
		set "S_PROFILES=api"
		set "S_BINDVAR=API_BIND"
		set "NEED_WEB=1"
		set "NEED_BIND=1"
	)
	if /i "%SCENARIO%"=="api-mysql" (
		set "S_PROFILES=api"
		set "S_PROVIDER=mysql"
		set "S_BINDVAR=API_BIND"
		set "NEED_WEB=1"
		set "NEED_BIND=1"
		set "NEED_MYSQL=1"
		set "NEED_PASSWORD=ask"
	)
	if /i "%SCENARIO%"=="db" (
		set "S_PROFILES=db"
		set "S_BINDVAR=MYSQL_BIND"
		set "NEED_BIND=1"
		set "NEED_PASSWORD=generate"
	)
	if defined NEED_API if not defined OPT_API set /p "OPT_API=IP:puerto de la API, por ejemplo 192.168.1.20:8000: "
	if defined NEED_WEB if not defined OPT_WEB set /p "OPT_WEB=IP del equipo de la web: "
	if defined NEED_BIND if not defined OPT_BIND set /p "OPT_BIND=IP de este equipo en la red: "
	if defined NEED_MYSQL if not defined OPT_MYSQL set /p "OPT_MYSQL=IP del equipo de MySQL: "
	if "!NEED_PASSWORD!"=="ask" if not defined OPT_PASSWORD set /p "OPT_PASSWORD=Contrasena de MySQL, la misma del equipo de MySQL: "
	if "!NEED_PASSWORD!"=="generate" if not defined OPT_PASSWORD (
		for /f "usebackq" %%p in (`powershell -NoProfile -Command "[guid]::NewGuid().ToString('N')"`) do set "OPT_PASSWORD=%%p"
		set "GENERATED=1"
	)

	> cliso.env echo # Generado por install.bat para el escenario !SCENARIO!. Se puede editar: ver cliso.env.example.
	>> cliso.env echo COMPOSE_PROFILES=!S_PROFILES!
	>> cliso.env echo CLISO_DEMO=!OPT_DEMO!
	>> cliso.env echo DATABASE_PROVIDER=!S_PROVIDER!
	if defined OPT_API >> cliso.env echo API_UPSTREAM=!OPT_API!
	if defined OPT_WEB >> cliso.env echo FORWARDED_ALLOW_IPS=!OPT_WEB!
	if defined OPT_BIND >> cliso.env echo !S_BINDVAR!=!OPT_BIND!
	if defined OPT_MYSQL >> cliso.env echo MYSQL_HOST=!OPT_MYSQL!
	if defined OPT_PASSWORD >> cliso.env echo MYSQL_PASSWORD=!OPT_PASSWORD!
	echo Creado cliso.env para el escenario !SCENARIO!.
)

set "PROFILES="
for /f "tokens=1,* delims==" %%a in ('findstr /b /c:"COMPOSE_PROFILES=" cliso.env') do set "PROFILES=%%b"
if not defined PROFILES (echo Falta COMPOSE_PROFILES en cliso.env. & exit /b 1)

for %%r in (ui api db) do (
	echo ,!PROFILES!, | findstr /c:",%%r," >nul && (
		echo Cargando la imagen de %%r...
		docker load -i cliso-%%r.tar || exit /b 1
	)
)

rem Compose lee los perfiles a arrancar de esta variable; version.env y cliso.env dan el resto de valores.
set "COMPOSE_PROFILES=!PROFILES!"
docker compose --env-file version.env --env-file cliso.env up -d || exit /b 1

echo.
echo Cliso esta en marcha (perfiles: !PROFILES!). Estado: docker compose --env-file version.env --env-file cliso.env ps
if defined GENERATED echo Contrasena de MySQL generada: !OPT_PASSWORD! (guardada en cliso.env; hay que ponerla igual en el equipo de la API).
set "FILE_DEMO="
for /f "tokens=1,* delims==" %%a in ('findstr /b /c:"CLISO_DEMO=" cliso.env') do set "FILE_DEMO=%%b"
if /i "!FILE_DEMO!"=="true" echo Aviso: modo demo. La base de datos se rehace en cada arranque. Para conservarla, borra cliso.env y repite con --real.
exit /b 0

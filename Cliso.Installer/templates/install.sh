#!/bin/sh
# Instala Cliso en este equipo a partir de la carpeta Release. Requiere Docker con Docker Compose.
#   sh install.sh <escenario> [opciones]   crea cliso.env para ese escenario, carga las imagenes y arranca los servicios
#   sh install.sh                          repite la instalacion con el cliso.env que ya existe (por ejemplo, al actualizar)
# Es el equivalente de install.bat: mismos escenarios y opciones (lo que falte se pregunta):
#   todo-sqlite                                                 web y API en este equipo, con SQLite
#   todo-mysql                                                  web, API y MySQL en este equipo
#   web         --api IP:PUERTO                                 solo la web; la API esta en otro equipo
#   api-sqlite  --bind IP --web IP                              solo la API con SQLite; --bind es la IP de este equipo y --web la de la web
#   api-mysql   --bind IP --web IP --mysql IP --password CLAVE  solo la API; MySQL esta en otro equipo
#   db          --bind IP [--password CLAVE]                    solo MySQL; --bind es la IP de este equipo
# Opcion comun: --real usa la base de datos real, que se conserva. Por defecto es la demo, que se rehace en cada arranque.
# Si ya existe cliso.env se conserva y no se genera de nuevo: borralo para elegir otro escenario.
# La contrasena de MySQL no puede llevar comillas dobles, barras invertidas ni el simbolo del dolar.

cd "$(dirname "$0")" || exit 1

SCENARIO="$1"
if [ $# -gt 0 ]; then
	shift
fi
OPT_API=""
OPT_WEB=""
OPT_BIND=""
OPT_MYSQL=""
OPT_PASSWORD=""
OPT_DEMO="true"
GENERATED=""
while [ $# -gt 0 ]; do
	case "$1" in
		--api) OPT_API="$2"; shift 2;;
		--web) OPT_WEB="$2"; shift 2;;
		--bind) OPT_BIND="$2"; shift 2;;
		--mysql) OPT_MYSQL="$2"; shift 2;;
		--password) OPT_PASSWORD="$2"; shift 2;;
		--real) OPT_DEMO="false"; shift;;
		*) echo "Opcion desconocida: $1"; exit 2;;
	esac
done

docker version >/dev/null 2>&1 || { echo "No se encuentra Docker o no esta en marcha."; exit 1; }

# Docker Compose 2.23.1 o superior (minimo estimado): genera el settings.json de la API con "configs: content".
CV="$(docker compose version --short 2>/dev/null | sed 's/^v//')"
if [ -z "$CV" ]; then
	echo "No se encuentra Docker Compose."
	exit 1
fi
CV1="$(echo "$CV" | cut -d. -f1)"
CV2="$(echo "$CV" | cut -d. -f2)"
CV3="$(echo "$CV" | cut -d. -f3 | sed 's/[^0-9].*//')"
CV_OK=0
if [ "$CV1" -gt 2 ]; then CV_OK=1; fi
if [ "$CV1" -eq 2 ] && [ "$CV2" -gt 23 ]; then CV_OK=1; fi
if [ "$CV1" -eq 2 ] && [ "$CV2" -eq 23 ] && [ "${CV3:-0}" -ge 1 ]; then CV_OK=1; fi
if [ "$CV_OK" -eq 0 ]; then
	echo "Hace falta Docker Compose 2.23.1 o superior. Hay la $CV."
	exit 1
fi

# Pregunta por un dato que falta y lo deja en la variable que se indica.
ask() {
	printf '%s' "$2"
	read -r "$1"
}

if [ -n "$SCENARIO" ] && [ -f cliso.env ]; then
	echo "Ya existe cliso.env: se conserva. Borralo para elegir otro escenario."
fi
if [ -z "$SCENARIO" ] && [ ! -f cliso.env ]; then
	echo "Falta el escenario. Uso: sh install.sh <escenario> [opciones]"
	echo "  todo-sqlite, todo-mysql, web, api-sqlite, api-mysql, db"
	echo "Mas detalles en la cabecera de este fichero."
	exit 2
fi

if [ -n "$SCENARIO" ] && [ ! -f cliso.env ]; then
	S_PROFILES=""
	S_PROVIDER="sqlite"
	S_BINDVAR=""
	NEED_API=""
	NEED_WEB=""
	NEED_BIND=""
	NEED_MYSQL=""
	NEED_PASSWORD=""
	case "$SCENARIO" in
		todo-sqlite) S_PROFILES="ui,api";;
		todo-mysql) S_PROFILES="ui,api,db"; S_PROVIDER="mysql"; NEED_PASSWORD="generate";;
		web) S_PROFILES="ui"; NEED_API="1";;
		api-sqlite) S_PROFILES="api"; S_BINDVAR="API_BIND"; NEED_WEB="1"; NEED_BIND="1";;
		api-mysql) S_PROFILES="api"; S_PROVIDER="mysql"; S_BINDVAR="API_BIND"; NEED_WEB="1"; NEED_BIND="1"; NEED_MYSQL="1"; NEED_PASSWORD="ask";;
		db) S_PROFILES="db"; S_BINDVAR="MYSQL_BIND"; NEED_BIND="1"; NEED_PASSWORD="generate";;
		*)
			echo "Escenario desconocido: $SCENARIO. Escenarios: todo-sqlite, todo-mysql, web, api-sqlite, api-mysql, db."
			exit 2;;
	esac

	if [ -n "$NEED_API" ] && [ -z "$OPT_API" ]; then ask OPT_API "IP:puerto de la API, por ejemplo 192.168.1.20:8000: "; fi
	if [ -n "$NEED_WEB" ] && [ -z "$OPT_WEB" ]; then ask OPT_WEB "IP del equipo de la web: "; fi
	if [ -n "$NEED_BIND" ] && [ -z "$OPT_BIND" ]; then ask OPT_BIND "IP de este equipo en la red: "; fi
	if [ -n "$NEED_MYSQL" ] && [ -z "$OPT_MYSQL" ]; then ask OPT_MYSQL "IP del equipo de MySQL: "; fi
	if [ "$NEED_PASSWORD" = "ask" ] && [ -z "$OPT_PASSWORD" ]; then ask OPT_PASSWORD "Contrasena de MySQL, la misma del equipo de MySQL: "; fi
	if [ "$NEED_PASSWORD" = "generate" ] && [ -z "$OPT_PASSWORD" ]; then
		OPT_PASSWORD="$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 32)"
		GENERATED="1"
	fi

	{
		echo "# Generado por install.sh para el escenario $SCENARIO. Se puede editar: ver cliso.env.example."
		echo "COMPOSE_PROFILES=$S_PROFILES"
		echo "CLISO_DEMO=$OPT_DEMO"
		echo "DATABASE_PROVIDER=$S_PROVIDER"
		if [ -n "$OPT_API" ]; then echo "API_UPSTREAM=$OPT_API"; fi
		if [ -n "$OPT_WEB" ]; then echo "FORWARDED_ALLOW_IPS=$OPT_WEB"; fi
		if [ -n "$OPT_BIND" ]; then echo "$S_BINDVAR=$OPT_BIND"; fi
		if [ -n "$OPT_MYSQL" ]; then echo "MYSQL_HOST=$OPT_MYSQL"; fi
		if [ -n "$OPT_PASSWORD" ]; then echo "MYSQL_PASSWORD=$OPT_PASSWORD"; fi
	} > cliso.env
	echo "Creado cliso.env para el escenario $SCENARIO."
fi

PROFILES="$(grep '^COMPOSE_PROFILES=' cliso.env | tail -n 1 | cut -d= -f2-)"
if [ -z "$PROFILES" ]; then
	echo "Falta COMPOSE_PROFILES en cliso.env."
	exit 1
fi

for ROLE in ui api db; do
	if echo ",$PROFILES," | grep -q ",$ROLE,"; then
		echo "Cargando la imagen de $ROLE..."
		docker load -i "cliso-$ROLE.tar" || exit 1
	fi
done

# Compose lee los perfiles a arrancar de esta variable; version.env y cliso.env dan el resto de valores.
export COMPOSE_PROFILES="$PROFILES"
docker compose --env-file version.env --env-file cliso.env up -d || exit 1

echo
echo "Cliso esta en marcha (perfiles: $PROFILES). Estado: docker compose --env-file version.env --env-file cliso.env ps"
if [ -n "$GENERATED" ]; then
	echo "Contrasena de MySQL generada: $OPT_PASSWORD (guardada en cliso.env; hay que ponerla igual en el equipo de la API)."
fi
FILE_DEMO="$(grep '^CLISO_DEMO=' cliso.env | tail -n 1 | cut -d= -f2-)"
if [ "$FILE_DEMO" = "true" ]; then
	echo "Aviso: modo demo. La base de datos se rehace en cada arranque. Para conservarla, borra cliso.env y repite con --real."
fi
exit 0

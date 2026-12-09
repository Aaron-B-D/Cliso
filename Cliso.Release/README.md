# Cliso.Release

Guía para ejecutar Cliso **sin clonar el código ni compilar nada**: Docker descarga las imágenes ya construidas de
`ghcr.io/aaron-b-d` y las arranca con Docker Compose.

> ¿Quieres construir las imágenes desde el código para probar cambios? Eso está en `Cliso.Docker`.

## Qué hay en esta carpeta

| Fichero | Para qué |
|---|---|
| `docker-compose.yml` | Define los tres roles: `ui` (web), `api` y `db` (MySQL opcional) |
| `cliso.env.example` | Configuración de ejemplo; se copia a `cliso.env` |
| `nginx.conf.template` | Configuración de nginx de la web (la monta el compose) |

Solo hacen falta estos tres ficheros en una carpeta; no el resto del repositorio.

## Requisitos

- **Docker** con **Docker Compose 2.23.1 o superior**. Se comprueba con `docker compose version`.
- Conexión a internet la primera vez, para descargar las imágenes.
- Los puertos **8080** (web) y **8000** (API) libres, o cambiarlos en `cliso.env`.

## Puesta en marcha

### 1. Consigue los ficheros

Descarga los tres ficheros a una carpeta nueva (o copia esta carpeta):

```powershell
mkdir cliso; cd cliso
curl.exe -O https://raw.githubusercontent.com/Aaron-B-D/Cliso/main/Cliso.Release/docker-compose.yml
curl.exe -O https://raw.githubusercontent.com/Aaron-B-D/Cliso/main/Cliso.Release/nginx.conf.template
curl.exe -O https://raw.githubusercontent.com/Aaron-B-D/Cliso/main/Cliso.Release/cliso.env.example
```

Si el repositorio es privado, esas direcciones no funcionan sin iniciar sesión: clona el repositorio y copia la carpeta.

### 2. Crea tu configuración

```powershell
Copy-Item cliso.env.example cliso.env
```

Con los valores por defecto arranca la web y la API con SQLite y datos de demostración. No hace falta cambiar nada
para probarlo.

### 3. Arranca

```powershell
docker compose --env-file cliso.env up -d
```

La primera vez descarga las imágenes. Cuando termine, abre <http://localhost:8080>.

## Modos de uso

Se eligen en `cliso.env`; no hay que tocar el `docker-compose.yml`.

| Quiero... | `COMPOSE_PROFILES` | Otros ajustes |
|---|---|---|
| Web + API con SQLite (por defecto) | `ui,api` | — |
| Web + API + MySQL en este equipo | `ui,api,db` | `DATABASE_PROVIDER=mysql` y `MYSQL_PASSWORD` con una contraseña |
| Solo la web, con la API en otro equipo | `ui` | `API_UPSTREAM=IP:8000` |
| Solo la API, con la web en otro equipo | `api` | `API_BIND=IP-de-este-equipo` y `FORWARDED_ALLOW_IPS=IP-de-la-web` |
| Solo MySQL | `db` | `MYSQL_PASSWORD`, y `MYSQL_BIND` si lo usa otro equipo |

Si `ui`, `api` y `db` van en equipos distintos, cada equipo tiene su propio `cliso.env`, y la API usa `MYSQL_HOST` con
la IP del equipo de MySQL.

## Configuración (`cliso.env`)

| Variable | Por defecto | Qué hace |
|---|---|---|
| `CLISO_VERSION` | `latest` | Versión de las imágenes. Para fijar una, su etiqueta (por ejemplo `1.0.0`) |
| `COMPOSE_PROFILES` | `ui,api` | Qué partes se ejecutan en este equipo |
| `CLISO_DEMO` | `true` | `true`: base de datos de demo, que se borra y se rehace en cada arranque. `false`: base de datos real, que se conserva |
| `DATABASE_PROVIDER` | `sqlite` | `sqlite` o `mysql` |
| `UI_PORT` | `8080` | Puerto de la web |
| `API_PORT` | `8000` | Puerto de la API |
| `MYSQL_PASSWORD` | vacío | Contraseña de `root` de MySQL. No puede llevar comillas dobles, barras invertidas ni `$` |
| `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_DATABASE` | `db`, `3306`, `root`, `cliso` | Dónde está MySQL y cómo se conecta la API |
| `API_BIND`, `MYSQL_BIND` | `127.0.0.1` | IP de este equipo en la que se publican la API y MySQL. `127.0.0.1` = solo este equipo |
| `API_UPSTREAM` | `api:8000` | A qué API reenvía la web |

Hay más detalles, y los valores opcionales, comentados en `cliso.env.example`.

**Importante:** para conservar tus datos pon `CLISO_DEMO=false`. Con el modo demo activo, la base de datos se vacía en
cada arranque.

## Comandos habituales

Todos desde la carpeta donde están los ficheros.

Ver el estado y los registros:

```powershell
docker compose --env-file cliso.env ps
docker compose --env-file cliso.env logs -f api
```

Actualizar a la última versión publicada:

```powershell
docker compose --env-file cliso.env pull
docker compose --env-file cliso.env up -d
```

Detener (conserva los datos):

```powershell
docker compose --env-file cliso.env down
```

Detener y **borrar los datos** (base de datos, modelos IFC y registros):

```powershell
docker compose --env-file cliso.env down -v
```

## Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| `pull access denied` o `denied` al descargar | Las imágenes aún no están publicadas o no son públicas en ghcr.io. Con imágenes privadas hace falta `docker login ghcr.io` |
| `manifest unknown` | La versión de `CLISO_VERSION` no existe. Usa `latest` o una etiqueta publicada |
| Error de sintaxis en el compose (`configs`, `required`) | Docker Compose demasiado antiguo. Actualiza a 2.23.1 o superior |
| `port is already allocated` | El puerto está ocupado. Cambia `UI_PORT` o `API_PORT` en `cliso.env` |
| No arranca ningún servicio | `COMPOSE_PROFILES` vacío o mal escrito en `cliso.env`, o falta `--env-file cliso.env` |
| El contenedor `db` no arranca | `MYSQL_PASSWORD` está vacío. Pon una contraseña |
| Los cambios de `cliso.env` no se aplican | Ejecuta de nuevo `docker compose --env-file cliso.env up -d`: recrea lo que haya cambiado |
| MySQL no conecta con `MYSQL_VERSION=8.4` | Solo vale MySQL 8.0 (el conector de la API necesita la autenticación clásica, eliminada en 8.4) |

## Notas

- Las imágenes se publican para `linux/amd64` y `linux/arm64`, así que valen en PC, Mac con chip Apple y servidores ARM.
- La API solo se publica en este equipo (`127.0.0.1`) para que nadie de la red pueda falsear la IP del cliente.
- Para una instalación offline (sin internet en el destino) existe `Cliso.Installer`, que empaqueta las imágenes en ficheros `.tar`.

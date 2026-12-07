# Instalación rápida de Cliso con imágenes Docker

Checklist abreviada para tener corriendo la web, la API y la base de datos. Cada caso se sigue de arriba abajo.

## 0. Preparación (una sola vez)

En el equipo del proyecto (el que genera las imágenes):

- [ ] Docker en marcha, con Docker Compose 2.23.1 o superior.
- [ ] `Cliso.Installer\build-release.bat` (en Linux/Mac, el Release se genera en Windows y se copia).
- [ ] Resultado: carpeta `Cliso.Installer\Release\` con `cliso-ui.tar`, `cliso-api.tar`, `cliso-db.tar`, `install.bat`, `install.sh` y los ficheros de configuración.

En cada equipo donde se instale:

- [ ] Docker en marcha, con Docker Compose 2.23.1 o superior.
- [ ] Copiar **toda** la carpeta `Release\` al equipo. (En un equipo que no tenga una parte, se pueden omitir sus `.tar`.)
- [ ] Abrir una terminal dentro de esa carpeta. En Windows `install.bat`; en Linux `sh install.sh`.

Opciones comunes a todos los casos:

- `--real`: usa la base de datos real, que se conserva. Sin ella, la base es la demo y se rehace en cada arranque.
- Si ya existe `cliso.env` se reutiliza. Para cambiar de escenario, borrarlo y repetir.

## Caso A. Todo en un equipo con SQLite

- [ ] `install.bat todo-sqlite`
- [ ] Abrir <http://localhost:8080>.

## Caso B. Todo en un equipo con MySQL

- [ ] `install.bat todo-mysql`
- [ ] Anotar la contraseña de MySQL que muestra al terminar (queda en `cliso.env`).
- [ ] Abrir <http://localhost:8080>.

## Caso C. Web en un equipo y API (SQLite) en otro

Anota las IP: **IP-API** y **IP-WEB**.

En el equipo de la API:

- [ ] `install.bat api-sqlite --bind IP-API --web IP-WEB`

En el equipo de la web:

- [ ] `install.bat web --api IP-API:8000`
- [ ] Abrir `http://localhost:8080`.

## Caso D. Web, API (MySQL) y base de datos en equipos distintos

Anota las IP: **IP-DB**, **IP-API** e **IP-WEB**. Se instala en este orden.

1. Equipo de la base de datos:
   - [ ] `install.bat db --bind IP-DB`
   - [ ] Anotar la contraseña generada que muestra al terminar.
2. Equipo de la API:
   - [ ] `install.bat api-mysql --bind IP-API --web IP-WEB --mysql IP-DB --password CONTRASEÑA`
3. Equipo de la web:
   - [ ] `install.bat web --api IP-API:8000`
   - [ ] Abrir `http://localhost:8080`.

## Comprobar y mantener

- [ ] Ver estado: `docker compose --env-file version.env --env-file cliso.env ps`
- [ ] Ver logs de la API: `docker compose --env-file version.env --env-file cliso.env logs api`
- [ ] Parar: `docker compose --env-file version.env --env-file cliso.env down`
- [ ] Actualizar: sustituir la carpeta `Release\` por la nueva (conservando `cliso.env`) y ejecutar `install.bat` sin argumentos.

## Si algo falla

- **«ports are not available»**: el puerto está ocupado. Cambiarlo en `cliso.env` (`API_PORT`, `UI_PORT`, `MYSQL_PUBLISHED_PORT`) y repetir `install.bat`.
- **«Hace falta Docker Compose 2.23.1 o superior»**: actualizar Docker.
- **La web da 502**: la API no está arrancada o `--api` no apunta a ella (revisar IP y puerto).
- **Contraseña de MySQL**: no puede llevar comillas dobles, barras invertidas ni el símbolo del dólar.

## Limitaciones

- Las imágenes son de una sola arquitectura de CPU (la del equipo que las genera).
- La comunicación entre equipos va en HTTP sin cifrar.

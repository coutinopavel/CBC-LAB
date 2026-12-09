# PostgreSQL local y de pruebas

La API compone un pool PostgreSQL en `apps/api/src/server.ts`. El módulo `src/postgres/` contiene configuración, consulta de disponibilidad y transacciones. El proceso HTTP conserva liveness independiente de la base. El frontend continúa usando el repositorio en memoria.

## Versiones y entornos

La imagen oficial `postgres:18.7-bookworm` se fija por el digest del índice multiarch en [Compose](../../infrastructure/postgres/compose.yaml). El manifiesto ofrece Linux ARM64 y AMD64. La rama 18 tiene soporte hasta noviembre de 2030. El volumen de PostgreSQL 18 se monta en `/var/lib/postgresql`; la imagen administra el subdirectorio de datos por versión. [Soporte de PostgreSQL](https://www.postgresql.org/support/versioning/) · [Imagen oficial](https://hub.docker.com/_/postgres) · [Manifiestos por arquitectura](https://github.com/docker-library/official-images/blob/master/library/postgres)

| Entorno | Base | Puerto de host | Almacenamiento |
| --- | --- | --- | --- |
| Desarrollo | `cbc_lab_dev` | `127.0.0.1:55432` | Volumen nombrado, conserva el contenido al detener. |
| Pruebas | `cbc_lab_pruebas` | `127.0.0.1:55433` | Contenedor del perfil `pruebas` con tmpfs. Sus datos duran mientras esté en ejecución. |

La comunicación al puerto publicado escucha solo en loopback y usa autenticación SCRAM. El uso sin TLS se limita a los entornos locales sintéticos de esta fase. El healthcheck de Compose verifica que PostgreSQL acepte conexiones TCP. Readiness de la API comprueba además que su rol abre sesión y ejecuta una consulta.

## Roles técnicos y credenciales

| Rol | Uso |
| --- | --- |
| `cbc_admin` | Inicializa la instancia aislada y administra roles, base y configuración. |
| `cbc_migraciones` | Propietario de `cbc_infra`, con conexión y tablas temporales. Ejecuta las migraciones y sus concesiones específicas. |
| `cbc_app` | Conexión y uso de `cbc_infra`, lectura de la tabla técnica, consulta de vínculos y permisos acotados sobre Organización, prelogin y sesiones. Carece de privilegios administrativos y de permiso para modificar vínculos o el registro de migraciones. [Organización](ORGANIZACION.md#migración-y-roles) · [Identidad](IDENTIDAD.md#persistencia-y-configuración-local) |

Los valores predeterminados de Compose, del ejemplo y de CI son sintéticos y exclusivos del entorno local. Las alternativas de desarrollo se configuran con `CBC_PG_DEV_{ADMIN,APP,MIGRACIONES}_PASSWORD` en el proceso que ejecuta Compose. Para pruebas se usan los equivalentes `CBC_PG_TEST_*`. Los contenedores reciben estas variables durante la inicialización. En el volumen de desarrollo ya inicializado, cambiar variables no rota automáticamente las contraseñas.

El proceso de la API lee solo `CBC_PG_APP_PASSWORD`. El comando de migraciones lee `CBC_PG_MIGRACIONES_PASSWORD` de su proceso o de `apps/api/.env.migraciones`. Mantén esa credencial fuera de `apps/api/.env`; ambos archivos locales están excluidos de Git. Los scripts reciben el entorno del proceso con precedencia sobre sus archivos locales.

| Variable de la API y migraciones | Configuración |
| --- | --- |
| `CBC_PG_ENTORNO` | `desarrollo` por omisión o `pruebas`. Determina base y puerto predeterminado. |
| `CBC_PG_PORT` | Puerto local 1024–65535. Debe corresponder a `CBC_PG_DEV_PORT` o `CBC_PG_TEST_PORT` de Compose si se personaliza. |
| `CBC_PG_POOL_MAX` | 4 por omisión, de 1 a 16 conexiones por proceso. |
| `CBC_PG_TIMEOUT_MS` | 1000 ms por omisión, de 100 a 3000. Acota la adquisición y la ejecución SQL. El driver añade 250 ms al límite de espera de respuesta de consulta. |

## Operación

Desde la raíz, con Node 24 y Docker con Compose v2:

```sh
npm ci
docker compose -f infrastructure/postgres/compose.yaml up -d --wait postgres-dev
docker compose -f infrastructure/postgres/compose.yaml ps
docker compose -f infrastructure/postgres/compose.yaml logs --tail=50 postgres-dev

CBC_PG_MIGRACIONES_PASSWORD=cbc-demo-mig-desarrollo npm run migrate:api
CBC_PG_APP_PASSWORD=cbc-demo-app-desarrollo npm run dev:api
```

Desde otra terminal:

```sh
curl -i http://127.0.0.1:3001/api/v1/health
curl -i http://127.0.0.1:3001/api/v1/ready
docker compose -f infrastructure/postgres/compose.yaml stop postgres-dev
```

`/health` devuelve `200 {"estado":"ok"}` si el proceso atiende. `/ready` devuelve el mismo resultado si `SELECT 1` funciona con el rol de aplicación o `503 {"estado":"no_disponible"}` si falla. La adquisición más la espera de consulta pueden consumir hasta unos 2.25 s con valores predeterminados, sujeto a la planificación normal del proceso. El endpoint mide conexión y consulta, así que puede responder 200 antes de aplicar migraciones. Al cerrar, la API deja de aceptar solicitudes, espera las activas y drena el pool dentro del presupuesto de apagado.

## Pruebas y CI

```sh
npm run test:api
docker compose -f infrastructure/postgres/compose.yaml up -d --wait postgres-pruebas
CBC_PG_ENTORNO=pruebas CBC_PG_APP_PASSWORD=cbc-demo-app-pruebas \
  CBC_PG_MIGRACIONES_PASSWORD=cbc-demo-mig-pruebas npm run test:api:integration
docker compose -f infrastructure/postgres/compose.yaml stop postgres-pruebas
```

La integración exige una selección explícita de `pruebas` y verifica base, rol y rama del servidor en ambas sesiones antes de ejecutar escrituras. Usa tablas temporales para COMMIT y ROLLBACK, y el clúster de pruebas para las migraciones y fixtures organizacionales. GitHub Actions arranca únicamente el servicio de pruebas. El volumen nombrado de desarrollo queda fuera de este flujo.

## Migraciones y transacciones

`node-pg-migrate` aplica archivos ESM `AAAAMMDDNNNN_descripcion.js` de `apps/api/migraciones/`, ordenados por fecha e índice. Registra las versiones en `cbc_infra.migraciones` y usa una transacción para las pendientes y un bloqueo asesor. Tras la tabla técnica inicial se incorporan [Organización](ORGANIZACION.md) e [Identidad](IDENTIDAD.md#persistencia-y-configuración-local). Reejecutar el comando deja el registro intacto. Conserva las migraciones aplicadas. Ante un problema posterior al despliegue, prepara una migración compensatoria compatible o recupera un respaldo probado si es necesario. El comando disponible aplica cambios ascendentes. Un fallo SQL revierte la transacción de las migraciones pendientes. [node-pg-migrate](https://github.com/salsita/node-pg-migrate) · [Estrategia de evolución](VERSIONADO_Y_MIGRACIONES.md)

Usa parámetros `$1`, `$2` y valores separados para las consultas. Dentro de `enTransaccion`, ejecuta todas las operaciones y espera cada consulta con el mismo cliente. La función hace `BEGIN`, comprueba `COMMIT` e intenta `ROLLBACK` tras un fallo. Libera el cliente y descarta la conexión si quedó comprometida. Evita mezclar operaciones externas o reintentar automáticamente un COMMIT de resultado desconocido. [Pool de node-postgres](https://node-postgres.com/apis/pool) · [Transacciones de node-postgres](https://node-postgres.com/features/transactions)

## Revocación federada de sesiones

La migración ascendente `202612090002_cierre_federado.js` conserva las filas anteriores y agrega columnas opcionales de emisor, cliente, SID y antigüedad OIDC. Una referencia compuesta vincula el emisor de la sesión con la identidad externa. Los índices acotan por emisor y cliente las búsquedas por SID y vínculo. El rol de aplicación solo puede escribir los nuevos campos al crear una sesión.

`identidad_cierres_oidc` usa unicidad por emisor, cliente y hash del JTI. El rol de aplicación tiene lectura, inserción y borrado para retención, con revocación de sesiones mediante sus permisos previos. El bloqueo asesor de transacción usa el mismo ámbito para eventos y nuevos ingresos. Cubre el orden de operaciones incluso antes de existir una fila de sesión. Una excepción al actualizar sesiones revierte también el registro del evento y deja el reintento utilizable. [Modelo del cierre](IDENTIDAD.md#cierre-federado-servidor-a-servidor)

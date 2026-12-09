# Infraestructura local de Keycloak

**Alcance** Fase 2.0.3.1-A. Keycloak se seleccionó como dirección principal autohospedada, condicionada a validar seguridad, mantenimiento, recuperación y operación. Auth0 queda como respaldo administrado. El proveedor se prepara para uso sintético local. [Diseño de identidad](IDENTIDAD.md) · [Matriz](PROVEEDORES_DE_IDENTIDAD.md)

## Componentes y aislamiento

```mermaid
flowchart LR
    N["Prueba en loopback"] --> K["Keycloak sintético"]
    K --> P["Instancia PostgreSQL de identidad"]
    A["API CBC-LAB"] --> B["Instancia PostgreSQL del core"]
```

| Componente | Configuración |
| --- | --- |
| Keycloak | `quay.io/keycloak/keycloak:26.8.2-3`, fijado por digest en Compose. El sufijo `-3` es la revisión de la imagen con OpenJDK corregido que indica Keycloak. Su manifiesto incluye Linux ARM64 y AMD64. El servidor 26.8.2 está publicado como estable y admite OIDC, Code + PKCE y PostgreSQL 18. |
| Base de identidad | Instancia independiente con la misma imagen PostgreSQL 18.7 fijada que el core. Base `cbc_keycloak`, esquema `keycloak` y rol de ejecución `cbc_keycloak` sin privilegios administrativos. El bootstrap inicial usa el administrador PostgreSQL separado. |
| Redes | PostgreSQL de identidad escucha en una red interna del proyecto y carece de puerto publicado. Keycloak se conecta a esa red y publica solo su interfaz local de prueba. La red del core no se adjunta. El puerto de administración técnica y métricas de Keycloak permanece sin publicación. |
| Volúmenes | Desarrollo conserva su volumen PostgreSQL nombrado. Pruebas usa otro proyecto Compose, credenciales distintas y tmpfs en PostgreSQL. Al detener la base de pruebas se descarta ese estado efímero. Reiniciar únicamente Keycloak conserva el estado mientras su base siga disponible. |
| Salud | Compose espera que PostgreSQL acepte conexiones. El healthcheck de Keycloak consulta readiness por el puerto interno 9000 y comprueba HTTP 200. Métricas se habilitan para incluir la comprobación del pool de PostgreSQL. |

Se evaluó crear una base separada dentro de la instancia PostgreSQL existente. Compartirla requeriría acceso administrativo adicional y un procedimiento para clústeres cuyo volumen ya fue inicializado. Esta fase reutiliza la imagen y el patrón de roles, redes y readiness con una **instancia separada**. Esto conserva los roles, migraciones y volúmenes del core y evita compartir contraseñas o tablas con Keycloak.

La imagen anterior propuesta en el diseño documental se evaluó por compatibilidad. Para ejecución se fija explícitamente la revisión corregida `26.8.2-3`. Antes de considerar un despliegue futuro, revisar avisos, actualizaciones, recurso y restauración, y comprobar el JDK real de la imagen en cada plataforma. [Descargas de Keycloak](https://www.keycloak.org/downloads) · [Revisión de OpenJDK](https://www.keycloak.org/2026/11/java4shell-vulnerability-cve-2026-114938) · [Manifiesto](https://quay.io/v2/keycloak/keycloak/manifests/26.8.2-3) · [PostgreSQL soportado](https://www.keycloak.org/server/db) · [Healthchecks](https://www.keycloak.org/observability/health) · [Orden de arranque Compose](https://docs.docker.com/compose/how-tos/startup-order/)

## Realm y cliente sintéticos

| Ajuste | Desarrollo | Pruebas |
| --- | --- | --- |
| Proyecto Compose | `cbc-lab-identidad-dev` | `cbc-lab-identidad-pruebas` |
| Emisor | `http://127.0.0.1:18080/realms/cbc-lab-sintetico` | `http://127.0.0.1:18081/realms/cbc-lab-sintetico` |
| Origen web permitido | `http://127.0.0.1:3001` | `http://127.0.0.1:3101` |
| Redirect URI registrada | `http://127.0.0.1:3001/api/v1/identidad/retorno` | `http://127.0.0.1:3101/api/v1/identidad/retorno` |

El realm `cbc-lab-sintetico` usa un cliente confidencial `cbc-lab-web-local` con Authorization Code, PKCE S256 requerido y secreto inyectado desde el entorno. El único usuario del fixture es `usuario-sintetico`, con referencia de correo reservada y contraseña generada localmente. La configuración deshabilita registro público, recuperación pública en este entorno, flujo implícito, Direct Access Grants, Service Accounts, Device Authorization, CIBA, Token Exchange y emisión de refresh tokens para el cliente. Se conservan los roles técnicos internos que Keycloak crea por defecto, sin roles operativos de laboratorio. Los destinos son exactos y el callback está integrado en Express desde 2.0.3.1-B. [Guía OIDC](https://www.keycloak.org/securing-apps/oidc-layers) · [Configuración de clientes](https://www.keycloak.org/docs/latest/server_admin/index.html#_clients)

`start-dev` e importación con marcadores son solo para loopback y datos sintéticos. La importación en arranque omite un realm existente. Cambiar el archivo o sus variables no rota automáticamente usuarios, clientes o roles de una base inicializada. Para rotar sin eliminar volúmenes, usar el procedimiento administrativo autorizado. La configuración productiva requerirá HTTPS, límites operativos, un procedimiento de respaldo y restauración, rotación, MFA, revisión de redes y monitoreo. [Importación de Keycloak](https://www.keycloak.org/server/importExport) · [Configuración de producción](https://www.keycloak.org/server/configuration-production)

## Ejecución con Docker Compose

Requiere motor funcional y Compose v2.24.4 o posterior para `!override`. Ejecutar desde `infrastructure/keycloak/`. Crear un archivo por entorno con valores sintéticos aleatorios. El ejemplo versionado contiene solo nombres de variables. Los archivos `.env.dev` y `.env.pruebas` quedan ignorados. Usar el mismo archivo al volver a arrancar una base persistente. Evitar volcar variables o configuración interpolada a logs.

```sh
entorno=dev  # Cambiar a pruebas al preparar ese entorno.
(
  umask 077
  set -C
  valor() { openssl rand -hex 24; }
  {
    printf 'CBC_ID_PG_ADMIN_PASSWORD=%s\n' "$(valor)"
    printf 'CBC_ID_PG_PASSWORD=%s\n' "$(valor)"
    printf 'CBC_ID_ADMIN_USER=admin-sintetico-%s\n' "$(openssl rand -hex 4)"
    printf 'CBC_ID_ADMIN_PASSWORD=%s\n' "$(valor)"
    printf 'CBC_ID_OIDC_SECRET=%s\n' "$(valor)"
    printf 'CBC_ID_DEMO_PASSWORD=%s\n' "$(valor)"
  } > ".env.$entorno"
)
```

Comandos de desarrollo:

```sh
docker compose --env-file .env.dev -f compose.yaml config --quiet
docker compose --env-file .env.dev -f compose.yaml up -d --wait
docker compose --env-file .env.dev -f compose.yaml ps
docker compose --env-file .env.dev -f compose.yaml logs --tail=30 keycloak
(set -a; . ./.env.dev; set +a; python3 verificar.py dev)
docker compose --env-file .env.dev -f compose.yaml restart keycloak
docker compose --env-file .env.dev -f compose.yaml stop
```

Validación efímera:

```sh
docker compose --env-file .env.pruebas -f compose.yaml -f compose.pruebas.yaml config --quiet
docker compose --env-file .env.pruebas -f compose.yaml -f compose.pruebas.yaml up -d --wait
(set -a; . ./.env.pruebas; set +a; python3 verificar.py pruebas)
docker compose --env-file .env.pruebas -f compose.yaml -f compose.pruebas.yaml stop
```

El verificador de infraestructura usa Python 3 estándar. Restringe sus destinos a loopback, valida descubrimiento, emisor, JWKS y el requisito de PKCE y comprueba un ingreso con canje confidencial. Examina el callback sin contactar Express ni imprimir credenciales o tokens.

La prueba de aplicación se ejecuta con `npm run test:oidc:integration` desde la raíz. Requiere ambos proyectos de pruebas, la API de prueba con su puerto `3101` disponible, `CBC_PG_ENTORNO=pruebas`, las dos credenciales de rol del core de pruebas y las variables sintéticas `CBC_ID_DEMO_PASSWORD` y `CBC_ID_OIDC_SECRET` del realm de pruebas. Aplica las migraciones ascendentes del core de pruebas, comprueba la identidad por el protocolo OIDC y retira las referencias sintéticas que crea. [Configuración y ciclo de sesión](IDENTIDAD.md)

## Alternativas de validación

Si falta motor Docker, usar una distribución oficial temporal de Keycloak y un JDK 21 corregido sobre macOS ARM64 con un clúster PostgreSQL exclusivo de pruebas, configurando todas las escuchas en loopback. Esto valida el proveedor y su persistencia sin certificar el contenedor. Para cerrar Compose en ambos sistemas, usar un equipo ARM64 con motor autorizado y un runner Linux AMD64 aislado, o un equipo remoto ya administrado. La prueba debe incluir el digest fijado, inicio ordenado, healthcheck, red interna, importación del realm, reinicio y persistencia del volumen de desarrollo.

## Piloto de cierre federado

El realm sintético declara Back-Channel Logout con SID requerido, cliente confidencial, cierre por el canal del navegador desactivado y `use.refresh.tokens=false`. Compose inyecta la URI de destino. En el perfil de Colima validado, el contenedor alcanza a Express por `host.lima.internal`. Desarrollo usa el puerto de API 3001 y pruebas el 3101. El emisor y el retorno OIDC conservan sus orígenes registrados. La aplicación habilita el receptor mediante `CBC_OIDC_BACKCHANNEL=sid`.

La importación de Keycloak no reconfigura un realm persistente que ya exista. Para actualizar uno anterior, verificar por separado su cliente sintético y aplicar la configuración autorizada por el canal administrativo. Mantener los volúmenes de desarrollo y utilizar un proyecto efímero para el ensayo. Otros motores Docker requieren prevalidar la conectividad y ajustar la URI interna de forma explícita.

El comando `npm run test:oidc:integration` conserva los siete escenarios originales. Establecer `CBC_OIDC_PRUEBAS_FEDERADAS=true` para añadir entrega real y rotación del firmante con el cliente de pruebas configurado, la API de prueba en el puerto 3101 y las credenciales administrativas sintéticas disponibles por variables. El ensayo opcional de fallos usa `CBC_ID_CONTROL_PRUEBAS` con la ruta de un ejecutable local que acepta `postgres-pausa`, `postgres-reanuda`, `keycloak-detiene` y `keycloak-arranca`. Vincular esas operaciones exclusivamente a los contenedores efímeros del ensayo. [Resultados por evento](../reports/FASE_2_0_3_2_B.md)

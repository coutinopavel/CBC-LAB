# CBC-LAB · Fase 2.0.3.1-A-V · Validación local con Colima

**9 de diciembre de 2026.** PostgreSQL y Keycloak se ejecutaron en contenedores Linux ARM64 en el perfil dedicado `cbc-lab`. Pasaron las 65 pruebas existentes, lint, comprobación de tipos y los dos builds. La ejecución Linux AMD64 queda pendiente de un equipo nativo autorizado. La consolidación mediante commits y la integración OIDC en Express requieren autorizaciones separadas. La publicación remota permanece bloqueada por el dictamen aprobado del hallazgo histórico.

## Herramientas, aislamiento y recursos

| Componente | Configuración efectiva |
| --- | --- |
| Equipo anfitrión | macOS 26.7.3 en Apple Silicon, 16 GiB de RAM y alrededor de 120 GiB disponibles antes del ensayo. |
| Herramientas | Homebrew instaló Colima 0.10.3 y Docker CLI 29.10.1, con Lima 2.3.0 como dependencia. Se reutilizó Docker Compose 2.40.3 independiente desde un directorio temporal. |
| Máquina virtual | Perfil `cbc-lab`, Apple Virtualization Framework (`vz`), Linux `aarch64`, 4 vCPU, 6 GiB configurados y 5.772 GiB utilizables. Disco de datos de 40 GiB, además del disco del sistema de la VM. Motor Docker 29.5.2. |
| Plataforma observada | Las imágenes de los contenedores de PostgreSQL y Keycloak se identificaron como `linux/arm64` en el motor, sobre una VM ARM64. El ensayo usó esas imágenes de forma nativa. |
| Exposición | Docker y el host confirmaron los puertos previstos en loopback: PostgreSQL del core `55432` y `55433`, y Keycloak `18080` y `18081`. PostgreSQL de identidad y la interfaz de gestión de Keycloak quedaron dentro de Docker. |
| Montajes | La VM recibió únicamente la copia técnica de solo lectura. La copia partió de `HEAD` y añadió por ruta explícita los seis archivos de infraestructura de Keycloak necesarios. Los archivos de entorno sintético quedaron fuera del montaje de la copia técnica y se usaron desde el host. Se limitaron los permisos de esa área y se omitieron originales, extracciones, exportaciones, borradores y el historial. No se cambió el contexto Docker activo ni se intervino UTM. |

**Consumo observado.** Con los dos PostgreSQL del core y el par de identidad de desarrollo activos, la VM usó 1 066 MiB de RAM, con 4 843 MiB disponibles y sin swap. La lectura de Docker por contenedor fue de 443.5 MiB para Keycloak, 49.89 MiB para PostgreSQL de identidad, 78.49 MiB para PostgreSQL del core de pruebas y 26.38 MiB para el de desarrollo. En esa misma muestra, el consumo de CPU por contenedor fue de 0 % a 4.37 %. El disco Docker registró 1.7 GiB usados, 36 GiB disponibles y 5 % de ocupación. El perfil de identidad de pruebas se ejecutó después de detener el de desarrollo. Las cifras describen una muestra puntual con carga sintética y no establecen picos ni capacidad de producción.

Al finalizar se detuvieron los servicios y el perfil Colima. Se comprobó el cierre de los cuatro puertos y se verificó que los volúmenes persistentes del core y de identidad seguían presentes antes de detener la VM.

## PostgreSQL

Se usó `postgres:18.7-bookworm@sha256:e742a2668255221388004f3a42b6150a2103f5054ab3a4a93ae9e4f01e551c35`.

| Comprobación | Resultado |
| --- | --- |
| Compose, bootstrap y salud | Los dos PostgreSQL del core alcanzaron `healthy`. Se verificó SCRAM y la conectividad con los roles esperados. |
| Migraciones, roles y privilegios | Se aplicaron las dos migraciones en desarrollo. La suite confirmó idempotencia, restricciones, privilegios por columna y ausencia de DDL y de privilegios administrativos para el rol de aplicación. |
| Transacciones | La suite verificó confirmación y reversión, liberación del cliente y descarte de una conexión fallida. |
| Separación | Desarrollo y pruebas usaron bases, puertos, credenciales y almacenamiento diferenciados. Se rechazaron credenciales cruzadas. El core rechazó además la credencial de identidad y los proyectos de core e identidad usaron redes distintas. |
| Persistencia y cierre | Desarrollo conservó el clúster y su estado técnico al parar y arrancar el contenedor. El PostgreSQL de pruebas usa almacenamiento efímero. La API compilada cerró mediante SIGTERM con código 0. |
| Readiness | Liveness de la API se mantuvo en HTTP 200. Readiness cambió de 200 a 503 al detener PostgreSQL y recuperó 200 al volver a arrancar. |

## Keycloak

Se usó `quay.io/keycloak/keycloak:26.8.2-3@sha256:7e66a96e4739239070aeaf72e4c5decf0f7f682cfc725b9f7ea2b336eaba38b3` con OpenJDK 21.0.13.1. Los perfiles de desarrollo y de pruebas alcanzaron `healthy` en Keycloak y PostgreSQL de identidad. Readiness de Keycloak devolvió HTTP 200 e informó que el pool de base estaba disponible. El realm sintético se importó en cada base de identidad, con cliente confidencial, PKCE S256 y flujos directo e implícito deshabilitados. El rol del proveedor carecía de privilegios de administración, de acceso a la base por defecto y de esquemas propios del core.

En ambos perfiles, `verificar.py` comprobó descubrimiento, coincidencia exacta del emisor y endpoints, JWKS, rechazo de la solicitud sin desafío PKCE y de una URI de retorno no registrada. El usuario sintético completó el flujo de código, con comprobación del estado recibido y canje con PKCE S256 y autenticación del cliente. Tras reiniciar Keycloak se conservaron los identificadores de las claves de JWKS y el ingreso volvió a funcionar. Desarrollo conservó también realm y claves al parar y arrancar el proyecto completo con su volumen. La base de pruebas es efímera y la conservación de claves se comprobó mientras esa base seguía activa.

El canje emitió ID token y access token. La ausencia de refresh token coincide con el atributo del cliente `use.refresh.tokens=false`, comprobado en el realm y en la configuración efectiva de ambas bases. El código de Keycloak consulta ese atributo al decidir si habilita su emisión. Se conserva la estrategia aprobada de sesión web local sin renovación OAuth automática. [Configuración del cliente en Keycloak 26.8.2](https://github.com/keycloak/keycloak/blob/26.8.2/services/src/main/java/org/keycloak/protocol/oidc/OIDCAdvancedConfigWrapper.java#L187-L190) · [Diseño de identidad](../backend/IDENTIDAD.md)

## Regresión, archivos y Git

| Validación | Resultado |
| --- | --- |
| Instalación técnica | `npm ci --offline --no-audit` con el lockfile y Node.js 24.23.0. Se aprovechó la caché disponible. |
| Frontend | 39 de 39 pruebas. `npm run lint`, `npm run typecheck` y `npm run build` satisfactorios. |
| API | 14 de 14 pruebas. `npm run lint:api`, `npm run typecheck:api` y `npm run build:api` satisfactorios. |
| Integración | 12 de 12 pruebas con PostgreSQL real en Docker. Total sin fallos ni omisiones: 65 pruebas. |
| Confidencialidad | Los builds contienen los artefactos web o JavaScript esperados. Los 28 archivos internos siguen excluidos y los dos borradores preexistentes siguen sin seguimiento. Ninguno se montó ni se copió para las pruebas. |
| Integridad | `git fsck --full --no-dangling` y `git diff --check` satisfactorios. El índice sigue vacío. |

El punto local sigue siendo `12366120dfab610b3176f68b539d2a15c5b5035b`, con diez commits por delante de la referencia de seguimiento local `origin/main`. Se conservó la referencia local de recuperación. El respaldo cifrado AES-256 y los informes privados permanecen bajo custodia local y quedaron fuera del ensayo y del conjunto candidato a publicación. El hallazgo sigue clasificado como identificador interno de sensibilidad indeterminada. Cualquier investigación adicional queda sujeta a nueva información del responsable.

Esta fase actualizó `ROADMAP.md`, `PROJECT_STATE.md`, `DECISIONS.md` y `CURRENT_TASK.md` y añadió este informe. El árbol conserva los cambios previos de documentación, infraestructura, código y borradores. La validación se acotó deliberadamente a la base saneada y a la infraestructura pertinente de Keycloak, por lo que los cambios locales ajenos quedaron fuera de la regresión.

## Procedimiento pendiente para Linux AMD64 nativo

1. Obtener autorización para un anfitrión o runner Linux x86-64 de ejecución nativa. Registrar arquitectura del host y del motor Docker, confirmar `x86_64` y registrar la versión de Compose. Mantener el acceso en loopback y usar una copia técnica y secretos sintéticos independientes.
2. Usar los archivos Compose y los dos digests de índice de este informe. Registrar el descriptor AMD64 de cada índice y comprobar `linux/amd64` mediante `docker image inspect` en las imágenes realmente ejecutadas. No forzar otra plataforma.
3. Repetir el arranque del core de desarrollo y pruebas, bootstrap, roles, migraciones, integración, readiness y persistencia. Arrancar por separado los proyectos de identidad, verificar OpenJDK, healthchecks, realm y base, ejecutar `verificar.py` en ambos entornos y comparar las claves antes y después de reiniciar. Conservar los volúmenes. [Plan de contenedores](PLAN_VALIDACION_CONTENEDORES.md) · [Manual de Keycloak](../backend/KEYCLOAK_LOCAL.md)
4. Guardar estados y medidas sin credenciales, tokens ni volcados de configuración. Cerrar AMD64 con evidencia de arranque y pruebas nativas. La disponibilidad de manifiestos y la emulación quedan como comprobaciones de alcance distinto y el CI remoto queda pendiente.

## Limitaciones y propuesta para Express

La validación usa HTTP local, credenciales sintéticas y un solo equipo ARM64. Quedan por validar AMD64, TLS y topología de producción, capacidad bajo carga, CI y el ciclo completo de sesión en Express. El Compose reutilizado es temporal. Una futura instrucción de puesta en marcha debe especificar dónde obtener una versión compatible y cómo comprobar su versión.

Para la fase 2.0.3.1-B, propongo aprobar primero una biblioteca OIDC mantenida y acotar el piloto a un emisor exacto por entorno y un cliente confidencial. El servidor debe mantener transacciones de inicio de un solo uso con `state`, `nonce` y verificador PKCE S256, realizar el canje y validar firma, emisor, audiencia y expiración mediante descubrimiento y JWKS del proveedor permitido. Debe resolver `(issuer, subject)` a un UUID interno mediante un vínculo explícito y comprobar su estado. La sesión opaca de CBC-LAB debe quedar bajo control del servidor, con expiración, revocación, cookie segura y controles CSRF. Priorizar pruebas de callbacks repetidos o inválidos, falta de vínculo, baja de usuario, indisponibilidad del proveedor y limpieza local de sesión. El piloto conserva el diseño sin renovación OAuth automática y sin autorización de negocio. La aprobación independiente de 2.0.3.1-B puede evaluarse con la evidencia ARM64 disponible. [Diseño de integración y contratos](../backend/IDENTIDAD.md)

# CBC-LAB · Plan de validación de contenedores

**Fase 2.0.3.1-A-R. Estado documental.** La ejecución nativa de Keycloak en macOS ARM64 ya fue aprobada funcionalmente. La ejecución mediante Compose, las imágenes en Linux ARM64/AMD64 y CI remoto siguen pendientes. Los comandos operativos de este documento se proponen para una autorización posterior.

## Entorno y evidencia existente

macOS 26.7.3 en Apple Silicon ARM64, 16 GiB de RAM, 69 % de memoria libre según la lectura puntual de `memory_pressure -Q` y alrededor de 120 GiB disponibles en el volumen. Homebrew está presente. Se encontró UTM como aplicación instalada y el binario Compose independiente 2.40.3. Docker CLI, Colima y OrbStack no están en el PATH. No se encontró el socket Docker estándar ni un motor funcional identificado. Las máquinas de UTM quedaron intactas.

| Evidencia | Cobertura |
| --- | --- |
| Ejecución nativa anterior | Keycloak 26.8.2 con JDK corregido y PostgreSQL 18.7 sobre macOS ARM64. Ingreso sintético, PKCE S256 y persistencia tras reinicio de Keycloak. |
| Manifiestos OCI fijados | Confirman que se ofrecen imágenes Linux ARM64 y AMD64 y permiten fijarlas por digest. |
| Compose CLI 2.40.3 | Validación estática de configuración. Arranque, healthchecks, montajes y volúmenes en contenedor siguen pendientes. |

[Informe 2.0.3.1-A](FASE_2_0_3_1_A.md) · [Manual de Keycloak](../backend/KEYCLOAK_LOCAL.md) · [Manual PostgreSQL](../backend/POSTGRESQL.md)

## Comparación y recomendación

| Opción | Compatibilidad ARM64 y Compose | Memoria, instalación y licencia | Operación y reproducibilidad |
| --- | --- | --- | --- |
| **Colima con Docker CLI** | Apple Silicon y macOS 13+. Docker Engine en una VM Linux, cliente Docker y Compose instalados por separado. | CPU, RAM y disco configurables. Propuesta inicial de 4 CPU, 6 GiB y 40 GiB, sujeta a medición. Colima usa MIT y Compose Apache 2.0. Instala mediante Homebrew y requiere virtualización. [Colima](https://github.com/abiosoft/colima) · [Compose en Homebrew](https://formulae.brew.sh/formula/docker-compose) | Perfil separado, montaje acotado y contexto explícito. Registrar versiones, VM y digests. Probar los montajes de SQL y realm y limitar PostgreSQL y Keycloak a los puertos locales previstos. |
| **Docker Desktop** | Distribución oficial para Apple Silicon con Docker y Compose integrados. Verificar compatibilidad de la versión elegida con el sistema y las reglas Compose de esta fase. | El límite de RAM predeterminado es el 50 % del host, alrededor de 8 GiB en este equipo. El fabricante pide al menos 4 GB de RAM y una versión de macOS soportada. El uso gratuito para empresas pequeñas exige menos de 250 empleados **y** menos de USD 10 millones de ingresos anuales. Confirmar elegibilidad y licencia. [Instalación](https://docs.docker.com/desktop/setup/install/mac-install/) · [Recursos](https://docs.docker.com/desktop/settings-and-maintenance/settings/#advanced) · [Licencia](https://docs.docker.com/subscription-billing/desktop-license/) | Versiones integradas y configuración gráfica. La app puede activar su contexto al arrancar. Restringir carpetas compartidas a la copia técnica y registrar motor, memoria, imágenes y plataforma. |
| **OrbStack** | Apple Silicon y Compose integrado. El cask consultado exige macOS 14 o posterior. | El fabricante documenta memoria bajo demanda, con límite predeterminado de hasta 8 GB. Uso personal no comercial gratuito y plan aplicable para trabajo empresarial. [Instalación](https://docs.orbstack.dev/install) · [Compose](https://docs.orbstack.dev/quick-start) · [Memoria](https://docs.orbstack.dev/settings#memory-limit) · [Licencia](https://docs.orbstack.dev/licensing) | Alternativa si se aprueba su uso. Verificar volúmenes, contexto, montajes y loopback. Las cifras de eficiencia del proveedor carecen de medición local. |

**Recomendación.** Colima con perfil nuevo dedicado, runtime Docker y Compose compatible con `!override` y `!reset`. Aprovecha Homebrew, permite dimensionar recursos de forma explícita y cubre Linux ARM64. Para Linux AMD64, usar un host nativo autorizado. Docker Desktop u OrbStack son alternativas si se aprueba su licencia y configuración. Medir presión de memoria, consumo por servicio y tiempo de arranque durante el ensayo. [Combinación de archivos Compose](https://docs.docker.com/reference/compose-file/merge/)

### Instalación propuesta

Tras autorización, preparar una copia exclusivamente técnica, con los archivos de Compose, fixtures revisados y el código que requieren las 65 pruebas. Excluir el historial Git, documentos, extracciones, dos borradores, archivos efectivos de entorno y cambios ajenos al caso de prueba. Montar solo esa copia y verificar que el perfil propuesto todavía no existe. Evitar red puente, SSH agent y montajes del repositorio original.

```sh
# Opción recomendada tras autorizar instalación y creación de un perfil nuevo.
brew install colima docker docker-compose
colima list
test -d "${copia_tecnica:?Indicar una ruta técnica revisada y sin originales}"
colima start cbc-lab-validacion --runtime docker --arch aarch64 --vm-type vz \
  --cpus 4 --memory 6 --disk 40 --activate=false --ssh-config=false \
  --mount "$copia_tecnica"
contexto=colima-cbc-lab-validacion
docker --context "$contexto" version
docker --context "$contexto" info --format '{{.OSType}}/{{.Architecture}}'
docker-compose version
```

El montaje omite el sufijo de escritura `:w`. Revisar los montajes efectivos con la versión instalada. Para trabajar sin cambiar el contexto activo, elegir el contexto del nuevo perfil y usar su socket con el Compose independiente. En Desktop, OrbStack o Linux con el complemento, `compose() { motor compose "$@"; }` sustituye el wrapper independiente. [Opciones de Colima](https://github.com/abiosoft/colima/blob/main/cmd/start.go) · [Variables y contextos de Docker CLI](https://docs.docker.com/reference/cli/docker/)

```sh
motor() { docker --context "$contexto" "$@"; }
socket=$(docker context inspect "$contexto" --format '{{.Endpoints.docker.Host}}')
case "$socket" in
  unix://*) test -S "${socket#unix://}" || exit 1 ;;
  *) exit 1 ;;
esac
compose() { env -u DOCKER_CONTEXT DOCKER_HOST="$socket" docker-compose "$@"; }
```

Comandos de alternativas tras la aprobación de licencia. Elegir solo uno de los dos caminos y revisar montajes, contexto y puertos. [Docker Desktop en Homebrew](https://formulae.brew.sh/cask/docker-desktop) · [OrbStack en Homebrew](https://formulae.brew.sh/cask/orbstack)

```sh
# Docker Desktop
brew install --cask docker-desktop
open -a Docker

# OrbStack
brew install --cask orbstack
open -a OrbStack
```

## Procedimiento posterior

### 1. Plataforma, manifiestos y puertos

Registrar versión del motor y Compose, arquitectura de host y VM, arquitectura de cada imagen ejecutada y uso de emulación. Revisar puertos `55432`, `55433`, `18080` y `18081` antes del arranque y confirmar publicación exclusivamente en `127.0.0.1`. El puerto de gestión de Keycloak y PostgreSQL de identidad no deben publicarse. Mantener el trazado de comandos desactivado al manejar credenciales.

```sh
motor info --format '{{.OSType}}/{{.Architecture}}'
compose version
pg='postgres:18.7-bookworm@sha256:e742a2668255221388004f3a42b6150a2103f5054ab3a4a93ae9e4f01e551c35'
kc='quay.io/keycloak/keycloak:26.8.2-3@sha256:7e66a96e4739239070aeaf72e4c5decf0f7f682cfc725b9f7ea2b336eaba38b3'
motor manifest inspect "$pg"
motor manifest inspect "$kc"
```

Comparar el digest de índice con Compose y registrar el digest del descriptor de plataforma. En el daemon, consultar solo campos de imagen, estado, redes, plataforma y puertos, sin volcar `Config.Env`. [Docker manifest inspect](https://docs.docker.com/reference/cli/docker/manifest/inspect/) · [Revisión de JDK de Keycloak](https://www.keycloak.org/2026/11/java4shell-vulnerability-cve-2026-114938)

### 2. PostgreSQL del core

Desde la raíz de la copia técnica, usar Node 24 y perfiles sintéticos con las credenciales del manual. Confirmar la base y el rol destino antes de ejecutar migraciones.

```sh
core() { compose -p cbc-lab-postgres -f infrastructure/postgres/compose.yaml "$@"; }
core config --quiet
core up -d --wait postgres-dev
core --profile pruebas up -d --wait postgres-pruebas
core ps
```

Verificar bootstrap SCRAM, roles sin privilegios administrativos innecesarios y separación de `cbc_lab_dev` y `cbc_lab_pruebas`. Correr el comando de migraciones con el rol migrador y `npm run test:api:integration` con `CBC_PG_ENTORNO=pruebas` y credenciales sintéticas del perfil correspondiente. Comprobar liveness y readiness de la API al variar la disponibilidad del PostgreSQL del core. Detener y volver a arrancar solo `postgres-dev` con el mismo proyecto y confirmar la persistencia de su tabla técnica. El perfil de pruebas usa almacenamiento efímero y pierde el estado al detener su base. [Migraciones y pruebas de PostgreSQL](../backend/POSTGRESQL.md#migraciones-y-transacciones)

### 3. Keycloak y PostgreSQL de identidad

Generar dos archivos de entorno sintéticos con secretos distintos siguiendo el manual. Guardarlos en un directorio privado del host fuera del montaje de la VM, pasando sus rutas con `--env-file`. Compose inyectará únicamente los valores configurados en cada contenedor. Registrar `config --quiet`, sin guardar salidas interpoladas.

```sh
id_dev() {
  compose -p cbc-lab-identidad-dev --env-file "$env_id_dev" \
    -f infrastructure/keycloak/compose.yaml "$@"
}
id_pruebas() {
  compose -p cbc-lab-identidad-pruebas --env-file "$env_id_pruebas" \
    -f infrastructure/keycloak/compose.yaml \
    -f infrastructure/keycloak/compose.pruebas.yaml "$@"
}
id_dev config --quiet
id_pruebas config --quiet
id_dev up -d --wait
id_pruebas up -d --wait
id_dev ps
id_pruebas ps
```

| Caso | Evidencia requerida |
| --- | --- |
| Arranque y bootstrap | PostgreSQL healthy antes de que Keycloak arranque. Keycloak healthy y readiness interno en 9000 con pool disponible. Confirmar que se ejecutó el SQL en la base de identidad y que el realm se importó desde el montaje de solo lectura en un entorno limpio. |
| Segregación | Base de identidad en red interna y sin puerto publicado. Verificar que `cbc_keycloak` opera en su esquema con privilegios limitados, que el rol del core no existe en el clúster de identidad y que la credencial de Keycloak se rechaza en el clúster del core. Comparar credenciales solo en memoria y reportar éxito o fallo. |
| Descubrimiento y JWKS | Emisor exacto `http://127.0.0.1:18080/realms/cbc-lab-sintetico` o `http://127.0.0.1:18081/realms/cbc-lab-sintetico`, según el entorno. Descubrimiento válido y claves públicas JWKS disponibles. |
| Code + PKCE | `verificar.py` completa ingreso sintético y canje confidencial con S256. El proveedor rechaza una URI no registrada y una solicitud sin PKCE. Confirmar registro público y flujos innecesarios deshabilitados. |
| Reinicio y persistencia | Guardar en memoria el conjunto de identificadores de claves públicas del JWKS. Reiniciar Keycloak en desarrollo, esperar healthy y repetir el verificador. Detener y levantar el proyecto de desarrollo con el mismo volumen y confirmar iguales claves e ingreso. En pruebas, verificar reinicio de Keycloak mientras PostgreSQL sigue activo y registrar la caducidad del tmpfs al detener esa base. |

Usar los archivos sintéticos de confianza en un subshell y con trazado desactivado. Para el reinicio de desarrollo, usar después `id_dev restart keycloak` y `id_dev up -d --wait`. Al cerrar, detener servicios con `stop` y conservar volúmenes nombrados. [Comandos del proveedor local](../backend/KEYCLOAK_LOCAL.md)

```sh
(set +x; set -a; . "$env_id_dev"; set +a; python3 infrastructure/keycloak/verificar.py dev)
(set +x; set -a; . "$env_id_pruebas"; set +a; python3 infrastructure/keycloak/verificar.py pruebas)
```

### 4. ARM64 y AMD64

- **ARM64 en VM Linux sin traducción de CPU.** Ejecutar el flujo completo en el host macOS ARM64 con VM Linux ARM64. Registrar `linux/arm64` para las imágenes y la arquitectura del daemon y de la VM. Es una evidencia distinta de la ejecución nativa anterior sobre macOS.
- **AMD64 nativo.** Repetir en un equipo Linux x86-64 o runner aislado autorizado, con los mismos digests y una copia técnica revisada. Verificar x86-64 del equipo y `linux/amd64` de las imágenes. Transferir código a otro equipo requiere autorización. El dictamen actual bloquea publicar el historial para disparar CI. [Tipos de runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
- **AMD64 emulado.** Rosetta o QEMU en un perfil alterno autorizado pueden aportar una prueba exploratoria con `DOCKER_DEFAULT_PLATFORM=linux/amd64`. Confirmar la imagen efectiva y registrar el uso de traducción. La ejecución sobre CPU AMD64 nativa queda pendiente si solo se usa esta modalidad.

Para cada servicio, se puede consultar la arquitectura efectiva de la imagen sin mostrar el entorno. Ejemplo de Keycloak en desarrollo:

```sh
contenedor=$(id_dev ps -q keycloak)
imagen=$(motor container inspect --format '{{.Image}}' "$contenedor")
motor image inspect --format '{{.Os}}/{{.Architecture}}' "$imagen"
```

### Cierre futuro

Registrar cada caso por arquitectura y modo de ejecución. Validar integridad del contenido y correr lint, tipos, builds y pruebas sobre una copia técnica de la línea aprobada. Criterio de referencia, 39 pruebas del frontend, 14 de API y 12 de integración. Si los cambios funcionales que están fuera de esta fase afectan el resultado local, evaluarlos por separado.

```sh
npm run lint && npm run typecheck && npm run test && npm run build
npm run lint:api && npm run typecheck:api && npm run test:api && npm run build:api
# Tras confirmar el destino sintético y cargar las variables aprobadas:
npm run test:api:integration
```

**Autorizaciones al redactar el plan.** Instalación de Colima o de una alternativa, creación del perfil limitado, ejecución de contenedores y uso de un host AMD64 autorizado. La autorización de integración OIDC en Express se gestiona por separado. Consulta los resultados del ensayo posterior en el [informe ARM64](FASE_2_0_3_1_A_V.md).

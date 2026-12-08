# Fase 2.0.1 · Infraestructura PostgreSQL

**Estado** Implementación validada contra PostgreSQL 18.7 real, pendiente de revisión, ejecución del contenedor y autorización de consolidación.

## Consolidación previa

La Fase 2.0.0 quedó aprobada y consolidada en `26d21995e799b5f2815d933f0c2e91c3be9567f8` con el mensaje `feat: establish CBC-LAB backend foundation`. El padre es `50ff23758fca2b68136947a51ecec46bd6c8239d`. Antes del commit se repitieron lint, tipos, build y las 39 pruebas del frontend y 9 de la API. El staging explícito incorporó los 27 archivos autorizados. Los 28 archivos internos y los dos borradores preexistentes quedaron fuera del índice.

## Arquitectura y cambios

`server.ts` compone la fábrica Express con el pool local. `/api/v1/health` comprueba el proceso y `/api/v1/ready` consulta PostgreSQL. El adaptador de transacciones conserva un cliente, propaga el fallo original y devuelve o descarta la conexión según su estado. El comando de migración tiene su propia identidad. Compose y CI mantienen separados desarrollo y pruebas.

| Ruta | Resultado |
| --- | --- |
| `infrastructure/postgres/` | Compose y bootstrap SQL, base persistente de desarrollo, clúster efímero de pruebas, healthcheck TCP y publicación en loopback. |
| `apps/api/src/postgres/` | Configuración tipada, pool, disponibilidad y transacciones. |
| `apps/api/migraciones/`, `apps/api/scripts/` | Migración técnica, registro con orden y bloqueo y comando ascendente. |
| `apps/api/src/`, `apps/api/.env.example`, manifiestos y lockfile | Composición de arranque, readiness, cierre, configuración sintética y comandos. |
| `apps/api/test/`, `.github/workflows/validacion.yml` | Pruebas unitarias y HTTP, siete casos de integración y servicio aislado de CI. |
| `.agents/skills/cbc-lab-database/`, `AGENTS.md` | Instrucciones de roles, transacciones, migraciones y verificación con una instancia de pruebas. |
| `docs/backend/`, gestión del proyecto y README | Manual operativo, estados, decisiones y evidencia. |

### Versiones y decisiones

- Host macOS 26.7.3 ARM64, Node 26.13.1 y npm 11.20.0. Validación limpia con Node 24.23.0 y npm 11.20.0, como referencia de CI. Al inicio, 5432, 55432 y 55433 estaban libres. Los procesos temporales se cerraron al terminar.
- PostgreSQL **18.7** en la imagen oficial `18.7-bookworm` fijada por el digest `sha256:e742a2668255221388004f3a42b6150a2103f5054ab3a4a93ae9e4f01e551c35`. El índice del registro confirmó `linux/amd64` y `linux/arm64`. [Política de soporte](https://www.postgresql.org/support/versioning/) · [Arquitecturas de la imagen](https://github.com/docker-library/official-images/blob/master/library/postgres)
- `pg@8.23.1` se eligió por su pool, consultas parametrizadas y control explícito de transacciones. `@types/pg@8.23.1` tipa la integración. `node-pg-migrate@9.0.1` se usa como dependencia de desarrollo por su registro de versiones, verificación de orden, bloqueo y aplicación transaccional. El registro de dependencias existente permanece idéntico excepto por el manifiesto del workspace de API. [Pool](https://node-postgres.com/apis/pool) · [Herramienta de migraciones](https://github.com/salsita/node-pg-migrate)
- `cbc_admin` administra el clúster, `cbc_migraciones` posee `cbc_infra` y `cbc_app` recibe conexión, uso del esquema y lectura técnica explícita. El único cambio de esquema inicial crea `cbc_infra.version_infraestructura` con una fila sintética. El comando conserva el historial y aplica migraciones hacia delante. [Roles, comandos y recuperación](../backend/POSTGRESQL.md)
- Se añadió `cbc-lab-database`. La configuración Compose tiene un único propósito operativo y quedó cubierta por la misma skill. Una skill de infraestructura separada se aplazó hasta que haya responsabilidades distintas. Codex CLI `0.173.0-alpha.4.1` detectó las diez skills habilitadas desde la raíz y desde `apps/api`.

## Evidencia y criterios de aceptación

| Criterio | Resultado |
| --- | --- |
| Instalación reproducible y regresiones | `npm ci --offline --no-audit` en copia aislada. Lint, TypeScript y build satisfactorios en ambos paquetes. 39 pruebas de frontend, 12 de API y 7 de integración. Las 48 previas continúan pasando. `npm audit` reportó cero vulnerabilidades. |
| PostgreSQL real | El binario ARM64 18.7 se extrajo temporalmente y ejecutó en un clúster de pruebas en `127.0.0.1:55433`. Se aplicó el SQL del bootstrap con variables equivalentes a las de psql. Se comprobó base, rol, versión, lectura parametrizada, rechazo de acceso inválido, saturación del pool y respuesta posterior a la liberación. |
| COMMIT, ROLLBACK y pérdida de conexión | El valor confirmado permaneció tras revertir una segunda escritura. El pool devolvió la conexión sana y descartó la sesión desconectada cuando falló el rollback. Una nueva consulta confirmó recuperación. |
| Migraciones y privilegios | Aplicación inicial de una migración; reaplicación sin cambios. El registro de migraciones contiene una entrada. La aplicación leyó la versión técnica con permisos explícitos y recibió `42501` al intentar DDL. |
| Liveness y readiness | Con la API compilada, `/health` y `/ready` devolvieron 200. Al detener PostgreSQL, `/health` siguió en 200 y `/ready` devolvió 503 con `{"estado":"no_disponible"}`. Se comprobó correlación y cierre por `SIGTERM` con código 0. |
| Compose y CI | Compose CLI 2.40.3 temporal validó y renderizó ambos servicios, perfil y puertos de loopback, volumen y tmpfs. Sin motor Docker local, quedan pendientes el arranque del contenedor y la ejecución hospedada de CI. El workflow versionado prepara el servicio de pruebas. |
| Confidencialidad | Los originales y extracciones no se abrieron. Inventario de 28 archivos excluido de Git y de las distribuciones. Los dos borradores locales y las tres plantillas se conservaron. |

## Riesgos y límites

- La ejecución en contenedor queda pendiente, incluido el recorrido de inicialización de la imagen, el healthcheck y la persistencia del volumen. El test nativo valida PostgreSQL y el SQL, y la verificación de Compose valida el manifiesto.
- Readiness comprueba la conexión, sin indicar el nivel de migración. El proceso usa credenciales sintéticas y conexión loopback. La rotación del volumen de desarrollo requiere un procedimiento explícito. No hay persistencia de negocio, identidad, autorización por sede ni auditoría.
- Un corte de red durante COMMIT puede dejar el resultado desconocido para el cliente. Los casos de uso futuros deben definir su política de idempotencia antes de reintentar.

## Propuesta de Fase 2.0.2

1. Revisar el resultado del contenedor si se dispone de Docker y aprobar el límite del primer corte de dominio. Inventariar los tipos y validaciones puros existentes en Formatos y los futuros consumidores.
2. Proponer identificadores y errores del dominio, invariantes de versión exacta y transiciones permitidas de borrador usando únicamente casos sintéticos. Acordar los puertos de reloj, generación de IDs y repositorios que necesite cada caso. Mantener identidad, autorización, auditoría, tablas operativas y rutas fuera de ese corte.
3. Probar el dominio sin Express ni PostgreSQL. Conservar las tres plantillas, sus versiones y la compatibilidad del repositorio en memoria. Registrar dónde se validará cada invariante cuando se apruebe la persistencia de formatos.
4. Aceptar el corte cuando las dependencias apunten hacia el dominio, una versión inexistente se rechace de forma estable, las operaciones de borrador preserven versión y sede sintética, y la fase conserve las pruebas previas. Documentar errores y contratos ambiguos antes de añadir consumidores.

La Fase 2.0.2 requiere autorización independiente.

## Git

`main` está siete commits por delante de `origin/main`. El commit de fundación es HEAD. El índice está vacío. La Fase 2.0.1 queda en el árbol de trabajo, junto con los dos borradores preexistentes. No hubo publicación ni commit de esta fase.

# CBC-LAB — Fase 2.0.4.1-C

## 1. Dictamen técnico

La reproducción de los candidatos 2.0.4.1 y 2.0.4.1-R y la validación del conjunto funcional exacto satisfacen los criterios de cierre local. El alcance consolida persistencia de autorización multi-sede y su corrección ascendente. La administración operativa requiere comprobación de autoridad y auditoría persistente. El evaluador 2.0.4.2 y la publicación remota requieren autorizaciones separadas.

## 2. Integridad del candidato

El punto de partida fue `15fc67be3841e07d751dc655bb44a679de7937e6`, rama local `main`, índice vacío y árbol con cambios preexistentes. La identidad noreply de autor y confirmador se verificó sin cambiar configuración. La referencia privada de recuperación existe y la imagen cifrada coincide con el sello posterior a la adopción. Se revisaron las exclusiones por inventario de rutas, sin procesar material interno.

| Artefacto | SHA-256 verificado |
| --- | --- |
| Patch funcional 2.0.4.1 | `0b2efca6e5f2aa387d1539cfa232189add2a78c5b66a1d91298ee154d521f029` |
| Patch correctivo 2.0.4.1-R | `beffc5bf90898dfb444aa2a506cbb21f65e6544fa407fc7d98c586acf309e617` |

Se verificaron ambas huellas de dossier, los manifiestos de fuentes, documentación histórica y evidencias con sus orígenes respectivos. Los dos patches aplicaron en ese orden sobre una exportación limpia de HEAD. Los 122 insumos funcionales reprodujeron byte a byte el candidato validado previamente. La revisión se ejecutó sobre esta nueva copia. La integración coteja todas las rutas funcionales con esa copia, y el índice usa el contenido exacto del candidato más las secciones documentales autorizadas. Los archivos de navegación y los borradores locales quedan fuera del árbol a consolidar.

## 3. Correcciones verificadas

| Migración nueva del cierre | Garantías y relación con la base |
| --- | --- |
| `202612090003_organizacion_autorizacion.js` | Reutiliza UUID y claves del core organizacional. Claves compuestas amarran actor, asignación, sede y área. Puesto, adscripción y ocupación tienen identidad y ciclo propios. La generación de usuario proviene de identidad |
| `202612090004_catalogo_autorizacion.js` | Versiona roles, permisos y política común con relaciones al snapshot exacto. Guarda referencias de implementación y guardas, e historial de activaciones. Las sugerencias de puestos no crean concesiones |
| `202612090005_concesiones_autorizacion.js` | Concesión explícita, ámbito sede o área, revisión exacta por FK diferida, suspensión y ratificación explícitas, revocación terminal, historial y designaciones reservadas |
| `202612100001_autorizacion_vigencia_disponibilidad.js` | Conserva revisiones históricas y cambios previos. Registra la vigencia prospectiva y la generación de disponibilidad por puesto y sede. Restablecer disponibilidad exige ratificación de concesiones dependientes; las independientes conservan su vigencia |

Las cuatro migraciones de infraestructura, organización, identidad y cierre federado se mantuvieron byte a byte. Las claves y los triggers usan el core organizacional ya presente. Permisos de rol ordinario, pertenencia laboral y designación reservada tienen mecanismos distintos. La vista `aut_concesiones_vigentes` devuelve elegibilidad. La pertenencia o la elegibilidad no autorizan el recurso.

### Matriz de concurrencia

Las pruebas usan dos conexiones de escritura reales y un observador PostgreSQL de bloqueos. La suite complementaria usa `pg_blocking_pids` antes de liberar la primera transacción. El sondeo tiene límite y constata una espera real.

| Caso | Mecanismo y resultado confirmado |
| --- | --- |
| Alta solapada o UUID idéntico | Bloqueo de asignación. Si A confirma, B obtiene conflicto controlado. Si A revierte, B reevalúa y confirma. Una cabecera y revisión, sin parciales |
| Revocación y ratificación | Tras adquirir el bloqueo, se vuelve a validar revisión esperada. Se probaron ambos órdenes y revocación explícita luego de releer el estado actual |
| Activaciones de políticas distintas | Bloqueo del puntero. Confirmación deja al segundo obsoleto. Rollback deja al segundo confirmar; solo se conserva su activación |
| Baja y concesión | Ambos órdenes observados para asignación. Si la baja confirma primero, se rechaza la nueva concesión. Si el alta confirma primero, el cambio de generación elimina elegibilidad, y ratificar es explícito |
| Dependencias organizacionales | Se probaron usuario, laboratorio, área, asignación, adscripción, ocupación, puesto y rol con baja primero y reactivación posterior. Comparten bloqueos de fila que se oponen a UPDATE y se validan tras la espera. Para usuario se usa la generación de identidad, y para las restantes la de autorización. El orden inverso se ensaya con asignación, donde el alta tiene el bloqueo exclusivo. Para las dependencias con bloqueo compartido se mantiene el mismo conflicto con UPDATE |
| Disponibilidad de puesto por sede | Ambos órdenes, retiro y restauración con generación monotónica. La concesión independiente vigente conserva su revisión. Una dependiente necesita ratificación y queda sujeta a solapamiento |
| Ventanas y revisiones | Suspensión seguida de reemplazo y revocación, adyacencias, fin abierto, expiración, revocación antes del inicio, reprogramación con generación obsoleta e inmutabilidad del historial |

## 4. Decisiones arquitectónicas documentadas

**Objetivo de privilegios.** `cbc_app` será runtime ordinario con la consulta de autorización y las operaciones ordinarias permitidas. `cbc_aut_admin` es una denominación provisional para escrituras administrativas mínimas autorizadas dentro del mismo monolito. `cbc_migraciones` conserva la evolución del esquema y la gestión técnica de objetos y grants. La fase no crea roles, pools, credenciales ni derechos adicionales.

**Privilegios efectivos.** El runtime actual dispone de lecturas, mutaciones acotadas por columna y ejecución de seis funciones internas, incluidas activación y revisión. No puede modificar directamente generaciones, revisiones, puntero ni designación. PostgreSQL confirmó propietario y configuración de búsqueda acotada en las diez funciones, además de que PUBLIC carece de ejecución. La inspección de composición e imports encontró consumidores del adaptador exclusivamente en pruebas y ninguna ruta, panel o flujo operativo para las primitivas. La separación de credenciales no sustituye autoridad de actor. Las futuras mutaciones verificarán UUID autenticado, designación reservada vigente, autoridad, revisión esperada, ámbito y motivo, con persistencia atómica de modificación y auditoría. Editar un rol ordinario no otorga designación. La administración operativa sigue bloqueada.

**Fechas.** Para la futura administración ordinaria se propone permitir inicio inmediato o futuro, expiración programada, revocación inmediata y ratificación explícita. Se rechazarán concesiones retroactivas y alteraciones históricas. El reloj confiable del backend o PostgreSQL fijará el instante de registro. Registro, calendario de vigencia, elegibilidad y autorización efectiva son conceptos distintos. El esquema actual puede conservar calendario pretérito sin conferir un efecto retrospectivo; la regla beta se implementará y probará en futuros casos administrativos, antes de habilitarlos.

## 5. Resultados de validación

| Validación | Evidencia nueva de 2.0.4.1-C |
| --- | ---: |
| npm ci desde el lockfile | Instalación reproducible desde caché, sin cambio de dependencias |
| Frontend | 39/39 |
| API | 36/36 |
| PostgreSQL real | 49 casos y 8 contenedores, 57/57 resultados |
| Keycloak real con PostgreSQL | 15 casos y 2 contenedores, 17/17 resultados |
| Total | 139 casos, 149/149 resultados |
| Instalación limpia | 8 migraciones, 0 al reaplicar |
| Actualización ascendente y reinicio | 4 → 7 → 8 en volumen sintético dedicado. 0 pendientes al reaplicar. Persistieron sede, concesión, revisiones y generación |
| Lint, TypeScript y builds | Correctos en frontend y API. Artefactos sin documentos internos |
| npm audit | 0 vulnerabilidades reportadas |
| Git | `git diff --check`, `git diff --cached --check` y `git fsck --full --no-dangling`; huellas y correspondencia del índice con candidato revisado |

Los totales coinciden con la evidencia previa y fueron ejecutados nuevamente. PostgreSQL y Keycloak se validaron en Linux ARM64 mediante Colima con datos sintéticos y aislamiento de bases. Se omitió un banco HTTPS separado porque el conjunto a consolidar carece de cambios en HTTP, autenticación, TLS, cookies, proxy y frontend. Se ejecutó el runner real de Keycloak, incluido cierre federado.

## 6. Riesgos residuales

La base garantiza integridad y elegibilidad prospectiva dentro del protocolo vigente, con `READ COMMITTED` y bloqueos explícitos. Otros niveles de aislamiento, coordinación con escrituras de negocio, carga bajo contención y decisiones históricas completas requieren evidencia adicional. El rol técnico runtime aún puede invocar primitivas internas. El owner de base mantiene capacidad técnica sobre objetos e historial. La disponibilidad se modifica conservando la identidad de fila. La decisión de vigencia futura debe tener en cuenta las ventanas de dependencias.

## 7. Estado de Git

Punto de partida e índice verificados. Se separaron las secciones de cierre en ROADMAP, PROJECT_STATE y DECISIONS de cambios preexistentes en las mismas rutas. El conjunto de consolidación no incorpora cambios previos de otras fases ni los dossiers privados. El expediente privado de cierre registra el hash resultante, el padre y el estado verificado. La publicación remota permanece bloqueada.

## 8. Hash del commit

Asunto autorizado `feat(authz): consolidate multi-site authorization persistence`. El hash de la propia revisión se entrega fuera de este archivo para que el contenido versionado no dependa de su identificador.

## 9. Archivos modificados

- Cuatro migraciones nuevas de autorización.
- Cuatro fuentes en `apps/api/src/autorizacion/{dominio,aplicacion,infraestructura}`.
- `apps/api/test/autorizacion.postgres.ts`, `apps/api/test/autorizacion.test.ts` y `apps/api/test/postgres.integracion.ts`.
- `docs/ROADMAP.md`, `docs/PROJECT_STATE.md`, `docs/DECISIONS.md`, `docs/CURRENT_TASK.md`, `docs/backend/PERSISTENCIA_AUTORIZACION.md` y `docs/backend/ADMINISTRACION_DE_PERMISOS.md`.
- Informes de 2.0.4.1, 2.0.4.1-R y el presente cierre.

## 10. Archivos preservados

Cambios locales de navegación, borradores, logística, utilidades y documentación ajena. También se preservaron archivos internos excluidos, lockfile, configuración Git, respaldo cifrado, referencia de recuperación y volúmenes existentes. Los dossiers y los logs con configuración privada permanecen localmente fuera del repositorio.

## 11. Bloqueantes pendientes

La evidencia anterior habilita únicamente el cierre local dentro del alcance. Siguen pendientes autorización de 2.0.4.2, habilitación administrativa y decisión sobre publicación.

## 12. Preparación de 2.0.4.2

El evaluador futuro partirá del UUID interno del contexto autenticado, política común activa y compatible, snapshot de roles y permisos, concesiones elegibles con sus revisiones y generaciones, y un resolver backend del ámbito real del recurso. Evaluará acción soportada y guardas contextuales acotadas, con denegación por defecto. Necesita distinguir versión de catálogo, ID y revisión de activación, versión de guardas y revisión efectiva de la concesión. Una sesión válida seguirá exigiendo reevaluación al cambiar política o revocar permisos.

Casos previstos: política ausente, suspendida o incompatible; acción no soportada; pertenencia y roles múltiples en una misma sede; cruce de sedes/áreas; concesiones futuras, expiradas y revocadas; baja y reactivación; guardas de contexto; cambios de política durante una sesión vigente. La coordinación con mutaciones de negocio corresponde a una fase distinta. No se incluye código del evaluador.

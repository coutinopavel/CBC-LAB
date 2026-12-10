# CBC-LAB · Fase 2.0.4.1-R · Persistencia y concurrencia

## Dictamen

La fase correctiva se ejecutó en una copia técnica aislada sobre `15fc67be3841e07d751dc655bb44a679de7937e6` y el patch funcional íntegro de 2.0.4.1. El candidato conserva los límites del monolito y añade una migración ascendente, cobertura PostgreSQL adicional y una verificación de privilegios. Esta fase entrega evidencia para revisión externa. Consolidar los cambios o iniciar 2.0.4.2 requiere autorización separada.

El candidato funcional permanece aislado. El árbol de trabajo principal incorpora exclusivamente este informe y actualizaciones documentales autorizadas. Las diez rutas del patch de 2.0.4.1 siguen coincidiendo con la versión anterior. Aplicar el patch correctivo sobre esa versión cambia dos archivos de prueba y añade la migración; el resultado reproduce byte a byte los 122 archivos funcionales del candidato. No hubo cambios de lockfile, stack, frontend, composición HTTP, identidad ni lógica de negocio.

## Cambios y compatibilidad

| Ruta en el candidato | Cambio |
| --- | --- |
| `apps/api/migraciones/202612100001_autorizacion_vigencia_disponibilidad.js` | Generación de disponibilidad por puesto–sede en la fila existente. Actualiza funciones/vista con los mismos contratos y privilegios. Corrige el solapamiento prospectivo |
| `apps/api/test/autorizacion.postgres.ts` | Suite adicional con barreras observables, estados finales, casos temporales y validación de ACL |
| `apps/api/test/postgres.integracion.ts` | Registra ocho migraciones y prepara un segundo cliente migrador exclusivo para observar bloqueos mientras otro migrador escribe |

La copia de ensayo de 2.0.4.1 había aplicado las siete primeras migraciones a un volumen sintético persistente. Para preservar esa propiedad, las migraciones anteriores se mantuvieron idénticas y se añadió una octava. PostgreSQL aplica el avance en una transacción. Una restauración posterior a la confirmación exige copia verificada o compensación revisada; no se añade `down`. Las pruebas usaron un volumen nuevo para transición y reinicio, y almacenamiento temporal independiente para instalación limpia y regresión.

## Semántica temporal

| Concepto | Representación |
| --- | --- |
| Intervalo programado | `[inicio,fin)`, con fin abierto si es nulo. Se conserva la fecha programada al suspender, revocar o ratificar |
| Estado administrativo | Revisiones activa, suspendida o revocada; la revocación es terminal |
| Elegibilidad | Estado, generaciones y vigencia de las dependencias al instante pertinente. La restauración de un estado no recupera la generación anterior |
| Instante de cambio | `creada_en` usa el reloj PostgreSQL al registrar la revisión tras obtener los bloqueos. La fila queda disponible para otros lectores al confirmar |
| Ventana prospectiva consultable | Se exige revisión activa y elegible, calendario vigente y revisión registrada a la hora de sentencia. La comprobación de solapamiento descarta tramos anteriores a la decisión de persistencia y evalúa las revisiones activas competidoras |
| Historia | Revisiones anteriores se conservan. No reconstruyen por sí solas la política, dependencias, momento de confirmación ni permisos efectivos de cualquier fecha pasada |

El defecto previo aparecía al suspender una concesión, admitir un reemplazo y luego revocar la suspendida. La revisión revocada podía volver a ocupar el tramo de suspensión a efectos de solapamiento. La detección corregida comprueba tramos activos, elegibles y prospectivos. Una ratificación puede recuperar una concesión suspendida, siempre que las dependencias lo permitan y el tramo restante no esté ya ocupado. Si antes se cambió una generación, reprogramar no sustituye ratificar. Las revocaciones anteriores al inicio liberan el calendario; intervalos adyacentes, abiertos y expirados siguen representables.

El candidato acepta fechas programadas pasadas de alta o reprogramación como metadatos. Una ventana ya vencida no da elegibilidad. No se genera efecto anterior a la revisión ni se “rellena” un período suspendido. El régimen institucional de fechas retroactivas, ventanas futuras junto a dependencias que caducan, el horizonte de retención y la evidencia temporal requerida por auditoría quedan pendientes de decisión. La prueba de contención se limita a las carreras de persistencia; todavía no existe una frontera con escrituras de negocio.

## Disponibilidad de puesto en sede

La fila de disponibilidad existe en el modelo aprobado. En distribución confirmada, las concesiones ligadas explícitamente a una ocupación validan esa fila de la sede y toman su bloqueo tras el puesto y antes del rol. Retirar disponibilidad mediante cambio de estado invalida únicamente las dependientes. Restablecerla avanza otra vez la generación y exige ratificación; una concesión independiente que ya era vigente permanece vigente. En la transición se conserva la interpretación de generación cero, sin modificar los JSON históricos. La generación positiva aparece al registrar una nueva revisión que dependa de la disponibilidad. Distribución pendiente mantiene su semántica. El cambio aprovecha la clave puesto–sede existente, no concede permisos adicionales ni carga puestos oficiales. La restricción de diseño para chofer de entregas sigue acotada a Periférico e ITESO cuando se autorice su carga. Operativamente, los cambios de disponibilidad deben conservar la identidad de fila y usar estado; administración y eliminación física quedan fuera de esta fase.

## Matriz de concurrencia

A se ejecuta en una transacción explícita. B usa otra conexión. Un observador verifica en PostgreSQL que B espera a A antes de permitir su confirmación o rollback. En activación se verifican las filas históricas por UUID de política, sin asumir secuencias contiguas.

| Estado inicial y operación A | Operación B | Orden, resultado y estado persistido |
| --- | --- | --- |
| Sin concesión. A inserta | Alta con intervalo idéntico y UUID distinto o idéntico | Al confirmar A, B obtiene `solapamiento` o `duplicado` respectivamente. Una cabecera y una revisión del ganador |
| Sin concesión. A inserta y revierte | Alta con UUID distinto o idéntico | B reevalúa, confirma su revisión 1 y es la única persistida. Sin cabecera ni revisión parcial de A |
| Concesión suspendida, rev. 2. A revoca | B ratifica rev. 2 | Al confirmar A, B obtiene `revision_obsoleta`. Rev. 3 revocada y fuera de vigentes |
| Concesión suspendida, rev. 2. A ratifica | B revoca rev. 2 | Al confirmar A, B obtiene `revision_obsoleta`. Relectura de rev. 3 y revocación explícita generan rev. 4 terminal |
| Política común previa. A activa política A | B activa otra política con la misma revisión esperada | Al confirmar A, B obtiene revisión obsoleta. Con rollback de A, B se activa. Solo el ganador queda registrado en cada carrera |
| Asignación elegible. A confirma baja | B intenta conceder | B revalida y recibe `dependencias_inactivas`. Sin cabecera ni revisiones |
| Asignación elegible. A confirma alta | B confirma baja tras la espera | Se conserva la revisión 1, queda inelegible, y reactivar no la restaura. Ratificar agrega revisión 2 y recupera elegibilidad |
| Usuario, laboratorio, área, asignación, adscripción, ocupación, puesto o rol elegible. A confirma baja | B intenta conceder | Se observaron las ocho esperas y las ocho denegaciones. Alta de fixture posterior seguida de baja/alta deja la primera revisión inelegible, nueva ratificación registra incremento de dos |
| Disponibilidad activa. A retira | B intenta alta dependiente | Tras confirmar A, B deniega y no deja cabecera. En orden inverso, A confirma el alta y B retira al desbloquear. La dependiente permanece inelegible al restablecer; las independientes permanecen vigentes. Ratificar una dependiente en conflicto falla hasta que el ámbito quede libre |

Las ocho dependencias se probaron con baja primero y transición secuencial posterior. Se observó alta primero con baja concurrente de asignación y disponibilidad. Usuario, sede, área, adscripción, ocupación, puesto y rol usan el mismo mecanismo de bloqueo de fila conflictivo con UPDATE y revalidación, con generación de identidad del core para usuario y de autorización para el resto. No se pretende cubrir cada combinación de bajas múltiples en una sola transacción ni escritores fuera del protocolo.

## Frontera técnica y contrato futuro

La revisión de imports y puntos de montaje encuentra los únicos consumidores actuales del adaptador en las pruebas. `app.ts` monta salud/identidad y cierre federado; servidor, frontend y rutas carecen de import o montaje de las primitivas de autorización. Los puntos de entrada SQL del runtime son crear catálogo, crear política, activar política, consultar generaciones, conceder y revisar. Sus consumidores técnicos se detallan en el dossier. Los auxiliares de bloqueos, guardado de revisiones y triggers no se ejecutan directamente por `cbc_app`. Se verificaron propietario técnico de las diez funciones `aut_*`, ausencia de EXECUTE a PUBLIC, `search_path` acotado, y ausencia de privilegios directos de modificación de generaciones, disponibilidad, puntero, historial y designación reservada. El rol de ejecución mantiene sus accesos previos concedidos por columna y a través de estas funciones.

La integridad física no acredita autoridad de un actor. La capacidad técnica de SQL sobre el runtime incluye funciones capaces de cambiar políticas y concesiones sin prueba de identidad o autoridad administrativa. Operar con datos reales requiere autoridad por UUID autenticado, vigencia de designación, contexto y controles transaccionales y auditoría persistente. Se comparan un rol técnico separado `cbc_aut_admin` y la separación por casos internos. La fase no crea el rol ni habilita administración.

La vista `aut_concesiones_vigentes` devuelve candidatas elegibles. Para 2.0.4.2, una decisión debe partir de actor autenticado por UUID interno, política común activa y compatible, acción soportada, ámbito real del recurso determinado por el backend y concesión explícita vigente con generaciones válidas en esa misma sede. El evaluador deberá denegar por defecto, incluidas política suspendida o incompatible, acción o recurso desconocido y cualquier mezcla de ámbitos de sedes distintas. Un cambio de política, dependencia o revocación requiere reevaluación aun con sesión activa. Las escrituras de negocio exigirán una frontera transaccional en un incremento separado.

## Evidencia de validación

| Comprobación | Resultado del candidato |
| --- | --- |
| Instalación reproducible | `npm ci --offline` desde lockfile en la copia limpia, sin dependencias nuevas |
| Frontend | 39 casos, 4 archivos de prueba |
| API | 36 casos ejecutables |
| PostgreSQL real | 57 resultados, incluidos 49 casos hoja y 8 contenedores; la suite nueva agrega 22 casos hoja y 6 contenedores |
| Keycloak real con PostgreSQL | 17 resultados, 15 hoja y 2 contenedores, incluidos cierre federado y recuperación en Linux ARM64 |
| Migraciones limpias | 8 instaladas en base sintética vacía; reaplicación 0 |
| Actualización/reinicio | 4 → 7 → 8 real en volumen dedicado. Se conserva UUID y revisión dependiente anterior. Reaplicación 0. Después de reiniciar se conservan concesión, dos revisiones, generación y contexto; se verificó el cambio del instante de arranque del contenedor |
| Estática y empaquetado | Lint y TypeScript en frontend y API; ambos builds; inspección de artefactos sin documentos internos |
| Auditoría npm | 0 vulnerabilidades reportadas al momento de la corrida |
| Git | Correcciones aplicables con verificación de espacios; `git diff --check`, `git fsck --full --no-dangling`, índice vacío y HEAD esperado |

La primera ejecución de contenedores detectó que el directorio temporal del candidato no era compartido con la VM. Se recuperó usando archivos Compose y de inicialización verificados byte a byte en la ruta de montaje del banco. La primera iteración PostgreSQL del nuevo conjunto detectó un pool del migrador configurado con un solo cliente; se preservó ese pool para las pruebas que necesitan la restricción y se añadió el pool de concurrencia exclusivo. Los resultados de la tabla corresponden a la corrida del candidato corregido. No se repitió un banco HTTPS separado porque no cambiaron contratos HTTP, TLS ni frontend; sí se ejecutó Keycloak federado.

## Límites y entrega

El expediente privado incluye patch, fuentes, manifiesto y correspondencia. Las tablas y funciones siguen sujetas al control del propietario técnico; la historia de revisiones no sustituye auditoría de actor. Permanecen pendientes el tratamiento organizacional de fechas retroactivas, la separación de credenciales técnicas y las garantías de autorización dentro de transacciones de negocio. Los volúmenes persistentes preexistentes y el volumen nuevo de ensayo permanecen conservados. No hay commit, push ni modificación del candidato 2.0.4.1 original.

# CBC-LAB — Fase 2.0.4.3-C

## Dictamen

Candidato apto para consolidación local. La autorización cubre el piloto sintético y las rutas revisadas.

La revisión del 11 de diciembre de 2026 partió de `02b21de826c87151e67461c39593cb713bb39e99` con el índice vacío. Se verificaron 220 fuentes reconstruidas desde un export limpio y 18 rutas de código y validación idénticas al árbol principal. Las 26 rutas del manifiesto y los 18 hashes de evidencia histórica coincidieron. El SHA-256 del patch funcional es `349f189b5bb4e147ad92e25ceb63e3f481c1c60e0441afba57363ae021a88d3f`. Se usó el expediente funcional posterior al desbloqueo de privilegios. El expediente inicial solo registra el diseño y el bloqueo de aquella revisión.

## Arquitectura y frontera

Express habilita el piloto solo con `CBC_DEMO_AUTORIZACION=true`, `NODE_ENV=development|test` e identidad configurada en modo seguro. El banco usa una CA local confiable, un proxy TLS, Keycloak y PostgreSQL en Linux ARM64. El actor se resuelve de la sesión opaca `__Host-cbc_sesion`. El cliente solo controla el identificador solicitado, la paginación y el contenido admitido. El servidor obtiene ámbito y estado desde PostgreSQL. El selector de sede del navegador carece de efecto sobre el permiso. El parser global de Express comprueba formato y tamaño antes del router. Dentro del piloto, la autenticación antecede a origen, CSRF, If-Match y validación semántica.

La aplicación reutiliza el evaluador RBAC y su guarda de edición sintética. Las lecturas usan una sola sentencia con proyección lateral y el mismo reloj de PostgreSQL. El ámbito se comprueba por actor, recurso, sede y área. Las asignaciones, los puestos y las designaciones reservadas carecen de autoridad implícita. Cada concesión debe aportar el permiso y cubrir el ámbito completo. La colección filtra, ordena y pagina en ese orden. El total cuenta exclusivamente recursos autorizados.

En PATCH, la transacción usa un cliente y ejecuta `BEGIN` en READ COMMITTED, limita tiempos, toma el bloqueo del recurso, coordina dependencias y reevalúa en una sentencia nueva. Solo después compara la revisión y ejecuta el UPDATE condicionado por recurso, sede, área, estado, revisión y concesiones evaluadas y coordinadas. El tiempo de elegibilidad sale de `statement_timestamp()` de PostgreSQL. La sentencia de UPDATE constituye el punto de ordenación temporal. Un soporte vencido antes de ese punto ya no autoriza. Un efecto ordenado antes del vencimiento puede confirmar después. Se devuelve éxito tras COMMIT. El helper intenta ROLLBACK ante errores y descarta una conexión perdida o de confirmación indeterminada. Cada nueva solicitud repite resolución y autorización.

## Migración, propiedad y privilegios

La migración `202612110001_demo_autorizacion.js` define una PK UUID, FK de sede y FK compuesta para área y sede. Protege los estados sintéticos editable y cerrado, el contenido de 1 a 400 caracteres y las revisiones positivas. El trigger incrementa revisión y actualiza la marca temporal en PostgreSQL. Las ocho migraciones anteriores conservaron sus bytes. La instalación limpia aplicó nueve migraciones. La actualización desde ocho aplicó una, preservó UUID, recurso, revisión y ACL históricas y dejó cero pendientes. La prueba verificó persistencia tras reiniciar PostgreSQL.

| Elemento | Evidencia y alcance |
| --- | --- |
| Rutina `cbc_infra.demo_aut_coordinar(uuid,uuid)` | SECURITY DEFINER, propiedad de `cbc_migraciones` sin condición de superusuario, `search_path=pg_catalog, pg_temp`, nombres calificados y SQL estático. El catálogo real confirma PUBLIC sin EXECUTE y `cbc_app` con EXECUTE. |
| Tabla del piloto | El migrador crea y posee el recurso. `cbc_app` obtiene SELECT y UPDATE solo en contenido. Sin cambios de área, sede, estado, revisión ni fechas por asignación directa desde el runtime. El trigger actualiza revisión y fecha. |
| Puntero y disponibilidad | ACL históricas idénticas. El runtime ordinario conserva lectura y carece de UPDATE general. |
| Auxiliares consolidados | El runtime carece de EXECUTE sobre auxiliares internos de bloqueo y escritura. Conserva el acceso histórico a primitivas administrativas de alto nivel. Estas tienen consumidores sintéticos y carecen de una superficie de administración operativa. |

El UUID que recibe la rutina solo identifica las filas por coordinar. La prueba de identidad vive en la sesión validada por Express. La restricción de integridad vive en PostgreSQL. El privilegio técnico de UPDATE sobre contenido permite una modificación directa desde una conexión SQL con esa credencial. La autorización por actor depende del caso de uso. Una credencial comprometida puede invocar primitivas históricas, cambiar contenido sintético permitido o generar contención. Estas capacidades siguen fuera de una frontera RBAC independiente.

## Concurrencia y fallos

El orden es recurso, puntero, usuario, laboratorio, área, asignación, adscripciones, ocupaciones, puestos, disponibilidad y roles. El piloto ordena UUID de dependencias dentro de cada conjunto. El escritor consolidado de concesiones toma la asignación en modo exclusivo y sigue el mismo orden relativo para sus dependencias. La activación bloquea el puntero en modo exclusivo. Versiones de catálogo, política y revisiones de concesión se preservan mediante la ruta de mutaciones que mantiene historial y restricciones de privilegios. Una disponibilidad ausente en la coordinación deja fuera el soporte correspondiente de la reevaluación. El caso de uso exige al menos un soporte completo ya coordinado.

| Escenario en PostgreSQL real | Resultado observado |
| --- | --- |
| Revocación primero y COMMIT o ROLLBACK | Tras esperar, deniega frente al COMMIT y permite reevaluar el estado vigente si la revocación revierte. |
| Escritura primero y COMMIT o ROLLBACK | La revocación espera, el COMMIT conserva el efecto y el ROLLBACK conserva la revisión anterior. |
| Cambio de política o disponibilidad | Verificados ambos órdenes, con bloqueo observado y reevaluación tras confirmar. Una disponibilidad nueva fuera del conjunto coordinado no sostiene la escritura. |
| Baja del actor, baja de asignación y traslado | Denegación o reevaluación con el ámbito confirmado. La revisión anterior no puede sobrescribir el recurso trasladado. |
| Dos escrituras en la misma revisión | Un efecto confirmado. La revisión obsoleta falla. Recursos independientes progresan. |
| Vencimiento durante espera o antes de UPDATE | No hay escritura por un soporte vencido. Puede sostenerla otro soporte coordinado y evaluado, jamás una concesión que todavía era futura al evaluar. |
| Fallo de evaluación, cancelación, timeout | Sin efecto persistente. Se observaron bloqueos con conexiones independientes y `pg_blocking_pids`; los plazos usaron el reloj PostgreSQL. |
| Conexión perdida, COMMIT no confirmado y ROLLBACK fallido | Comprobación del helper mediante regresión y lectura del código. No hay éxito previo al COMMIT ni reintento automático. La respuesta técnica es genérica. El resultado después de perder un acuse de COMMIT puede ser indeterminado. |

Las bajas de sede, área, adscripción, ocupación, puesto y rol comparten el conflicto entre SHARE de lectura y actualización de estado de la dependencia. La justificación combina orden y ACL revisados con las regresiones organizacionales existentes. La matriz del piloto no induce un interbloqueo real por separado ni cubre cada orden entre todas las dependencias. Los budgets del adaptador son 500 ms por bloqueo, 900 ms por sentencia, 1500 ms de inactividad en transacción y 3500 ms de transacción. Otros consumidores de una conexión SQL pueden tener presupuestos distintos. La desconexión del cliente HTTP por sí sola no garantiza cancelación de un efecto ya iniciado.

## Contrato HTTP

Bajo `/api/v1/demo/autorizacion/recursos` hay GET de colección, GET individual y PATCH individual. Se verificó filtrado antes de total y paginación, ausencia y fuera de alcance con el mismo código público, revisión fuerte mediante ETag y validación de origen y CSRF. Las respuestas llevan `Cache-Control: no-store`. Códigos del piloto: 400 por entrada inválida, 401 por autenticación, 403 por origen o CSRF, 404 por ausencia o denegación, 412 por revisión obsoleta una vez autorizada, 428 por falta de If-Match y 503 por indisponibilidad. El parser compartido puede responder 413 o 415 por tamaño o formato respectivamente. Una guarda de recurso cerrado deniega por 404. El cuerpo de error público omite SQL y detalles de permisos.

El ensayo auxiliar con el mismo runtime verificó 128 y 129 en ambos topes. Con 129 recursos devolvió 503 sin total parcial. Con 129 concesiones devolvió 503 y mantuvo la revisión. Tras revocar el permiso de edición, devolvió 404 con una sesión aún válida y conservó la revisión. Tras revocar lectura, devolvió 404 y total 0. El auxiliar modificó exclusivamente el fixture de prueba efímero.

Los topes de 128 recursos base y 128 concesiones candidatas son propios del piloto. Cada candidato de colección puede materializar una proyección de autorización y cada concesión puede implicar varias filas bloqueadas. El límite reduce trabajo por solicitud. Ante exceso se devuelve 503 en vez de una colección parcial. El tiempo y el 503 global todavía pueden reflejar volumen no visible. Quedan pendientes mediciones con distribuciones representativas, índices y planes acordes a cada recurso, proyecciones más selectivas y un presupuesto de contención antes de ampliar el alcance.

## Regresión y evidencias

- Instalación reproducible mediante `npm ci --offline` y el lockfile existente. Node 26.13.1 y npm 11.20.0 en el host. Sin dependencias nuevas.
- Lint y TypeScript de frontend y API, build de frontend y API, y `npm audit` sin vulnerabilidades reportadas. Se revisaron las salidas de build para excluir documentos internos.
- Vitest ejecutó 39 pruebas frontend. El runner Node ejecutó 78 API, 92 resultados PostgreSQL y 17 resultados Keycloak. Los cuatro grupos suman 214 pruebas individuales y 12 agrupadores, con 226 resultados cuando se cuentan los agrupadores. PostgreSQL incluye 82 pruebas individuales y 10 agrupadores. Keycloak incluye 15 pruebas individuales y dos agrupadores en la ejecución satisfactoria.
- La suite del piloto aporta 22 casos PostgreSQL dentro de un agrupador y pruebas API de configuración. Los resultados anteriores se volvieron a ejecutar sobre el candidato reconstruido. Chromium HTTPS ejecutó 17 escenarios, incluidos OIDC, cookies seguras, escritura protegida, cierre federado y fallos del proveedor. Tres pruebas del filtro de sanitización y el escaneo de los cuatro servicios cumplieron.
- La regresión HTTPS observó el primer 401 en 27, 29 y 154 ms desde el evento en tres muestras exitosas. Si la entrega falla, la sesión puede seguir vigente hasta el vencimiento o un control local. En la prueba de caída no hubo reintentos durante 2,4 segundos y se observó una vigencia residual de 297,446 segundos. Son muestras de Linux ARM64, sin equivalencia con un SLA ni con AMD64 nativo.
- Las pruebas de despliegue remoto, AMD64 nativo, carga representativa, administración operativa y validación sobre datos reales quedaron fuera del ensayo.

## Criterios de aceptación

| Criterios | Resultado |
| --- | --- |
| Reproducción, huellas y cambios ajenos | Export limpio, comparación de fuentes, manifiestos y separación entre índice y árbol de trabajo. |
| Migraciones y ACL | Instalación 9, actualización 8 → 9 y reaplicación 0. Persistencia tras reinicio con ACL históricas idénticas. |
| Rutina, frontera transaccional, revocaciones y rollback | Cotejo de privilegios efectivos y pruebas PostgreSQL reproducidas con barreras observables. |
| Aislamiento, HTTP, HTTPS y regresión | Escenarios Chromium y pruebas del candidato. Prueba auxiliar de ambos límites y revocación con sesión activa. |
| Documentación y expediente privado | Informe, referencias de cierre y manifiesto con evidencia sanitizada. |

El primer intento de actualización encontró una base de pruebas ya migrada. Se repitió en un proyecto de prueba nuevo con un volumen conservado. El primer intento del runner de Keycloak no pudo ejecutar su controlador temporal. Se ajustó el permiso del controlador y se repitió la regresión. El filtro de logs rechazó un campo de diagnóstico del ensayo auxiliar y se repitió con el contrato de log del banco. Estos ajustes correspondieron al banco temporal.

## Integración Git y preparación de 2.0.4.4

El conjunto candidato contiene 27 rutas, 18 de código y validación y nueve de documentación. El índice inicial estaba vacío. ROADMAP, PROJECT_STATE y DECISIONS se prepararon desde la base con los fragmentos autorizados. Los cambios locales adicionales de esos archivos permanecieron en el árbol de trabajo. Identidad local autorizada, respaldo cifrado y referencia de recuperación se verificaron antes de integrar. El hash y el estado posterior constan en el expediente privado.

Las modificaciones preexistentes del frontend, el catálogo, los borradores, los informes sensibles, los archivos internos y las iniciativas futuras quedan fuera del alcance. La publicación remota permanece bloqueada.

Para 2.0.4.4 se requiere una autorización expresa de diseño e implementación de casos de uso internos. El diseño deberá verificar la designación reservada y vigente del superusuario y resolver ámbito y revisión en la misma frontera que la mutación. Debe contemplar roles, permisos, concesiones, revocaciones, ámbitos, protección contra autoescalamiento y del último superusuario, bootstrap, recuperación, reautenticación, privilegios técnicos separados y coordinación concurrente. La designación no concede acceso universal a información operativa. Preparar contratos de historial y evidencia transaccional para auditoría. La habilitación operativa y un panel dependen de autoridad y auditoría persistente verificadas.

[Protocolo de transacciones](../backend/AUTORIZACION_TRANSACCIONAL.md) · [Integración HTTP](../backend/INTEGRACION_AUTORIZACION.md) · [Administración de permisos](../backend/ADMINISTRACION_DE_PERMISOS.md) · [Informe funcional](FASE_2_0_4_3.md)

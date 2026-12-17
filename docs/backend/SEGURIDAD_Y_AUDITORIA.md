# Identidad, autorización y auditoría

**Estado** Autenticación validada en el piloto sintético ARM64. Autorización y auditoría permanecen como diseño. El selector de sede y el responsable ficticio sirven a la interfaz demostrativa.

## Identidad y acceso del lado servidor

Consulta el [contrato de identidad y sesiones](IDENTIDAD.md) y su [modelo de amenazas](AMENAZAS_IDENTIDAD.md). La autorización de negocio y la auditoría requieren autorizaciones independientes.

Preferir un proveedor de identidad administrado y estándares de federación si la organización dispone de uno. Evaluar sesión de servidor mediante cookie `HttpOnly`, `Secure` y política `SameSite` explícita para despliegue en el mismo origen. Aplicar protección CSRF a mutaciones con cookie. Si se autoriza un cliente separado, evaluar tokens de corta duración, audiencias, revocación y rotación. Definir autenticación reforzada para funciones privilegiadas según riesgo y política institucional.

| Control | Diseño candidato |
| --- | --- |
| Identidad | Resolver un ID interno del actor desde una sesión autenticada. Separar el actor de la identidad que el usuario declara en una captura. Gestionar expiración, revocación y rotación. |
| Sede | Tratar la sede de la ruta y el selector como solicitud de alcance. Verificar membresía vigente y permisos de esa sede. Limitar la consulta y el guardado por la misma sede del recurso. |
| Acción y recurso | Denegar por defecto. Autorizar cada operación por permiso, estado, pertenencia y política de recurso. Separar lectura, creación, edición, aprobación y auditoría. Las identidades de servicio tienen permisos acotados. |
| Mínimo privilegio | Separar administración, captura, aprobación, lectura de auditoría y migraciones. Considerar políticas de fila de PostgreSQL como defensa adicional solo tras revisar el contexto de conexión y pruebas de aislamiento. |
| Entradas y confidencialidad | Validar tipo, tamaño y reglas en servidor. Consultas parametrizadas. TLS y secretos administrados por entorno. Aplicar proyecciones mínimas y excluir cuerpos sensibles, cabeceras de credenciales y valores internos de logs. |
| Sesiones y credenciales | Proteger claves de firma, renovar credenciales, registrar revocaciones y limitar intentos según política. Los requisitos de expiración, retención y recuperación quedan por decidir. |

Evaluar controles y riesgos según proveedor e infraestructura elegidos. Realizar pruebas de acceso cruzado antes de cualquier piloto con registros reales. [Seguridad de Express](https://expressjs.com/en/advanced/best-practice-security/)

## Evento de auditoría

| Atributo | Origen y tratamiento |
| --- | --- |
| Actor y autoridad | Identidad verificada de usuario o servicio y, si procede, delegación efectiva. El responsable declarado conserva su significado separado. |
| Fecha y hora | Reloj de servidor en UTC, con semántica de ocurrencia documentada. |
| Laboratorio, acción y entidad | Sede autorizada y tipo e ID del recurso afectado. Cuando aplique, asociar la revisión resultante y la anterior. |
| Cambios | Diferencia permitida o referencia a revisiones inmutables. Registrar valores anteriores y nuevos cuando el caso y la política lo exijan. Minimizar, enmascarar o restringir contenido protegido. |
| Motivo | Justificación estructurada o texto controlado cuando la política exija corregir, aprobar, anular o cerrar. |
| Correlación | ID generado o validado por el servidor. Vincula la solicitud, el caso de uso y los registros diagnósticos sin copiar credenciales. |
| Retención | Política por clase de dato, con acceso separado, retención, recuperación y disposición aprobadas. Plazos pendientes de la revisión competente. |

Las escrituras críticas agregan un evento en la misma transacción que la revisión o el cambio de estado. Si falla el evento obligatorio, se revierte la operación. Los accesos denegados pueden producir un evento de seguridad acotado fuera de esa transacción y jamás exponer el recurso. Replicar eventos a un destino externo mediante entrega posterior confiable si la arquitectura lo requiere.

Proteger el historial con permisos de solo inserción para la aplicación, lectura separada y cambios administrativos bajo control. Evaluar almacenamiento externo con retención e integridad verificable si se exige evidencia reforzada. Definir quién puede leer valores, qué se conserva, cómo se detectan modificaciones y cómo se audita la propia administración. Cualquier afirmación de cumplimiento requiere revisión independiente.

**Aceptación y rechazo futuros.** Un actor de dos sedes solo obtiene los permisos asignados en cada una. Una solicitud que cambia de sede en la ruta sin membresía se rechaza sin revelar existencia. Una edición admitida conserva un evento y su revisión aun tras reintentar. Si la auditoría obligatoria falla, el registro permanece en su revisión previa. Un usuario de captura carece de acceso a los detalles de auditoría.

## Contrato de integración propuesto para 2.0.4

En el servidor HTTP, la autenticación consume la cookie y resuelve el contexto interno `actor.usuarioId`. El caso de uso debe recibir ese UUID desde el servidor. La acción se determina por el caso de uso y el recurso y su laboratorio se resuelven con datos del servidor. Para un alta, el laboratorio solicitado se valida y se usa para acotar la escritura. En listados, el filtro por laboratorios permitidos debe aplicarse en la consulta antes de paginar. Cambiar el selector, una ruta, un ID o una cabecera nunca proporciona un permiso. La visibilidad del módulo solo orienta la interfaz.

| Entrada conceptual | Quién la aporta |
| --- | --- |
| Actor | Contexto de Express verificado, con UUID interno. El estado vigente se comprueba en autenticación y debe considerarse en decisiones sensibles. |
| Acción | Acción de dominio determinada por el caso de uso, no por claims OIDC ni por una etiqueta enviada por el cliente. |
| Recurso | Entidad o conjunto consultado mediante un repositorio con proyección mínima. |
| Laboratorio | Adscripción canónica del recurso. Una sede pedida por el navegador es una entrada que se contrasta con esa adscripción. |
| Asignación organizacional | Relación persistente consultada en servidor. Su sola existencia carece de efecto autorizante hasta que una política aprobada la interprete. |

La propuesta es una frontera de aplicación centralizada que resuelva una decisión de permitir o denegar por defecto. Casos sin regla, sede indeterminada o relación ausente deberán denegarse. Un fallo de infraestructura impedirá ejecutar la operación. El repositorio aplicará también el alcance en lectura y escritura. Para mutaciones sensibles, la Fase 2.0.4 deberá definir cómo mantener consistente la relación entre la comprobación y el cambio de estado. La operación futura de auditoría podrá recibir el resultado, el actor y la correlación técnica sin copiar cookies, CSRF, SID, subject ni tokens.

Requieren confirmación institucional el catálogo de acciones y recursos, alcance de una asignación, personas con varias sedes, recursos compartidos, acceso de emergencia y tratamiento de la existencia de recursos en denegaciones. Para la beta, el responsable reservó la gestión de usuarios, roles, puestos, ámbitos, políticas y concesiones al superusuario. Los nombres de roles, matrices y pruebas detalladas se definirán tras esa aprobación. Criterios propuestos para 2.0.4 incluyen negar sin política, comprobar alcance por recurso en lectura y escritura, impedir acceso entre laboratorios con IDs alterados y preservar mínimo privilegio en actores de varias sedes. Esta propuesta carece de efecto autorizante para iniciar 2.0.4. [Contrato efectivo](IDENTIDAD.md#contexto-autenticado-efectivo)

## Evidencia administrativa antes de habilitar la beta

La fase 2.0.4 puede preparar casos de uso internos con fixtures sintéticos. La administración operativa de permisos, incluida cualquier vía alternativa que cambie acceso, queda bloqueada hasta validar la auditoría administrativa persistente de 2.0.5 y autorizar su habilitación. Cada mutación debe conservar actor, objeto, acción, estado anterior y posterior, ámbito, motivo, tiempo, versión de política y correlación. Si no puede persistirse la evidencia obligatoria, se debe revertir el cambio. [Autoridad y habilitación](ADMINISTRACION_DE_PERMISOS.md#condición-de-habilitación-y-evidencia)

## Autorización obsoleta en escrituras sintéticas

El piloto 2.0.4.3 toma bloqueos compartidos que coordinan la revocación, activación de política y bajas de dependencias. La escritura vuelve a comprobar las concesiones concretas ya evaluadas al inicio de su sentencia. El derecho adicional de ejecución se limita a la rutina del piloto y carece de privilegios directos de modificación en las tablas de autorización. El backend autentica al actor antes de invocarla. Una conexión técnica comprometida aún puede generar contención; los presupuestos del adaptador solo protegen las transacciones que lo usan. [Protocolo y límites](AUTORIZACION_TRANSACCIONAL.md)

## Evidencia administrativa candidata de 2.0.4.4-A

El contrato propuesto enlaza actor y revisión de designación, ámbito, cambio y revisiones de política y catálogo con un identificador de solicitud. El éxito requiere que la mutación y su evidencia confirmen juntas en PostgreSQL. Se propone mantener los diagnósticos técnicos y las denegaciones fuera del registro de cambios confirmados. Retención, lectura, restauración y habilitación operativa requieren aprobación. [Contrato y amenazas](../reports/FASE_2_0_4_4_A.md#evidencia-administrativa) · [Frontera transaccional](CONCURRENCIA_ADMINISTRATIVA.md)

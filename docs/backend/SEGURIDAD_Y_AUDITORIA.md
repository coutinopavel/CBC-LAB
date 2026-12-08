# Identidad, autorización y auditoría

**Estado** Diseño conceptual. El selector de sede y el responsable ficticio del piloto sirven a la interfaz demostrativa.

## Identidad y acceso del lado servidor

La Fase 2.0.3.0 desarrolla las propuestas de [identidad y sesiones](IDENTIDAD.md) y su [modelo de amenazas](AMENAZAS_IDENTIDAD.md). La selección del proveedor y los controles de autorización y auditoría requieren autorizaciones independientes.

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

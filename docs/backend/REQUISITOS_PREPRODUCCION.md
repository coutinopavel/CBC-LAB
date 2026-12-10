# Requisitos previos a producción

El cierre de autenticación de la Fase D cubre desarrollo sintético local en Linux ARM64. Una comprobación local valida su alcance indicado. Toda ampliación requiere un destino definido y responsables designados. [Informe de D](../reports/FASE_2_0_3_2_D.md)

| Requisito | Estado | Evidencia necesaria y responsable propuesto |
| --- | --- | --- |
| Flujo HTTPS y revocación en Linux ARM64 local | Implementado y validado | Repetición en el destino con sus certificados, proxy y controles de red. Ingeniería de plataforma e identidad. |
| AMD64 nativo | Pendiente | Si el destino es AMD64, repetir el banco y la integración en host nativo autorizado. Manifiestos multiarch son evidencia de disponibilidad de imagen. [Procedimiento](../../infrastructure/https-validacion/README.md#ensayo-pendiente-en-amd64-nativo) |
| CI remoto | Implementado con limitaciones | Workflow versionado, validaciones locales. Comprobar ejecución remota y cobertura de banco e integración cuando se autorice la publicación. |
| Secretos productivos | Pendiente | Gestor y permisos mínimos, rotación, recuperación y prueba de exposición accidental. Responsable de plataforma y seguridad. |
| Certificados productivos, proxy y red | Pendiente | CA, dominios, renovación, HSTS, confianza y rutas administrativas del despliegue. Ensayar fallos salientes y renovación. |
| MFA | Requiere decisión del responsable | Política por riesgo, perfiles privilegiados, alta y recuperación de factores, con ensayos de recuperación y revocación. |
| Aprovisionamiento y baja | Implementado con limitaciones | Existen vínculo sintético, estado interno y generaciones. Definir autoridades, verificación institucional, separación de funciones y auditoría. |
| Revocación administrativa | Implementado con limitaciones | Baja y revocación por sesión validadas localmente. Falta una herramienta operativa con permisos, correlación y prueba de retirada urgente. |
| Actualizaciones de Keycloak | Pendiente | Proceso de parches, ventana de despliegue y rollback. Repetir OIDC, rotación, logout y recuperación de claves. |
| Actualizaciones de PostgreSQL | Pendiente | Política de versiones, ensayo de actualización, recuperación, migraciones y privilegios validados en el destino. |
| Copias de seguridad | Pendiente | Estrategia cifrada de ambas bases, configuración y gestión de claves. Los respaldos Git no cubren estas bases. |
| Restauración | Pendiente | Ensayo de restauración coordinada, integridad de vínculos, claves y bajas, y tratamiento de sesiones restauradas. |
| Recuperación ante desastres | Requiere decisión del responsable | Aprobar RTO/RPO, roles, entorno alterno y prueba periódica de recuperación. |
| Monitorización | Implementado con limitaciones | Existen health, readiness y eventos técnicos. Falta telemetría con señales separadas de IdP, PostgreSQL y entrega federada. |
| Alertas | Pendiente | Umbrales, escalamiento y evidencia de reacción ante fallos de entrega, certificado, base o proveedor. |
| Disponibilidad | Requiere decisión del responsable | Aprobar SLA, degradación aceptable, redundancia y capacidad del destino. El perfil local no prueba alta disponibilidad. |
| Retención de registros | Implementado con limitaciones | Depuración oportunista de identidad. Resolver retención institucional, plazo máximo de eliminación, respaldo y acceso a logs. |
| Auditoría funcional | Pendiente | Implementar y verificar en su fase aprobada. El diagnóstico técnico no cubre operaciones ni aprobaciones del laboratorio. |
| Autorización multi-sede | Pendiente | Aprobación organizacional y Fase 2.0.4. Probar denegación e aislamiento efectivo por actor, acción, recurso y sede. |
| Pruebas de carga | Pendiente | Medir contención por emisor y cliente, caudal, varias instancias, recuperación y latencia de revocación con carga representativa. |
| Revisión de seguridad de despliegue | Pendiente | Revisión del perímetro, imágenes, gestión de parches, secretos y protección de logs. `npm audit` cubre los lockfiles de Node. |
| Requisitos regulatorios y organizacionales | Requiere decisión del responsable | Confirmar jurisdicción, tipo de datos, privacidad, retención, responsabilidades, validación y requisitos aplicables con responsables competentes. |

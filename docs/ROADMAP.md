# Roadmap de CBC-LAB

[CURRENT_TASK.md](CURRENT_TASK.md) contiene el alcance de la fase autorizada. Los estados y propuestas de este roadmap sirven para planificar. El [estado técnico](PROJECT_STATE.md) y los [informes](reports/) reúnen la evidencia de cierre.

| Fase | Estado | Objetivo | Dependencias y aceptación |
| --- | --- | --- | --- |
| 0 · Fundación | Completada | Establecer el frontend React, TypeScript y Vite. | Repositorio inicial, configuración reproducible y comandos de validación. |
| 1 · Prototipo visual | Completada | Dashboard demostrativo y catálogo de 19 módulos. | Fundación técnica y navegación funcional en la interfaz. |
| 1.1 · Consolidación técnica | Aprobada | Corregir navegación y accesibilidad, proteger anexos y establecer pruebas y CI. | Prototipo inicial. Lint, tipos, pruebas y build; exclusiones verificadas. Punto de restauración `33fc62b`. |
| 1.2 · Motor de formatos | Aprobada y consolidada localmente | Compartir renderer y motor en dos plantillas sintéticas con borradores temporales. | Fase 1.1. Validación independiente de React, versión exacta por registro, sede visual, condiciones y filas repetibles. Punto de restauración `431dd64`. |
| 1.2.1 · Consolidación e infraestructura de agentes | Consolidada localmente | Consolidar el motor y establecer instrucciones, skills, documentos de gestión e informes. | Fase 1.2 aprobada. Commit local de 1.2, 34 pruebas conservadas, ocho skills verificadas y una fuente clara de autorización. Commit local `2e22ad7`. |
| 1.3.0 · Análisis de compatibilidad documental | Aprobada y consolidada localmente | Evaluar el ajuste del motor al primer formato oficial y registrar brechas técnicas. | Cotejo anonimizado y commit local `95dbd5e`. [Dictamen y criterios](reports/FASE_1_3_0.md). |
| 1.3.1 · Piloto sintético de trazabilidad | Aprobada y consolidada localmente | Incorporar una tercera plantilla con encabezado provisional, filas y borradores por sede. | Cierre aprobado de 1.3.0 y commit local `e780e9c`. [Informe y validaciones](reports/FASE_1_3_1.md). |
| 1.3.2 · Diseño de contratos y persistencia | Aprobada y consolidada localmente en `50ff237` | Evaluar arquitectura, API, almacenamiento, versionado, seguridad, auditoría y folios. | Piloto aprobado y 39 pruebas verificadas. [Informe y criterios](reports/FASE_1_3_2.md). |
| 2.0.0 · Fundación del backend | Aprobada y consolidada localmente en `26d2199` | Workspace Express, configuración, salud local, errores técnicos y validación. | Diseño aprobado de 1.3.2. [Informe](reports/FASE_2_0_0.md). |
| 2.0.1 · Infraestructura PostgreSQL | Aprobada y consolidada localmente en `b3e491f` | PostgreSQL local con Compose, roles, pool, transacciones, migraciones y readiness. | Integración con PostgreSQL 18.7 real. Pendientes el arranque en Docker en ambas arquitecturas y CI remoto. [Informe](reports/FASE_2_0_1.md). |
| 2.0.2 · Core de dominio organizacional | Aprobada y consolidada localmente en `8ad2768` | Laboratorios, áreas, usuarios internos y asignaciones con casos de uso y adaptadores PostgreSQL. | Integridad, transacciones, privilegios y validación en PostgreSQL real. [Informe](reports/FASE_2_0_2.md). |
| 2.0.3.0 · Diseño y selección de identidad | Diseño completo, selección pendiente | Comparar proveedores y diseñar integración, modelo y sesiones. | Revisión y selección expresa. [Informe](reports/FASE_2_0_3_0.md). |
| 2.0.3.1 · Implementación de autenticación | Propuesta | Integrar el proveedor aprobado, vincular identidad y crear sesión web sintética. | Proveedor, dependencias y políticas aprobados. [Plan](reports/FASE_2_0_3_0.md#propuesta-para-la-fase-2031). |
| 2.0.3.2 · Validación de seguridad de autenticación | Propuesta | Validar federación, sesión, bajas, recuperación, revocación y seguridad del despliegue. | Implementación verificada y plan de pruebas aprobado. [Amenazas](backend/AMENAZAS_IDENTIDAD.md). |
| 2.0.3.2-C · Validación HTTPS con navegador | Verificada en Linux ARM64 | TLS saliente, reinicio de Keycloak y pruebas automatizadas con Chromium real. | AMD64 nativo queda pendiente. [Informe de C](reports/FASE_2_0_3_2_C.md) |
| 2.0.3.2-D · Cierre de autenticación | Cierre técnico aprobado y consolidado localmente para ARM64 | Contrato efectivo, amenazas, operación, preproducción y propuesta de autorización. | [Informe](reports/FASE_2_0_3_2_D.md). Publicación bloqueada. |
| 2.0.4 · Autorización | Propuesta, pendiente de autorización | Evaluar por actor, acción, recurso y laboratorio. | Validar políticas, decisiones organizacionales y criterios de aislamiento. [Propuesta](backend/SEGURIDAD_Y_AUDITORIA.md#contrato-de-integración-propuesto-para-204) |
| 2.0.5 · Infraestructura de auditoría | Propuesta | Establecer escritura transaccional y acceso separado. | Política de evidencia y pruebas de reversión. |
| 2.1.0 · Persistencia del motor de formatos | Propuesta | Conservar plantillas, versiones y revisiones. | Persistencia aprobada y pruebas de significado histórico. |
| 2.1.1 · API REST de formatos | Propuesta | Exponer consultas y borradores bajo contratos versionados. | Persistencia y políticas validadas, ETag y pruebas de contrato. |
| 2.1.2 · Integración frontend-backend | Propuesta | Incorporar el adaptador HTTP del frontend. | API validada, estados de error y pruebas de navegación. |
| 2.1.3 · Validación integral | Propuesta | Comprobar acceso, concurrencia, recuperación y flujo sintético completo. | Integración validada y aceptación técnica. |
| 3.0 · Expansión de módulos operativos | Propuesta | Incorporar módulos con invariantes y datos autorizados. | Revisión del incremento anterior y autorización por módulo. |

## Alcance autorizado de la Fase 1.3.0

El cotejo usó la descripción estructural anonimizada para comparar campos, tipos, secciones, reglas y versiones con las capacidades del motor y registrar qué decisiones requieren validación del responsable documental. La discrepancia `CBC-FOR-LAB-005-02` / `CBC-FOR-LAB-003-02` sigue pendiente. Conserva ambas referencias como observaciones, hasta que el responsable confirme el código y la versión oficial.

La fase se limita a un informe de compatibilidad. El formulario oficial, backend, API, base de datos, autenticación y auditoría corresponden a decisiones y fases posteriores. El catálogo de módulos de largo plazo se mantiene en el [respaldo técnico](../cbc-lab_backup.sh).

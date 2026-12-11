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
| 2.0.4.0 · Diseño de autorización | Diseño entregado para revisión | Evaluar por actor, acción, recurso y laboratorio. | [Informe y decisiones pendientes](reports/FASE_2_0_4_0.md) |
| 2.0.4.0-R · Diseño definitivo de autorización beta | Cierre documental | Puestos configurables, ámbitos, superusuario, modelo físico candidato y administración condicionada a auditoría. | [Informe](reports/FASE_2_0_4_0_R.md). Implementación pendiente de autorización. |
| 2.0.4.1 · Organización y persistencia de permisos | Verificada para cierre local | Persistencia multi-sede con concesiones explícitas, políticas versionadas y separación de puestos. | [Cierre](reports/FASE_2_0_4_1_C.md) |
| 2.0.4.1-R · Corrección de persistencia y concurrencia | Verificada para cierre local | Vigencia prospectiva, disponibilidad de puestos y concurrencia determinista. | [Cierre](reports/FASE_2_0_4_1_C.md) |
| 2.0.4.1-C · Revisión final de autorización | Validación local completada | Integración de persistencia sin evaluador ni administración operativa. | [Informe](reports/FASE_2_0_4_1_C.md). Publicación bloqueada. |
| 2.0.4.2 · Evaluación de políticas | Aprobación técnica local | Decisión interna multi-sede por actor, acción, recurso y ámbito con denegación por defecto. | [Implementación](reports/FASE_2_0_4_2.md) · [Cierre](reports/FASE_2_0_4_2_C.md) |
| 2.0.4.2-C · Cierre del evaluador | Validado para consolidación local | Matriz de ámbitos de la beta, perfiles explícitos y regresión real de autorización. | [Evidencia](reports/FASE_2_0_4_2_C.md). Publicación bloqueada. |
| 2.0.4.3 · Integración transaccional | Cierre técnico y consolidación local | Piloto sintético con sesión segura, proyección RBAC y escritura coordinada. | Nueve migraciones y regresión reproducida en PostgreSQL, Keycloak y Chromium HTTPS. [Cierre](reports/FASE_2_0_4_3_C.md). |
| 2.0.4.4 · Casos internos de administración | Propuesta pendiente de autorización | Diseñar casos de superusuario para roles, permisos, concesiones, revocaciones y ámbitos con fixtures sintéticos. | Autoridad verificable, prevención de autoescalamiento, separación técnica y concurrencia. Activación operativa condicionada a auditoría persistente verificada. [Requisitos](reports/FASE_2_0_4_3_C.md#integración-git-y-preparación-de-2044). |
| 2.0.4.5 · Aislamiento multi-sede | Propuesta | Verificar aislamiento transversal, concurrencia y consultas. | Casos PostgreSQL, HTTP y navegador cuando corresponda. |
| 2.0.4.6 · Cierre técnico | Propuesta | Revisar riesgos y criterios de autorización. | Evidencia de aislamiento. La administración operativa sigue bloqueada. |
| 2.0.5 · Infraestructura de auditoría | Propuesta | Establecer escritura transaccional, evidencia administrativa y acceso separado. | Política de evidencia y pruebas de reversión. La habilitación operativa requiere aprobación posterior. |
| 2.1.0 · Persistencia del motor de formatos | Propuesta | Conservar plantillas, versiones y revisiones. | Persistencia aprobada y pruebas de significado histórico. |
| 2.1.1 · API REST de formatos | Propuesta | Exponer consultas y borradores bajo contratos versionados. | Persistencia y políticas validadas, ETag y pruebas de contrato. |
| 2.1.2 · Integración frontend-backend | Propuesta | Incorporar el adaptador HTTP del frontend. | API validada, estados de error y pruebas de navegación. |
| 2.1.3 · Validación integral | Propuesta | Comprobar acceso, concurrencia, recuperación y flujo sintético completo. | Integración validada y aceptación técnica. |
| 3.0 · Expansión de módulos operativos | Propuesta | Incorporar módulos con invariantes y datos autorizados. | Revisión del incremento anterior y autorización por módulo. |

## Alcance autorizado de la Fase 1.3.0

El cotejo usó la descripción estructural anonimizada para comparar campos, tipos, secciones, reglas y versiones con las capacidades del motor y registrar qué decisiones requieren validación del responsable documental. La discrepancia `CBC-FOR-LAB-005-02` / `CBC-FOR-LAB-003-02` sigue pendiente. Conserva ambas referencias como observaciones, hasta que el responsable confirme el código y la versión oficial.

La fase se limita a un informe de compatibilidad. El formulario oficial, backend, API, base de datos, autenticación y auditoría corresponden a decisiones y fases posteriores. El catálogo de módulos de largo plazo se mantiene en el [respaldo técnico](../cbc-lab_backup.sh).

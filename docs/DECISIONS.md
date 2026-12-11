# Decisiones de CBC-LAB

## Aprobadas

| Decisión | Alcance y referencia |
| --- | --- |
| Monolito modular como arquitectura objetivo | Límites de dominio, aplicación, interfaz y adaptadores. El frontend actual usa el stack fijado en el lockfile. [Arquitectura](../src/ARQUITECTURA_CBC_LAB.md) |
| Motor declarativo y renderer común | El dominio valida y evalúa en TypeScript. Cada registro conserva el ID y la versión exacta de plantilla. La versión documental es independiente. [Motor](formatos/MOTOR_DE_FORMATOS.md) |
| Demostración sintética | Catálogos ficticios y borradores en memoria. Selección y filtrado por sede en la interfaz. La Fase 1.2 solo realiza operaciones de borrador. [Estado](PROJECT_STATE.md) |
| Instrucciones persistentes para agentes | La Fase 1.2.1 autoriza instrucciones de raíz, skills y documentos de gestión. El alcance de cada fase proviene de autorización expresa. [Instrucciones](../AGENTS.md) |
| Análisis de compatibilidad de Fase 1.3.0 | Evaluación técnica aprobada a partir de la descripción anonimizada y consolidada en `95dbd5e`. El original y sus extracciones quedan fuera del alcance. [Tarea actual](CURRENT_TASK.md) |
| Encabezado provisional del piloto | La extensión es optativa y retrocompatible con el esquema v1. El folio sintético se deriva del ID del borrador al guardar. [Informe de Fase 1.3.1](reports/FASE_1_3_1.md) |
| Dirección del backend | Node.js, Express y TypeScript en monolito modular. PostgreSQL híbrido, REST `/api/v1`, OpenAPI 3.1, ETag e If-Match, auditoría transaccional y Docker Compose local son direcciones técnicas aprobadas. [Diseño](reports/FASE_1_3_2.md) |
| Fundación de Fase 2.0.0 | Workspace `apps/api` con un lockfile común y el frontend en la raíz. Health en loopback y Node 24 como referencia de CI. [Fundación](backend/FUNDACION.md) |
| Infraestructura de Fase 2.0.1 | Fijar PostgreSQL 18.7 multiarch, usar `pg` y `node-pg-migrate`, segregar clústeres y roles y ejecutar solo migraciones ascendentes de infraestructura. Decisiones locales de implementación. [Manual](backend/POSTGRESQL.md) |
| Core organizacional de Fase 2.0.2 | UUID interno, pertenencia de áreas, asignación única, estados independientes y referencias preservadas. Casos internos sin autenticación y sin rutas operativas. [Modelo y decisiones técnicas](backend/ORGANIZACION.md) |
| Conservación de documentos | Originales y extracciones permanecen en su ubicación. Los inventarios de exclusión protegen el árbol de desarrollo y el build. [Archivos internos](ARCHIVOS_INTERNOS.md) |
| Cierre de autenticación en ARM64 | Aprobado para desarrollo sintético local. Producción, datos reales y publicación requieren decisiones separadas. [Informe de D](reports/FASE_2_0_3_2_D.md) |
| Administración de accesos en beta | El superusuario de aplicación es la única autoridad administrativa. Los puestos se configuran como datos, sin asignar permisos por su nombre. Activación operativa condicionada a auditoría persistente. [Revisión](reports/FASE_2_0_4_0_R.md) |
| Arquitectura de autorización en beta | RBAC de ámbito organizacional, guardas tipadas, evaluador en backend y repositorios con ámbito obligatorio. Concesiones vigentes por sede o área, UUID interno y denegación por defecto. Logística geográfica y Uber Direct quedan fuera de la beta. [Cierre](reports/FASE_2_0_4_0_R.md) |
| Persistencia interna de autorización | El candidato de 2.0.4.1 y 2.0.4.1-R conserva integridad por sede, catálogo y política versionados, vigencia prospectiva y revisiones por concesión. La corrección se aplica de forma ascendente. [Cierre](reports/FASE_2_0_4_1_C.md) |
| Matriz técnica del evaluador RBAC para la beta | Los permisos exclusivos de sede requieren ámbito de sede. Los exclusivos de área requieren el área exacta. Los permisos para ambos ámbitos pueden usar la sede para sus áreas activas. La capacidad y el ámbito deben proceder de una misma concesión. Los perfiles declaran explícitamente si requieren guardas. La matriz institucional y la coordinación con escrituras quedan pendientes. [Cierre](reports/FASE_2_0_4_2_C.md) |
| Frontera transaccional de 2.0.4.3 | El caso de uso autentica al actor y coordina recurso y dependencias antes de reevaluar. PostgreSQL comprueba la vigencia de los soportes al iniciar la escritura. La rutina acota bloqueos. La credencial técnica conserva UPDATE solo en contenido del piloto y las ACL históricas. La administración operativa permanece bloqueada. [Cierre](reports/FASE_2_0_4_3_C.md). |

## Pendientes o propuestas

| Decisión | Autoridad o condición pendiente |
| --- | --- |
| Código y versión documental del primer formato | El responsable del laboratorio debe resolver la discrepancia `CBC-FOR-LAB-005-02` / `CBC-FOR-LAB-003-02`. [Decisión documental](formatos/README.md) |
| Metadatos e integración del piloto | Quedan por confirmar la aprobación documental, el folio oficial, las referencias, los catálogos y las reglas operativas. [Informe de Fase 1.3.0](reports/FASE_1_3_0.md) |
| Persistencia y contratos operativos | Quedan pendientes esquema físico operativo, contratos, configuración de despliegue y autorización de implementación. [Modelo](backend/MODELO_Y_PERSISTENCIA.md) · [API](backend/API.md) |
| Ubicación definitiva de los anexos | Requiere aprobar destino, permisos y respaldo antes de trasladar archivos. [Archivos internos](ARCHIVOS_INTERNOS.md) |
| Proveedor y arquitectura de autenticación | Propuesta 2.0.3.0. Keycloak condicionado a capacidad operativa y Auth0 como respaldo sujeto a contrato. Aprobar proveedor, residencia, SLA, recuperación y administración del IdP. [Matriz](backend/PROVEEDORES_DE_IDENTIDAD.md) |
| Vinculación y ciclo de sesión | Propuesta 2.0.3.0. Conservar UUID y vincular por emisor y sujeto. Aprobar alta, MFA, baja, expiración y revocación con sesión web del lado servidor. La vigencia efectiva de asignaciones corresponde a autorización. [Diseño](backend/IDENTIDAD.md) |
| Integración operativa | Autenticación, políticas de acceso, auditoría, folios, migraciones de negocio y vínculo con trazabilidad real siguen pendientes de aprobación. [Informe](reports/FASE_1_3_2.md) |
| Configuración institucional de acceso | Roles, acciones, recursos compartidos, delegación y separación de funciones requieren validación organizacional. RLS queda como defensa adicional futura. [Informe de revisión](reports/FASE_2_0_4_0_R.md) |
| Extensión organizacional y autoridad reservada | Se propone catálogo relacional de puestos y ocupaciones por ámbito, designación administrativa separada de roles editables, alta inicial, recuperación y protección de la última autoridad. Diseño físico y habilitación pendientes. [Informe](reports/FASE_2_0_4_0_R.md) |
| HTTPS para un despliegue | El candidato de C conserva un origen de aplicación, un origen Keycloak y un receptor TLS dedicado dentro de una red privada. El truststore del banco conoce su CA sintética. Perímetro, HSTS y renovación de despliegue quedan pendientes. [Informe de C](reports/FASE_2_0_3_2_C.md) |
| Puntos de restauración y publicación | El punto `50ff237` consolida 1.3.2 localmente. El punto `26d2199` consolida 2.0.0 localmente. El punto `b3e491f` consolida 2.0.1 localmente. El punto `8ad2768` consolida 2.0.2 localmente. Los cambios de 2.0.3.0 permanecen en el árbol de trabajo. [Informe](reports/FASE_2_0_3_0.md) |
| Administración de permisos de la beta | Separar `cbc_app`, `cbc_aut_admin` provisional y `cbc_migraciones` dentro del monolito. En los futuros casos administrativos, rechazar concesiones retroactivas, conservar revisiones e incluir autoridad de actor, revisión esperada y auditoría atómica. Su implementación requiere autorización. [Administración](backend/ADMINISTRACION_DE_PERMISOS.md) |

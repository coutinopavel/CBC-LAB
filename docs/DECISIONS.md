# Decisiones de CBC-LAB

## Aprobadas

| Decisión | Alcance y referencia |
| --- | --- |
| Monolito modular como arquitectura objetivo | Límites de dominio, aplicación, interfaz y adaptadores. El frontend actual usa el stack fijado en el lockfile. [Arquitectura](../src/ARQUITECTURA_CBC_LAB.md) |
| Motor declarativo y renderer común | El dominio valida y evalúa en TypeScript. Cada registro conserva el ID y la versión exacta de plantilla. La versión documental es independiente. [Motor](formatos/MOTOR_DE_FORMATOS.md) |
| Demostración sintética | Catálogos ficticios y borradores en memoria. Selección y filtrado por sede en la interfaz. La Fase 1.2 solo realiza operaciones de borrador. [Estado](PROJECT_STATE.md) |
| Instrucciones persistentes para agentes | La Fase 1.2.1 autoriza instrucciones de raíz, skills y documentos de gestión. El alcance de cada fase proviene de autorización expresa. [Instrucciones](../AGENTS.md) |
| Conservación de documentos | Originales y extracciones permanecen en su ubicación. Los inventarios de exclusión protegen el árbol de desarrollo y el build. [Archivos internos](ARCHIVOS_INTERNOS.md) |

## Pendientes o propuestas

| Decisión | Autoridad o condición pendiente |
| --- | --- |
| Código y versión documental del primer formato | El responsable del laboratorio debe resolver la discrepancia `CBC-FOR-LAB-005-02` / `CBC-FOR-LAB-003-02`. [Decisión documental](formatos/README.md) |
| Análisis de compatibilidad | Propuesta de Fase 1.3.0. Requiere autorización de inicio y permiso expreso para acceder o procesar material interno. [Roadmap](ROADMAP.md) |
| Ubicación definitiva de los anexos | Requiere aprobar destino, permisos y respaldo antes de trasladar archivos. [Archivos internos](ARCHIVOS_INTERNOS.md) |
| Integración operativa | Contratos REST, persistencia, autorización y auditoría siguen como propuestas de etapas posteriores. [Motor](formatos/MOTOR_DE_FORMATOS.md) |
| Puntos de restauración y publicación | El commit de infraestructura 1.2.1 y cualquier publicación posterior requieren autorización específica. [Tarea actual](CURRENT_TASK.md) |

# Roadmap de CBC-LAB

[CURRENT_TASK.md](CURRENT_TASK.md) contiene el alcance de la fase autorizada. Los estados y propuestas de este roadmap sirven para planificar. El [estado técnico](PROJECT_STATE.md) y los [informes](reports/) reúnen la evidencia de cierre.

| Fase | Estado | Objetivo | Dependencias y aceptación |
| --- | --- | --- | --- |
| 0 · Fundación | Completada | Establecer el frontend React, TypeScript y Vite. | Repositorio inicial, configuración reproducible y comandos de validación. |
| 1 · Prototipo visual | Completada | Dashboard demostrativo y catálogo de 19 módulos. | Fundación técnica y navegación funcional en la interfaz. |
| 1.1 · Consolidación técnica | Aprobada | Corregir navegación y accesibilidad, proteger anexos y establecer pruebas y CI. | Prototipo inicial. Lint, tipos, pruebas y build; exclusiones verificadas. Punto de restauración `33fc62b`. |
| 1.2 · Motor de formatos | Aprobada y consolidada localmente | Compartir renderer y motor en dos plantillas sintéticas con borradores temporales. | Fase 1.1. Validación independiente de React, versión exacta por registro, sede visual, condiciones y filas repetibles. Punto de restauración `431dd64`. |
| 1.2.1 · Consolidación e infraestructura de agentes | Implementada y validada, commit pendiente de autorización | Consolidar el motor y establecer instrucciones, skills, documentos de gestión e informes. | Fase 1.2 aprobada. Commit local de 1.2, 34 pruebas conservadas, ocho skills verificadas y una fuente clara de autorización. El commit de 1.2.1 requiere autorización. |
| 1.3.0 · Análisis de compatibilidad documental | Análisis completado, en revisión arquitectónica | Evaluar el ajuste del motor al primer formato oficial y registrar brechas técnicas. | Descripción estructural anonimizada cotejada con el motor. [Dictamen y criterios](reports/FASE_1_3_0.md). |
| 1.3.1 · Diseño de compatibilidad | Propuesta pendiente | Traducir requisitos confirmados a contratos, decisiones de diseño y casos sintéticos de prueba. | Revisión arquitectónica de 1.3.0 y autorización independiente. [Propuesta y criterios](reports/FASE_1_3_0.md#propuesta-técnica-de-fase-131). |

## Alcance autorizado de la Fase 1.3.0

El cotejo usó la descripción estructural anonimizada para comparar campos, tipos, secciones, reglas y versiones con las capacidades del motor y registrar qué decisiones requieren validación del responsable documental. La discrepancia `CBC-FOR-LAB-005-02` / `CBC-FOR-LAB-003-02` sigue pendiente. Conserva ambas referencias como observaciones, hasta que el responsable confirme el código y la versión oficial.

La fase se limita a un informe de compatibilidad. El formulario oficial, backend, API, base de datos, autenticación y auditoría corresponden a decisiones y fases posteriores. El catálogo de módulos de largo plazo se mantiene en el [respaldo técnico](../cbc-lab_backup.sh).

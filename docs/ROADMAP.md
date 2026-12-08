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
| 1.3.2 · Diseño de contratos y persistencia | Diseño documentado, pendiente de revisión | Evaluar arquitectura, API, almacenamiento, versionado, seguridad, auditoría y folios. | Piloto aprobado y 39 pruebas verificadas. [Informe y criterios](reports/FASE_1_3_2.md). |
| 2.0 · Primera implementación de backend | Propuesta pendiente | Evaluar un incremento con borradores sintéticos, versionado y aislamiento por sede. | Revisión de 1.3.2, decisiones de alcance e infraestructura y autorización independiente. [Propuesta y criterios](reports/FASE_1_3_2.md#propuesta-para-la-fase-20). |

## Alcance autorizado de la Fase 1.3.0

El cotejo usó la descripción estructural anonimizada para comparar campos, tipos, secciones, reglas y versiones con las capacidades del motor y registrar qué decisiones requieren validación del responsable documental. La discrepancia `CBC-FOR-LAB-005-02` / `CBC-FOR-LAB-003-02` sigue pendiente. Conserva ambas referencias como observaciones, hasta que el responsable confirme el código y la versión oficial.

La fase se limita a un informe de compatibilidad. El formulario oficial, backend, API, base de datos, autenticación y auditoría corresponden a decisiones y fases posteriores. El catálogo de módulos de largo plazo se mantiene en el [respaldo técnico](../cbc-lab_backup.sh).

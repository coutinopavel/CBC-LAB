# Estado del proyecto CBC-LAB

## Base técnica

El motor de Formatos de Fase 1.2 quedó consolidado localmente en `431dd64`, con la Fase 1.1 como base en `33fc62b`. La Fase 1.2.1 añadió infraestructura documental e instrucciones para agentes, con su commit pendiente de autorización. La Fase 1.3.0 completó el cotejo de la descripción anonimizada y el informe está listo para revisión arquitectónica. Consulta [CURRENT_TASK.md](CURRENT_TASK.md) para el alcance autorizado y [ROADMAP.md](ROADMAP.md) para el estado de las fases.

| Área | Estado actual |
| --- | --- |
| Aplicación | Dashboard, 19 rutas de módulo, 404, navegación adaptable y contexto visual de sede. Dieciocho módulos conservan la vista genérica. |
| Formatos | Dos especificaciones sintéticas usan el mismo renderer, validación declarativa, condiciones, grupos repetibles y tablas. Los borradores se asocian a plantilla, versión y sede. |
| Simulación | Dashboard, perfil, catálogos y registros de demostración. La sede filtra visualmente los registros y los borradores en memoria se pierden al recargar. |
| Validación | Lint, TypeScript, 34 pruebas y build. El workflow versionado usa Node 24. La Fase 1.2 comprobó sus pasos localmente y recorrió los tamaños de pantalla acordados en Chromium. |
| Documentos | Los archivos internos y los derivados quedan fuera del código, Git y build actuales. El primer formato oficial sigue pendiente de confirmación documental. |

## Límites y riesgos

- El cambio de sede y el repositorio en memoria tienen alcance demostrativo. La persistencia, el aislamiento efectivo, la autorización, las firmas y la auditoría corresponden al backend futuro.
- Los originales permanecen localmente junto al frontend. La reubicación requiere autorización. El nombre anterior de una carpeta de exportación permanece en el historial previo al punto `33fc62b`. Los informes evitan repetir ese identificador.
- La captura estructural del piloto anonimizado encaja en el motor. El encabezado con metadatos oficiales, la trazabilidad operativa y el código documental dependen de decisiones pendientes. [Informe de Fase 1.3.0](reports/FASE_1_3_0.md)
- La ejecución remota de CI y las diferencias entre otras superficies o versiones de Codex requieren verificación en su entorno respectivo.

Detalles en [estado del frontend](../src/ESTADO_ACTUAL_CBC_LAB.md), [motor de formatos](formatos/MOTOR_DE_FORMATOS.md) y [archivos internos](ARCHIVOS_INTERNOS.md).

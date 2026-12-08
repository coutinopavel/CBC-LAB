# Fase 1.3.2 · Diseño de contratos y persistencia

**Autorización** La Fase 1.3.1 fue aprobada para consolidación local. La Fase 1.3.2 está autorizada como diseño arquitectónico y documental. La Fase 2.0 permanece como propuesta.

**Base local** Piloto sintético consolidado en `e780e9c`.

**Estado** Diseño documental listo para revisión. Las decisiones de implementación y la consolidación de esta fase quedan pendientes de autorización.

## Alcance

- Evaluar el backend futuro como monolito modular con Node.js, Express, TypeScript y PostgreSQL.
- Diseñar contratos REST preliminares, modelo de datos y alternativas de persistencia. Documentar versionado, migraciones, concurrencia, seguridad, auditoría y folios.
- Entregar documentación en `docs/backend/` y un [informe de fase](reports/FASE_1_3_2.md) con evidencia, riesgos y propuesta de Fase 2.0.

## Restricciones

Usar ejemplos sintéticos y mantener fuera del análisis originales, extracciones y datos confidenciales. Conservar el código funcional, las dependencias y los entornos. Servidor, API operativa, base de datos, migraciones ejecutables y controles reales permanecen fuera de alcance. Mantener pendiente el código documental oficial y exclusivamente sintético el folio actual. La autorización de Git cubre únicamente la consolidación local de 1.3.1 y el alcance termina en la documentación de 1.3.2.

## Criterios de aceptación

- Contratos, modelo y arquitectura coherentes con la plantilla exacta y el repositorio actual.
- Estrategias de persistencia, concurrencia, autorización y auditoría comparadas con casos verificables y decisiones pendientes explícitas.
- Lint, TypeScript, 39 pruebas y build satisfactorios. Índice vacío y entregables exclusivamente documentales.

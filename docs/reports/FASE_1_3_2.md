# Fase 1.3.2 · Diseño de contratos y persistencia

**Estado** Diseño documental completado, pendiente de revisión y autorización de las decisiones de implementación.

## Consolidación y base

La Fase 1.3.1 quedó consolidada localmente en `e780e9cb3ead2ab18bf656db173a367eb980e7d4` con el mensaje `feat: add CBC-LAB synthetic traceability pilot`. El commit contiene los 15 archivos autorizados del piloto y su documentación. Su padre es `95dbd5e` y los puntos anteriores se conservan. Los dos borradores preexistentes y los archivos internos quedaron fuera del índice y de `dist/`.

## Entregables

| Documento | Cobertura |
| --- | --- |
| [Arquitectura](../backend/ARQUITECTURA.md) | Monolito modular, evaluación de stack, capas, módulos, dependencias, puertos, configuración y errores. |
| [Modelo y persistencia](../backend/MODELO_Y_PERSISTENCIA.md) | Comparación relacional, JSONB e híbrida. Entidades y relaciones conceptuales, datos dinámicos e integridad. |
| [API preliminar](../backend/API.md) | Recursos bajo `/api/v1`, DTO, solicitudes, respuestas, errores, validaciones, filtros, paginación y OpenAPI. |
| [Concurrencia y folios](../backend/CONCURRENCIA_Y_FOLIOS.md) | Revisión, ETag, If-Match, conflictos, idempotencia y límites transaccionales. Alternativas de folio. |
| [Seguridad y auditoría](../backend/SEGURIDAD_Y_AUDITORIA.md) | Identidad, sesión, permisos por recurso y sede e historial consistente con las mutaciones. |
| [Versionado y migraciones](../backend/VERSIONADO_Y_MIGRACIONES.md) | Versiones y revisiones independientes, preservación histórica y maniobras futuras de migración y recuperación. |

## Decisiones, alternativas y bloqueos

- **Aprobado.** Dirección de monolito modular, motor declarativo común y alcance demostrativo actual. La fase autoriza el diseño. El frontend y su repositorio en memoria siguen vigentes.
- **Recomendado.** Evaluar Node.js, Express y TypeScript con PostgreSQL e integración mediante puertos. Favorecer un modelo híbrido con identidad, sede, relaciones y revisiones en estructura relacional, y valores variables por revisión en JSONB. Las alternativas relacional y documental se conservan para comparación.
- **Recomendado.** Usar HTTP condicional con ETag fuerte e If-Match, protección idempotente en creación de borradores y revisiones transaccionales con auditoría. Empezar con concurrencia por registro y medir contención antes de granularizar. [Semántica HTTP](https://www.rfc-editor.org/rfc/rfc9110.html) · [Tipos JSON de PostgreSQL](https://www.postgresql.org/docs/current/datatype-json.html)
- **Pendiente.** Selección de versiones, proveedor de identidad, política de roles, retención, elección definitiva de persistencia, reglas de folio y aprobación, cardinalidades operativas y confirmación del código y revisión oficial. La discrepancia documental sigue pendiente. El folio actual es exclusivamente sintético.

## Riesgos y aceptación

| Riesgo | Criterio de aceptación de diseño |
| --- | --- |
| Acceso cruzado por sede o recurso | El diseño exige contexto autenticado y consulta acotada. Incluye rechazo sin exposición ante acceso no autorizado. |
| Pérdida de cambios o duplicación | El contrato distingue `412`, `428` y `409`. Identifica escrituras y eventos que se confirman juntos y cómo se prueba un reintento. |
| Pérdida de significado histórico | Las revisiones conservan la versión exacta. El diseño cubre disponibilidad histórica, lector y catálogos, y preserva las versiones publicadas. |
| Pérdida o exposición de evidencia | Se separan log operativo, evento de auditoría y valores protegidos. El diseño establece trazabilidad transaccional y pruebas de falla y acceso. |
| Folio técnico confundido con uno oficial | El ejemplo devuelve `folio: null` al crear un borrador. La asignación futura se condiciona al ámbito y a la operación aprobados. |
| Cambios invasivos al introducir el backend | Se conserva el contrato frontend actual como referencia. El plan de migración contempla compatibilidad, verificación, respaldo y restauración. |

## Verificación

Pasaron lint, comprobación de tipos, las 39 pruebas y build antes de consolidar la Fase 1.3.1 y al cierre documental de la Fase 1.3.2. Se revisaron enlaces internos, ejemplos JSON, consistencia de rutas y estados, la cadena de commits y las exclusiones de archivos internos. Las validaciones ejecutadas pertenecen al frontend actual y al contenido documental. Los casos de backend son especificaciones de aceptación futura.

La Fase 1.3.2 conserva el código funcional y las dependencias. Sus documentos quedan en el árbol de trabajo con el índice vacío. `main` está cinco commits por delante de la referencia local `origin/main`. La publicación remota y cualquier commit de esta fase requieren autorización independiente.

## Propuesta para la Fase 2.0

**Objetivo propuesto.** Implementar, previa autorización, una primera sección vertical de borradores sintéticos. Mantener los contratos de emisión oficial, movimientos reales y evidencia regulatoria fuera del incremento inicial.

1. **Aprobar decisiones de entrada.** Seleccionar versiones soportadas, modelo de persistencia, proveedor de identidad, matriz de acceso y política inicial de auditoría. Confirmar el alcance de infraestructura y las reglas para incorporar dependencias y migraciones.
2. **Definir el contrato comprobable.** Aprobar DTO de plantilla exacta y borrador, errores, paginación, ETag e idempotencia. Adoptar OpenAPI si las herramientas y pruebas de contrato son compatibles.
3. **Probar un incremento sintético.** Proponer primero lecturas y guardado de borradores con sede verificada, versión exacta y revisión transaccional. Diseñar datos de prueba reproducibles y habilitar el adaptador HTTP de forma explícita.
4. **Validar recuperación y seguridad.** Incluir aislamiento entre sedes, autenticación, validación de payload, reintentos, auditoría obligatoria y restauración de una copia sintética. Preparar límites, métricas y estrategia de reversión.

**Criterios de aceptación propuestos.** Dos actores autorizados obtienen un éxito y un conflicto al editar la misma revisión. Un acceso cruzado carece de efectos y de filtración de existencia. Una creación reintentada no duplica registro ni auditoría. Un registro de una versión anterior conserva su significado. Ante un fallo de auditoría obligatoria se revierte la escritura. Las reglas documentales y operativas pendientes se mantienen excluidas del piloto.

La Fase 2.0 permanece como propuesta sujeta a autorización.

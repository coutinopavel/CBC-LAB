# Fase 1.3.1 · Piloto sintético de trazabilidad

**Estado** Implementado y validado. Commit de esta fase pendiente de autorización.

## Consolidación previa

| Fase | Commit local | Contenido |
| --- | --- | --- |
| 1.2.1 | `2e22ad77ea16b3ff979a20baf6b3c05c85bf4440` | `chore: establish CBC-LAB agent skills and development governance`. 21 archivos de instrucciones, skills y documentación. |
| 1.3.0 | `95dbd5e210cbaa03d54115a42dfbd231fd95bf7d` | `docs: complete CBC-LAB phase 1.3.0 compatibility analysis`. Siete archivos del análisis y su estado documental. |

En los seis archivos compartidos se indexaron las versiones exactas de 1.2.1, recuperadas de las ediciones registradas, dejando en el árbol de trabajo las ediciones de 1.3.0. La secuencia de padres es `431dd64 → 2e22ad7 → 95dbd5e`. Se revisó el contenido del índice antes de cada commit. Los anexos internos, las extracciones y los borradores vacíos preexistentes quedaron fuera.

## Arquitectura y decisiones

[El piloto `DEMO-TRAZABILIDAD-001`](../../src/modules/formatos/adaptadores/especificaciones/trazabilidad.demo.json) usa el mismo `RegistroPlantillas`, motor TypeScript, `FormRenderer` y repositorio en memoria que las otras dos plantillas. La tabla plana declara unidad, contenedor, responsable sintético, fecha de evento y destino. El motor genera IDs estables por fila y mantiene las observaciones multilínea en el registro. El piloto omite límites de filas y reglas de obligatoriedad y unicidad que siguen pendientes de confirmación.

Se añadió el bloque optativo `plantilla.metadatosDocumentales` al esquema v1 porque la referencia provisional y la aprobación tienen su propia semántica. El bloque declara un texto provisional y una fecha ISO de calendario o `null` para representar aprobación pendiente. Las plantillas previas conservan su esquema y apariencia. El folio sintético muestra un aviso antes de guardar y después se deriva del ID persistido del borrador con prefijo `DEMO-`. Así se mantiene estable al consultar y editar. El ID interno de la plantilla usa minúsculas según el validador y la interfaz muestra la referencia provisional solicitada.

La composición pasa metadatos y folio al encabezado común. El folio y la aprobación permanecen fuera de los valores de captura. La sede y la versión exacta de la plantilla se conservan en el contrato de borrador. La captura durante el cambio de sede utiliza la confirmación existente.

## Evidencia y criterios de aceptación

| Control | Resultado |
| --- | --- |
| Lint, TypeScript y build | Satisfactorios. |
| Vitest | **39 de 39**. Las 34 pruebas anteriores siguen pasando. Cinco nuevas comprueban el registro compatible de las tres plantillas, metadatos válidos e inválidos, tipos de fila, observaciones, guardado, reapertura, folio estable, edición y cambio de sede. |
| Chromium | Pasó a **1440×900, 390×844 y 320×700**. Se abrieron las tres plantillas. En el piloto se comprobaron teclado, foco, creación y eliminación de filas, edición, guardado, reapertura, Confirmar y Cancelar al cambiar de sede y desplazamiento horizontal interno en móvil. |
| Confidencialidad | Los 28 archivos internos inventariados quedaron fuera de los commits y del contenido de `dist/`. La fuente documental del piloto fue el insumo anonimizado y el [dictamen aprobado](FASE_1_3_0.md). |
| Git | `git diff --check` y la revisión del historial fueron satisfactorios. La rama `main` está cuatro commits por delante de la referencia local `origin/main`, con índice vacío. La Fase 1.3.1 permanece en el árbol de trabajo. |

## Archivos de esta fase

- **Nuevos:** `src/modules/formatos/adaptadores/especificaciones/trazabilidad.demo.json`, `src/modules/formatos/dominio/trazabilidad.test.ts` y este informe.
- **Dominio:** `src/modules/formatos/dominio/{modelo,esquema,valores}.ts`.
- **Interfaz y pruebas:** `src/modules/formatos/ui/{FormatosPage,FormatosPage.test,FormRenderer}.tsx` y `src/modules/formatos/ui/formatos.css`.
- **Documentación:** `docs/{CURRENT_TASK,DECISIONS,PROJECT_STATE,ROADMAP}.md` y `docs/formatos/MOTOR_DE_FORMATOS.md`.

## Límites y riesgos

El folio y el registro son sintéticos y desaparecen al recargar. La selección de sede solo filtra los borradores demostrativos. Los textos de unidad, contenedor y destino carecen de integridad referencial, y la selección de un responsable ficticio carece de valor de identidad autenticada. La edición de un borrador sustituye el conjunto de valores, por lo que un historial de eventos requerirá diseñar reglas de corrección, retención y concurrencia. La aprobación documental y la discrepancia del código oficial siguen pendientes.

## Propuesta para la Fase 1.3.2

Revisar el piloto con el responsable documental y de arquitectura. Acordar la forma de presentar metadatos oficiales, la titularidad del folio, las referencias de unidad y contenedor, el tratamiento de cambios y los límites del contexto de sede. Usar únicamente casos sintéticos para evaluar alternativas.

**Criterios de aceptación propuestos.** Documentar las decisiones aprobadas y las que sigan abiertas, definir contratos y los casos de rechazo correspondientes, y comprobar que las versiones previas conservan su significado. La propuesta requiere autorización independiente.

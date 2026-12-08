# Modelo conceptual y estrategia de persistencia

**Estado** PostgreSQL con modelo híbrido relacional y JSONB es la dirección aprobada. La Fase 2.0.1 implementa [infraestructura y una migración técnica](POSTGRESQL.md). El [modelo organizacional](ORGANIZACION.md) es el primer esquema relacional de dominio desde 2.0.2. Las migraciones de los demás módulos requieren autorización de sus fases.

## Alternativas

| Estrategia | Ventaja | Costo o riesgo |
| --- | --- | --- |
| Relacional por campo o familia de formatos | Tipos, restricciones y consultas explícitas con integridad de base. | Cada plantilla variable exige cambios de esquema, o bien un modelo de atributos que complica tipos, combinaciones y mantenimiento histórico. |
| Documento JSONB como registro completo | Alta flexibilidad y preservación del documento capturado. | Identidad, acceso por sede, unicidad y relaciones quedan difíciles de garantizar si se alojan solo en el documento. Un índice del documento no reemplaza esas restricciones. |
| Híbrida | Columnas y claves para invariantes, JSONB para especificaciones y captura dinámica asociada a la versión exacta. | Obliga a separar bien atributos y valores, validar captura en servidor y controlar dónde se indexa JSONB. |

**Recomendación condicionada.** Usar estructura relacional para identidad, ámbito, roles, fechas, folios, estado, revisión, referencias operativas y versiones. Guardar el esquema publicado y los `Valores` dinámicos de cada revisión en JSONB. Si un dato dinámico necesita FK, unicidad, búsqueda crítica o control de acceso, darle una relación o proyección tipada con fuente de verdad explícita. Medir consultas antes de agregar índices JSONB y decidir qué rutas admiten búsqueda. Si el orden tiene significado, representarlo mediante arreglos o un campo explícito. [Tipos JSON de PostgreSQL](https://www.postgresql.org/docs/current/datatype-json.html)

## Entidades y grado de confirmación

«Confirmado» indica que el concepto ya existe en el frontend o en el informe aprobado. Las relaciones físicas, gobernanza y cardinalidades propuestas siguen pendientes de revisión.

| Entidad | Evidencia y diseño conceptual |
| --- | --- |
| Laboratorio | Confirmado como contexto demostrativo. Identidad estable y vigencia propuestas. Es ámbito de registros y de asignaciones. |
| Área | Propuesta. Pertenece a un laboratorio. Identificación, estructura y obligatoriedad pendientes. |
| Usuario | Propuesto como identidad autenticada. La plantilla piloto solo captura un responsable sintético. La identidad del actor debe proceder de una fuente verificada y el responsable declarado es un concepto distinto. |
| Rol y permiso | Propuestos. Un rol reúne permisos por acción. Identidades, catálogo y segregación de funciones pendientes. |
| Asignación usuario–laboratorio | Propuesta. Vincula la membresía vigente a una sede. Una relación de asignación–rol permite varios roles cuando se apruebe. Un permiso de una sede no se traslada a otra. |
| Equipo | Concepto de catálogo ficticio. Equipo real propuesto con adscripción a laboratorio y área si procede. La relación con un área debe coincidir con el laboratorio del equipo. |
| Plantilla | Confirmada. Identidad interna estable, nombre y clasificación. Proponer unicidad global de `idInterno` y disponibilidad por laboratorio sin duplicar el catálogo. |
| Versión de plantilla | Confirmada por el par `idInterno` y `versionEspecificacion`. Una versión física pertenece a una plantilla, tiene esquema y metadatos documentales independientes. El registro referencia la versión exacta y el contenido publicado se conserva inmutable. Su vigencia y disponibilidad se gestionan aparte. |
| Registro | Confirmado como borrador sintético asociado a sede y versión. Propuesta de identidad estable, estado, marcas de servidor y revisión actual. |
| Revisión de registro | Confirmada como contador en memoria. Propuesta de revisiones inmutables con unicidad por registro y número, captura dinámica, autor verificado y marca de servidor. El registro apunta a una revisión propia. La revisión inicial se crea junto al registro. |
| Folio | Confirmado solo como etiqueta sintética derivada del ID. Propuesta de asignación separada, unicidad en el ámbito aprobado y trazabilidad de anulaciones. |
| Evento de auditoría | Propuesto. Identifica actor, sede, recurso, operación y correlación. Retención y visibilidad pendientes. |
| Lote, unidad biológica, contenedor y movimiento | El piloto describe unidad, contenedor y evento por fila y plantea lote como relación futura. Sus identidades reales y cardinalidades no están confirmadas. Evaluar relaciones de unidad a lote, adscripción y vigencia del contenedor y movimiento como hecho con identidad propia. Vincular una fila al evento operativo mediante una relación explícita si se autoriza. |

```mermaid
erDiagram
    LABORATORIO ||--o{ AREA : agrupa
    LABORATORIO ||--o{ EQUIPO : adscribe
    AREA o|--o{ EQUIPO : ubica
    LABORATORIO ||--o{ ASIGNACION : delimita
    USUARIO ||--o{ ASIGNACION : recibe
    ASIGNACION ||--o{ ASIGNACION_ROL : incluye
    ROL ||--o{ ASIGNACION_ROL : asigna
    ROL ||--o{ ROL_PERMISO : agrupa
    PERMISO ||--o{ ROL_PERMISO : habilita
    PLANTILLA ||--o{ VERSION_PLANTILLA : versiona
    VERSION_PLANTILLA ||--o{ REGISTRO : define
    LABORATORIO ||--o{ REGISTRO : delimita
    REGISTRO ||--|{ REVISION_REGISTRO : conserva
    REGISTRO ||--o| FOLIO : identifica
    LABORATORIO ||--o{ EVENTO_AUDITORIA : contextualiza
    USUARIO o|--o{ EVENTO_AUDITORIA : origina
```

El diagrama muestra el diseño candidato. La relación opcional entre un usuario y un evento permite actores de sistema con identidad de servicio propia. El evento de auditoría conserva la identidad del objeto incluso cuando su vinculación es polimórfica. Para operaciones de registros puede conservar el vínculo tipado a la revisión. Las identidades, ámbitos y revisiones históricas se preservan según política de retención. Delimitaciones de laboratorio deben verificarse tanto en relaciones como en los casos de uso.

**Aceptación futura.** Una captura dinámica nueva no exige migración de almacenamiento si no cambia una invariante. Se rechazan una revisión vinculada a otro registro, un equipo con área de otra sede y una referencia a una versión inexistente. Un evento real solo se admite con entidades y reglas operativas confirmadas.

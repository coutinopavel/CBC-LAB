# Concurrencia, transacciones y folios

**Estado** Propuestas sin implementación ni nomenclatura documental aprobada.

## Concurrencia optimista

La revisión que ya existe en el [repositorio en memoria](../../src/modules/formatos/adaptadores/RepositorioEnMemoria.ts) se proyectaría a nivel HTTP como ETag fuerte. El servidor mantiene una revisión creciente por registro. Al actualizar, la condición de escritura incluye sede, ID, revisión esperada y estado editable. Comparar en la operación de escritura o bajo un bloqueo adecuado evita perder cambios entre lectura y guardado. El resultado escrito y el ETag deben describir la misma revisión. [RFC 9110 sobre If-Match](https://www.rfc-editor.org/rfc/rfc9110.html#name-if-match) · [RFC 6585 sobre 428](https://www.rfc-editor.org/rfc/rfc6585.html#section-3)

```mermaid
sequenceDiagram
    participant A as Operador sintético A
    participant B as Operador sintético B
    participant S as Backend futuro
    A->>S: Consulta
    B->>S: Consulta
    S-->>A: Revisión 1 y ETag fuerte
    S-->>B: Revisión 1 y ETag fuerte
    A->>S: Guardado con If-Match de revisión 1
    S-->>A: 200 con revisión 2
    B->>S: Guardado con If-Match de revisión 1
    S-->>B: 412 y opción de volver a consultar
```

La interfaz mantiene el borrador local al recibir `412`, consulta la versión vigente y permite comparar antes de una nueva edición autorizada. El servidor no combina automáticamente cambios. `428` indica ausencia del token, `409` un estado incompatible cuando la revisión está vigente. Revalidar permisos antes de revelar cualquier conflicto o dato del recurso.

| Granularidad | Evaluación |
| --- | --- |
| Registro completo | Recomendada para borradores iniciales. Coincide con el renderer y el repositorio actual. Detecta conflictos incluso entre filas diferentes. |
| Sección o fila | Alternativa si los registros periódicos muestran conflictos frecuentes entre operadores. Requiere IDs persistentes, tokens independientes, autorización por recurso y una estrategia para invariantes que crucen filas. |
| Evento inmutable por adición | Alternativa para movimientos u ocurrencias que deban preservar identidad e historial. Las correcciones se representarían de forma explícita según su flujo aprobado. No se deriva automáticamente de la edición de una fila. |

## Idempotencia y límites transaccionales

- **Creación de borrador.** `Idempotency-Key` identifica el intento, acotado por actor, sede, método y ruta. Comparar una huella de la intención canónica. La creación, su revisión inicial, el evento aplicable y el resultado de idempotencia se confirman juntos. Reintentar la misma intención devuelve el resultado original autorizado, incluida su revisión original. Antes de reutilizarlo se verifica de nuevo el permiso. Si la clave se reutiliza con otros valores, devolver `409`. Definir vigencia, tamaño de clave y tratamiento de solicitudes en curso antes de implementar. Tras expiración se pierde esa garantía.
- **Edición.** Confirmar cambio y nueva revisión con su evento aplicable en una transacción. Si la red falla tras el commit, consultar el registro antes de repetir. El token anterior impide aplicar una segunda escritura inadvertidamente. `If-Match` controla concurrencia y no garantiza por sí solo reproducir la misma respuesta.
- **Publicación y corrección.** Publicar una versión y su evento juntos. Una corrección autorizada crea una revisión, conserva la anterior y registra el motivo en la misma transacción. Emisión de folio, cambio de estado y auditoría deben ser atómicos si el flujo aprobado los une.
- **Invariantes de varias filas.** Usar una restricción relacional o proteger las filas involucradas en orden estable. Si el requisito exige aislamiento serializable, manejar reintentos completos acotados y conservar idempotencia. Evitar operaciones de red dentro de la transacción. Para comunicaciones posteriores, evaluar una bandeja transaccional y entrega idempotente. [Aislamiento de PostgreSQL](https://www.postgresql.org/docs/current/transaction-iso.html)

## Folios documentales

El ID de registro tiene identidad técnica permanente. El folio actual con prefijo `DEMO-` sirve exclusivamente en el piloto en memoria. Un folio oficial futuro requerirá confirmar si se asigna al crear, aprobar o cerrar, cuál es el periodo y su zona horaria, qué papel tienen la sede y el tipo documental, y cómo se manejan huecos, reservas, anulaciones y cambios de código.

| Alternativa | Evaluación |
| --- | --- |
| Secuencia global | Simple y escalable para un número técnico único. Puede presentar huecos por concurrencia, rollback o fallos; no satisface por sí sola correlativos por sede y periodo. |
| Contador transaccional por ámbito aprobado | Permite coordinar un correlativo por sede, periodo y tipo cuando corresponda. Requiere proteger la fila de contador, unicidad en base y evaluar contención. La política ante cancelaciones sigue siendo independiente. |
| Folio asignado por sistema externo | Conveniente si otra fuente gobierna la numeración. Exige conciliación, idempotencia externa y un estado verificable ante fallos parciales. |

Si el dominio exige un folio interno, proponer una entidad con ámbito, valor y vínculo único al registro cuando proceda. La asignación debe ser idempotente para el mismo registro y mantener los valores anulados según la política. Los ejemplos REST devuelven `folio: null` en creación de borrador. El formato de folio oficial queda por confirmar. [Secuencias de PostgreSQL](https://www.postgresql.org/docs/current/functions-sequence.html)

**Aceptación y rechazo futuros.** Dos operadores que parten de la misma revisión producen un éxito y un `412`. Dos solicitudes de creación con misma clave e intención producen un registro y un evento. Una clave reutilizada con otro cuerpo devuelve `409`. Si se aprueba foliar, la asignación concurrente jamás duplica el folio en su ámbito y una transacción abortada no deja una asignación efectiva sin registro.

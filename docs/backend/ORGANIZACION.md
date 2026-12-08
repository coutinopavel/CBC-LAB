# Dominio organizacional

La Fase 2.0.2 implementa un módulo interno con casos de uso para laboratorio, área, usuario interno y asignación. La identidad autenticada futura se vinculará por un contrato separado a la identidad interna. El nombre del usuario es una etiqueta administrativa sintética.

## Modelo conceptual y relacional

```mermaid
erDiagram
    LABORATORIO ||--o{ AREA : contiene
    LABORATORIO ||--o{ ASIGNACION : recibe
    USUARIO_INTERNO ||--o{ ASIGNACION : participa
```

| Entidad | Tabla en `cbc_infra` | Atributos específicos |
| --- | --- | --- |
| Laboratorio | `organizacion_laboratorios` | Nombre de presentación. |
| Área | `organizacion_areas` | Nombre y referencia obligatoria a un laboratorio. |
| Usuario interno | `organizacion_usuarios` | Nombre de presentación. Puede tener cero o varias asignaciones. |
| Asignación | `organizacion_asignaciones` | Referencias obligatorias al usuario y laboratorio. Un registro por par usuario–laboratorio. |

Cada tabla tiene una PK UUID, estado `activo` o `inactivo`, y marcas `creado_en` y `actualizado_en` como `timestamptz` generadas por PostgreSQL. El adaptador usa el UUID de Node como predeterminado. El dominio normaliza el formato de UUID y recorta el nombre, con un máximo técnico de 120 caracteres. PostgreSQL verifica tipo, longitud, contenido, estado, unicidad y referencias. Los nombres pueden repetirse.

El registro se crea activo. El cambio de estado conserva el ID, sus relaciones y la fecha de creación. Repetir el mismo estado conserva la última fecha de actualización. El estado de cada entidad se administra de forma independiente. Tras desactivar un laboratorio o usuario, siguen disponibles sus áreas o asignaciones en las consultas internas. La asignación puede reactivarse con su mismo UUID. Una asignación existente impide crear un duplicado aunque esté inactiva. El modelo conserva referencias y estado actual. La reconstrucción del historial de transiciones corresponde a auditoría futura.

Las tres FK restringen borrados y cambios de ID de los padres referenciados. Los índices por laboratorio permiten consultar áreas y asignaciones. El índice único del par, con el usuario primero, cubre la consulta por usuario y arbitra altas duplicadas aun con transacciones concurrentes. Los ciclos de baja, reasignación, vigencia efectiva y permisos por laboratorio quedan pendientes de decisiones operativas. [Restricciones e índices de PostgreSQL 18](https://www.postgresql.org/docs/18/ddl-constraints.html)

## Capas y contratos

| Capa | Responsabilidad |
| --- | --- |
| `dominio/entidades.ts` | Entidades, estado, errores y validación de entradas en TypeScript puro. |
| `aplicacion/repositorios.ts` | Contrato tipado para crear, buscar, cambiar estado y consultar áreas o asignaciones por referencia. |
| `aplicacion/casosDeUso.ts` | Validación, generación de ID inyectada y delegación al repositorio. La ausencia devuelve `null` al consultar o cambiar estado y una colección vacía al listar. |
| `infraestructura/postgres.ts` | Consultas parametrizadas, traducción de conflictos conocidos y composición mediante pool. `ejecutarEnTransaccion` entrega los mismos casos de uso ligados a un solo cliente PostgreSQL. |

Los consumidores internos disponen de creación, consulta por UUID y cambio de estado para las cuatro entidades, además de listados de áreas por laboratorio y asignaciones por usuario o laboratorio. La aplicación interpreta las violaciones de clave como errores de dominio sin publicar el diagnóstico SQL. Las consultas por laboratorio tienen un filtro explícito. La autorización y el aislamiento de seguridad por laboratorio siguen en el plan de la Fase 2.0.4.

## Migración y roles

`202612080002_organizacion.js` añade cuatro tablas, dos índices secundarios y el disparador de fecha desde el rol migrador. Conserva la migración técnica anterior y aprovecha el esquema ya aprovisionado con un prefijo propio, sin ampliar privilegios de creación a nivel de base. `cbc_app` recibe lectura, inserción por columnas y actualización únicamente de `estado` en las tablas del módulo. Los roles técnicos, el orden de ejecución y la estrategia ascendente de recuperación están en el [manual PostgreSQL](POSTGRESQL.md#migraciones-y-transacciones).

Los datos de prueba se generan en tiempo de ejecución en un clúster aislado. Los escenarios de consulta y cambios de estado revierten sus fixtures. El escenario de commit conserva filas sintéticas hasta que se detiene el clúster de pruebas. La API HTTP mantiene las rutas técnicas y el frontend sigue usando su repositorio en memoria.

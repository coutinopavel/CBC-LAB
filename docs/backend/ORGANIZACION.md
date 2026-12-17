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

## Extensión propuesta para la beta

La persistencia actual conserva una asignación por par usuario–laboratorio. Un área pertenece a un laboratorio y el esquema aún carece de puesto, ocupación de puesto y adscripción del usuario a un área. Puestos, roles y permisos tienen ciclos distintos. La concesión autorizante sigue siendo explícita y evaluable en el servidor. [Modelo de permisos](MODELO_DE_PERMISOS.md)

| Concepto | Responsabilidad y relación propuesta |
| --- | --- |
| Usuario interno | UUID estable de la persona en CBC-LAB. Su alta, baja y estado son independientes de los puestos que ocupa. |
| Laboratorio y área | El laboratorio delimita la sede. El área es una unidad del mismo laboratorio y cualquier referencia debe ser coherente con esa pertenencia. |
| Asignación organizacional | Relación de pertenencia usuario–laboratorio. Se conserva la unicidad existente y su UUID, sin convertirla en permiso. |
| Puesto laboral | Catálogo relacional con ID estable, nombre, descripción y estado administrativo. Se puede crear, renombrar y desactivar conservando su historial. Los puestos se consultan como datos, sin enumeraciones cerradas en TypeScript. |
| Ocupación de puesto | Relación propuesta entre una asignación organizacional y un puesto. Puede incluir un área de la misma sede y un intervalo de vigencia. Una asignación admite varios puestos sin duplicarse. |
| Disponibilidad de puesto por sede | Permite distinguir una distribución confirmada de una distribución pendiente. Para Chofer de entregas, las sedes confirmadas son Periférico e ITESO exclusivamente. La lista restante de ubicaciones queda pendiente. La disponibilidad de un puesto no equivale a autorización. |
| Perfil sugerido y rol de autorización | Un puesto puede asociarse con varios perfiles o roles sugeridos y un mismo perfil puede corresponder a varios puestos. Las asociaciones se versionan y sirven para revisión o propuestas de concesión. |
| Permiso, concesión y política | El permiso identifica una capacidad. La concesión explícita vincula al actor con un rol vigente y un ámbito verificable. La política establece cómo se evalúan las capacidades y las reglas contextuales soportadas. |

**Dependencia propuesta.** Extender el modelo organizacional antes de incorporar concesiones vinculadas a puestos y validar restricciones por área. Puede hacerse como primer incremento de 2.0.4.1, sin abrir una fase nueva. Mantener la asignación usuario–laboratorio evita repetir pertenencias cuando una persona ocupa varios puestos. Las concesiones solo por laboratorio pueden usar la asignación existente y no necesitan inferir un puesto. La adscripción separada a área y la ocupación son dependencias de las concesiones que las requieran. Las concesiones de sede reutilizan el vínculo actual. La [especificación candidata](PERSISTENCIA_AUTORIZACION.md) documenta el orden y las restricciones para una fase posterior autorizada.

Registrar la vigencia y la procedencia de ocupaciones y asociaciones sin borrar sus referencias históricas. Cambiar la sugerencia de un puesto no crea ni amplía concesiones vigentes. Si se decide que una concesión dependa además de una ocupación vigente, esa condición deberá figurar en la concesión y comprobarse al evaluarla. El cese de una ocupación no modifica concesiones independientes por coincidencia de nombre. La asignación o el laboratorio inactivos inhabilitan las concesiones de ese ámbito.

### Ocho puestos confirmados

- Auxiliar de Dosificación.
- Auxiliar de Bioproceso (cultivo).
- Analista de Bioproceso (aislamiento).
- Personal de Empaque.
- Personal de Administración.
- Personal de Ventas.
- Chofer de entregas.
- Técnico de Laboratorio.

La distribución de Chofer de entregas se limita a Periférico e ITESO. La distribución por sede de los otros siete puestos queda pendiente de confirmación.

### Treinta perfiles adicionales candidatos

La siguiente lista es una propuesta para revisión de la beta. Su inclusión no confirma que estos perfiles existan en CBCELLS ni otorga acceso a la aplicación.

- Director General.
- Director de Laboratorio.
- Responsable Sanitario.
- Coordinador de Laboratorio.
- Supervisor de Dosificación.
- Supervisor de Bioproceso.
- Analista de Control de Calidad.
- Responsable de Aseguramiento de Calidad.
- Analista de Microbiología.
- Auxiliar de Microbiología.
- Analista de Criopreservación.
- Auxiliar de Criopreservación.
- Analista de Exosomas.
- Auxiliar de Producción.
- Responsable de Inventario.
- Auxiliar de Almacén.
- Coordinador de Logística.
- Responsable de Mantenimiento.
- Responsable de Bioseguridad.
- Personal de Limpieza y Sanitización.
- Responsable de Documentación.
- Responsable de Asuntos Regulatorios.
- Investigador de Biotecnología.
- Analista de Validación.
- Auditor Interno.
- Auditor Externo.
- Administrador de Sistemas.
- Practicante o Becario.
- Responsable de Compras.
- Médico Externo.

Médico Externo se reserva para el futuro portal médico, con identidad, alcance y reglas propios por definir. Su inclusión no presupone vínculo laboral ni acceso como usuario interno. La decisión de puestos, áreas y perfiles de los candidatos sigue pendiente.

### Persistencia 2.0.4.1

La extensión añade `organizacion_puestos`, `organizacion_puestos_sedes`, `organizacion_adscripciones` y `organizacion_ocupaciones`. Las adscripciones y ocupaciones reutilizan la asignación existente mediante FK compuestas; un área de otra sede no cumple la referencia. La disponibilidad de un puesto confirmado se verifica al registrar o activar una ocupación. Las pruebas ejercitan el catálogo con puestos ficticios. Esta fase no carga puestos institucionales ni trabajadores reales. La ocupación y las sugerencias de rol siguen sin crear concesiones. [Evidencia de persistencia](../reports/FASE_2_0_4_1.md)

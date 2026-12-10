# Estrategia propuesta de aislamiento multi-sede

La aplicación deberá resolver el laboratorio canónico del recurso y aplicar el mismo límite en el caso de uso y en la operación de repositorio. El UUID identifica el recurso. La existencia, el acceso y los datos devueltos dependen además de política, ámbito y estado.

## Aplicación por tipo de operación

| Operación o escenario | Control de diseño |
| --- | --- |
| Consulta por UUID o sede manipulados | Resolver mediante proyección mínima acotada. Combinar referencia y alcance permitido para la consulta final. Responder de forma equivalente para recurso ausente y fuera de alcance cuando su existencia sea privada. |
| Listado, búsqueda y paginación | Derivar los ámbitos autorizados en servidor. Aplicarlos antes de ordenar, paginar, proyectar, agregar o producir facetas y totales. Un filtro solicitado reduce el alcance. Un alcance vacío produce un resultado vacío o una denegación según el contrato aprobado. |
| Alta | Validar el laboratorio destino, el área y las referencias relacionadas antes de escribir. La escritura fija sede canónica y rechaza relaciones entre laboratorios sin flujo de compartición aprobado. |
| Modificación y transición | Escribir por ID, sede, revisión esperada y estado elegible en la frontera transaccional. Insumos sensibles de revisión y aprobación se resuelven en servidor. El permiso para modificar contenido no permite cambiar sede o estado. |
| Masivas | Verificar cada recurso. Proponer atomicidad inicial para escrituras masivas con resultados opacos ante recursos no visibles. La alternativa de resultados parciales requiere autorización y contrato de confidencialidad. |
| Exportación | Capacidad separada de consulta. Aplicar filtros antes de extraer datos, cubrir archivos y descargas, y volver a comprobar permisos en ejecución y entrega si el trabajo se difiere. El trabajo no hereda permisos indefinidos por haberse solicitado antes de una baja. |
| Compartidos y sin laboratorio | En la primera versión, negar recursos sin ámbito resuelto por diseño. Si se aprueban recursos institucionales o compartidos, modelar un ámbito propio o relaciones explícitas y permisos específicos, con reglas de lectura, modificación y trazabilidad. |
| Múltiples asignaciones | Componer solo sedes y áreas elegibles para la acción. Un mismo actor puede leer en una sede y modificar en otra sin combinar ambas capacidades. |
| Transferencia | Decisión posterior sobre recursos con sede origen y destino. Obtener autorización separada para ambas y ejecutar como caso de uso explícito. Cambiar campos de adscripción en operación genérica queda fuera de esa capacidad. |

## Filtros explícitos y RLS

| Estrategia | Beneficios y límites |
| --- | --- |
| Filtros explícitos en repositorios | Encajan con consultas parametrizadas y casos del monolito. Son portables, permiten explicar límites y construir listados y escrituras transaccionales. Requieren evitar exportaciones e integraciones que omitan el repositorio autorizado. |
| RLS de PostgreSQL como defensa adicional | Puede limitar filas incluso si una consulta omite su filtro. Requiere contexto de actor y sede fijado dentro de la transacción, separación de roles, revisión de propietarios, `BYPASSRLS`, privilegios, vistas y restauración. El pool debe evitar fugas de contexto. Las comprobaciones referenciales pueden provocar señales laterales. RLS no decide por sí sola transiciones ni la respuesta pública. [PostgreSQL 18, Row Security Policies](https://www.postgresql.org/docs/18/ddl-rowsecurity.html) |

Propuesta inicial: contratos de repositorio que exijan un ámbito autorizado tipado y carezcan de ruta alternativa sin ámbito para consumidores de negocio. Concentrar el predicado común, revisar SQL y privilegios, y exigir pruebas reales de aislamiento por método, incluidas agregaciones, hijos y archivos derivados. Índices y FK compuestas por laboratorio ayudan a preservar integridad si el esquema lo admite. Las migraciones y tareas privilegiadas tienen entradas separadas y controles de servicio. Si se evalúa RLS, ensayar roles del runtime, propietario y migrador, restauración, consultas anidadas, rutas que operan con varias sedes y limpieza de contexto en el pool antes de activarla. Las decisiones de política permanecen en el caso de uso.

Para las mutaciones se propone una sola frontera transaccional con política y concesiones vigentes, bloqueo de las dependencias y condición sobre el ámbito y la revisión del recurso. La primera decisión que cruza la frontera determina si la mutación puede confirmar antes de una revocación concurrente. Una decisión nueva iniciada después de confirmar la revocación usa el estado actualizado. Exportaciones y trabajos diferidos requieren revalidación, incluida la entrega del resultado. [Protocolo de concurrencia](PERSISTENCIA_AUTORIZACION.md#concurrencia-y-revocación)

## Ámbitos administrativos y decisiones vigentes

Una concesión por área debe corresponder al mismo laboratorio de la asignación. La participación en un puesto o la disponibilidad del puesto en una sede son atributos organizacionales. Las consultas protegidas se delimitan con concesiones activas y el laboratorio y área reales del recurso. Un cambio de definición de rol puede cambiar varios ámbitos a la vez. La evaluación posterior debe cargar la revisión activa y respetar bajas o cambios de concesión sin depender de los permisos de la sesión. Las transacciones deben cubrir decisiones y efectos en presencia de cambios concurrentes.

La excepción administrativa se acota al dominio de administración de permisos y usuarios. No habilita consultas transversales de negocio, exportaciones operativas ni autoaprobación. Los cambios administrativos requieren auditoría persistente antes de habilitar el flujo operativo. [Administración y auditoría](ADMINISTRACION_DE_PERMISOS.md#condición-de-habilitación-y-evidencia)

## Matriz futura de verificación

| Casos | Unitarias | HTTP | PostgreSQL real | Navegador |
| --- | --- | --- | --- | --- |
| Denegación por defecto, acceso permitido o denegado, roles múltiples y vigencia | Tabla de decisiones y guardas | Respuestas públicas | Concesiones y límites únicos | Mensajes de denegación en flujo real |
| Actor, asignación o sede desactivados, permisos revocados durante sesión | Cambios de estado | 401 en autenticación inválida, 403 o 404 según contrato de recursos | Lectura vigente, reactivación y dos transacciones | Reautenticación y recuperación segura del borrador si se autoriza |
| Distintas sedes y áreas, UUID alterado y concesiones no combinables | Composición y ámbitos | Respuestas equivalentes sin revelar existencia | Referencias cruzadas, filtros y aislamiento con roles técnicos | Cambiar selector sin obtener acceso indebido |
| Listados, búsquedas, exportación y masivas | Proyección y capacidad por acción | Conteos, paginación y respuestas de error | Predicados antes de paginar, trabajos diferidos y atomicidad | Visibilidad y descarga para el ámbito permitido |
| Captura, revisión, aprobación y escalamiento | Guardas de estado y separación de funciones | Intento de transición o delegación sin autoridad | Transición concurrente y cambios de política | Acciones visibles y rechazo efectivo por servidor |
| Fallo de persistencia, revisión obsoleta y concurrencia | Resultado técnico sin concesión | Respuesta genérica y ausencia de efectos | Orden de commit, rollback y revocación | Mensaje de error y ausencia de reintento inseguro |

Para administración, añadir pruebas futuras de: rol ordinario con nombre reservado, mutación directa de la política, rechazo a autoasignación, operaciones sin auditoría, fallo al persistir evidencia y dos bajas concurrentes que podrían dejar a CBC-LAB sin superusuario utilizable.

Estas verificaciones se diseñaron para fases posteriores. Las pruebas actuales de autenticación y organización no demuestran aislamiento efectivo de recursos.

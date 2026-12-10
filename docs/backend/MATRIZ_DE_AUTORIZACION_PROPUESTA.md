# Catálogo y matriz sintética de autorización

Esta matriz usa el catálogo de navegación consolidado en HEAD como inventario de superficies. Los [ocho puestos confirmados](ORGANIZACION.md#ocho-puestos-confirmados) y los [treinta perfiles candidatos](ORGANIZACION.md#treinta-perfiles-adicionales-candidatos) están en el catálogo organizacional de revisión. Las filas siguientes son perfiles abstractos de prueba y no asignan permisos a esos puestos. Una etiqueta o ruta de interfaz carece de efecto sobre permisos. Los recursos, acciones y perfiles de las tablas son hipótesis de diseño. Los datos utilizados en la futura validación deberán ser sintéticos.

## Catálogo técnico inicial

Las operaciones ordinarias de consulta, creación y modificación se evalúan por tipo de recurso. Captura se refiere a edición de contenido dentro de un flujo y puede restringirse a un borrador o un capturista. Envío, revisión, aprobación, rechazo y corrección son capacidades independientes, ligadas a una transición o a una nueva revisión. Exportación y administración tienen controles propios. Borrar no se propone como permiso genérico mientras los ciclos de conservación estén pendientes.

| Módulo consolidado | Recursos candidatos | Familias de acción candidatas y límites |
| --- | --- | --- |
| Formatos CBC-LAB | Plantilla, versión de plantilla, registro, revisión | Consultar plantillas o versiones, crear y capturar registros, modificar borradores, enviar, revisar, aprobar, rechazar, corregir, exportar y administrar plantillas según aprobación. |
| Cultivo celular | Cultivo, registro de cultivo | Consultar, crear, capturar y modificar dentro de sede. Cualquier transición de liberación requiere aprobación del dominio. |
| Exosomas | Registro de proceso | Consultar y capturar según adscripción; etapas y facultades pendientes. |
| Aislamiento de cordón | Registro de aislamiento | Consultar y capturar en el ámbito confirmado; reglas operativas pendientes. |
| Aislamiento placentario | Registro de aislamiento | Mismas familias candidatas sin asumir que comparte catálogo efectivo o políticas con otros procesos. |
| Criopreservación | Registro de criopreservación | Consultar y capturar por sede; trazabilidad y referencias a entidades quedan para su dominio. |
| Inventario | Artículo, existencia, movimiento | Consultar, registrar y corregir. Separar la corrección de un movimiento de la edición del catálogo. |
| Equipos | Equipo, registro de equipo | Consultar y mantener catálogo o capturar historial como capacidades distintas. |
| Monitoreo ambiental | Registro de observación | Consultar, capturar y revisar. Vincular a sede y área si el dominio lo confirma. |
| Calidad | Revisión, resolución | Consultar, revisar y, si se valida, aprobar, rechazar o reabrir con separación de funciones. |
| Incidencias | Incidencia, seguimiento | Crear, consultar, modificar, revisar y cerrar si el flujo se aprueba. |
| Capacitación | Material, registro de capacitación | Consultar y administrar material, separado de consultar información individual. |
| Órdenes | Orden o pedido y su seguimiento | Consultar y crear o modificar; transiciones y alcance de información comercial por confirmar. |
| Administración | Usuario, puesto, rol, política, asignación, configuración, concesión | El `SUPERUSUARIO` es la única autoridad que administra usuarios, puestos y accesos. Su superficie operativa queda pendiente de auditoría persistente. |
| Ventas | Registro comercial | Consultar, modificar y exportar únicamente con política aprobada y proyección propia. |
| Empaque | Registro de empaque | Consultar y capturar asociado a un recurso de sede válida. |
| Traslados | Solicitud de traslado | Consultar y tramitar. Una transferencia requiere autorización explícita en origen y destino. |
| Distribución | Despacho y seguimiento | Consultar y capturar, sujeto a la adscripción canónica de recursos relacionados. |
| Documentación | Documento, versión documental | Consulta y administración de versiones como permisos distintos. Descarga o exportación requieren su propio alcance. |

Dashboard usa solo agregados autorizados de los recursos subyacentes. No es un vigésimo módulo ni un permiso de consulta global. El motor de formatos distingue ID de plantilla, versión de especificación, revisión de registro y estado de borrador. El futuro backend comprobará autorización sobre ese contexto. Las condiciones de visibilidad, validación en captura y nombres de campos del renderer no equivalen a reglas de acceso. La versión de una plantilla usada por un registro histórico debe conservarse y la publicación de una versión debe tener autoridad separada. Nomenclatura, plantillas y documentos oficiales quedan fuera de este diseño.

## Perfiles hipotéticos para discusión

**C** significa candidato condicionado a sede y guardas. **—** deja la acción fuera de la capacidad propuesta. Ninguna casilla otorga acceso actual o aprueba una función institucional. Las capacidades de supervisión y calidad dependen del recurso y de que quien decide sea distinto del capturista cuando se defina esa obligación.

| Perfil sintético | Consultar datos permitidos | Crear y capturar borrador | Modificar borrador propio | Enviar a revisión | Revisar | Aprobar o rechazar | Corregir con nueva revisión | Exportar | Administrar |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Operación | C | C | C | C | — | — | — | — | — |
| Supervisión | C | — | — | — | C | — | C | — | — |
| Calidad | C | — | — | — | C | C | — | — | — |
| Administración técnica | — | — | — | — | — | — | — | — | C, solo operación de infraestructura si se aprueba, fuera de la autoridad de aplicación |
| Auditoría | C, proyección específica | — | — | — | — | — | — | C, solo extractos aprobados | — |
| Consulta | C, proyección restringida | — | — | — | — | — | — | — | — |

La administración de permisos se reserva al `SUPERUSUARIO`. Los roles ordinarios quedan fuera de esa autoridad. Las capacidades técnicas de Administración técnica se refieren a operación de sistemas y no incluyen gestión de usuarios internos, permisos, políticas o ámbitos. La autoridad reservada no implica acceso a datos ni aprobación de negocio. [Administración conceptual](ADMINISTRACION_DE_PERMISOS.md) Un actor con varios perfiles puede adquirir capacidades distintas por laboratorio o área. Un permiso temporal vence por reloj de servidor y debe poder revocarse antes de la fecha. Un capturista con perfil de calidad sigue sujeto a la restricción sobre su propio registro. Una asignación organizacional desactivada invalida sus concesiones.

## Decisiones organizacionales pendientes

| Decisión | Confirmación necesaria |
| --- | --- |
| Responsabilidades por recurso y transición | Quién puede capturar, supervisar, revisar, aprobar, rechazar o corregir. Alcance de la separación de funciones y tratamiento de delegaciones. |
| Alcance por sede y área | Interpretación de pertenencia, usuarios de varias sedes, áreas permitidas, recursos compartidos y autoridad de traslados entre sedes. |
| Administración y conflictos | Está confirmada la autoridad exclusiva del superusuario. Quedan por aprobar sus designaciones, el proceso de recuperación, la vigencia de accesos temporales y la resolución de conflictos operativos. |
| Información visible | Datos expuestos a consulta y auditoría, exportaciones autorizadas, protección de existencia y retención. |
| Ciclo de baja | Superusuario revoca concesiones. Queda por aprobar qué ocurre tras reactivar asignaciones y cómo se tratan operaciones ya iniciadas. |

[Arquitectura](AUTORIZACION.md) · [Modelo de permisos](MODELO_DE_PERMISOS.md) · [Aislamiento](AISLAMIENTO_MULTI_SEDE.md)

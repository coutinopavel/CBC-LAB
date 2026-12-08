# Fase 1.3.0 · Dictamen de compatibilidad documental

**Estado** Análisis completado y listo para revisión arquitectónica.

**Referencia sintética** `DEMO-TRAZABILIDAD-001`.

**Base técnica** Fase 1.2, commit local `431dd64`.

La descripción estructural anonimizada aportada por el usuario fue la única fuente documental del piloto. La evaluación se contrastó con el código existente. Se mantiene pendiente la discrepancia `CBC-FOR-LAB-005-02` / `CBC-FOR-LAB-003-02`, junto con la revisión oficial. En este informe, «confirmado» significa confirmado por la descripción anonimizada.

## Dictamen

La **captura estructural** cabe en el motor actual mediante una especificación declarativa, con una tabla plana de cinco columnas de negocio y observaciones del registro. El renderer añade sus columnas de numeración y acciones. La presentación del nombre, código y versión documental ya tiene soporte. Un encabezado completo alimentado por metadatos confiables requeriría resolver la titularidad de cada valor y, si se necesita una vista unificada, ampliar la composición de manera reutilizable.

El diseño puede conservar el renderer común. Las relaciones entre entidades, la incorporación de eventos al historial y la autorización por sede pertenecen a otros límites del sistema. El motor actual permite agregar filas en un borrador y guardar una copia temporal del conjunto. Una fila con ID estable no equivale a un evento operativo persistido.

## Qué confirma el insumo

- El formato tiene encabezado de control documental, tabla acumulativa y observaciones generales.
- La tabla tiene cinco columnas conceptuales. Cada fila representa un evento asociado a una unidad individual e incluye contenedor, responsable, fecha y destino.
- Las observaciones son del registro completo. El insumo no fija límites de filas ni confirma la obligatoriedad de campos.
- Los tipos de control propuestos y la asociación digital a sede o lote son elementos de diseño. Sede y lote no figuran como columnas de la tabla descrita.

## Matriz por elemento de captura

| Elemento | Representación en el motor actual | Brecha o dependencia |
| --- | --- | --- |
| Nombre, código y revisión | `plantilla.nombre`, `codigoDocumental` y `versionDocumental` aparecen en el encabezado de `FormRenderer`; los dos últimos son opcionales. | Confirmar código y revisión aprobados. `versionDocumental` puede mostrar una revisión textual. Un historial o metadato estructurado requiere un contrato documental. |
| Fecha de aprobación documental | Un bloque genérico puede mostrar un escalar de solo lectura o una fecha deshabilitada con valor inicial. | El contrato de plantilla carece de un atributo de aprobación. Si debe mostrarse como metadato confiable, su origen corresponde a la versión documental, por confirmar, y su presentación a un componente reutilizable. Mantenerla separada de la fecha del evento. |
| Folio | Puede mostrarse como texto si la aplicación entrega un valor. El repositorio ya asigna un ID técnico al borrador. | El folio pertenece potencialmente a la instancia. El ID interno y la numeración de filas tienen otros propósitos. Generación y unicidad dependen de reglas confirmadas y de un servicio si se requiere asignación operativa. |
| Identificador de unidad | `texto` puede preservar la cadena para un prototipo. Un selector puede transportar un ID como valor escalar. | La entidad de unidad y la validez de la referencia corresponden al dominio. Confirmar cuándo una unidad admite más de un evento y si se vincula a lote. |
| Identificador de contenedor | Texto o selector mediante opciones entregadas al motor. | Crear o consultar una identidad de contenedor y verificar su correspondencia con la unidad requeriría entidades y una fuente de datos si se confirma esa regla. |
| Operador responsable | Un selector de demostración puede capturar una referencia declarada. | La identidad y elegibilidad del usuario requieren servicios futuros. Confirmar si el operador declarado y el actor autenticado pueden ser distintos. |
| Fecha del evento | `fecha` valida una fecha de calendario y la conserva como `YYYY-MM-DD`. | La cronología entre eventos requiere conocer su orden, alcance y excepciones. El control de calendario cubre el dato aislado. |
| Destino | Texto para valores libres o selector para opciones declaradas. | El catálogo y los destinos permitidos están pendientes. Si el destino tiene identidad y ciclo de vida propios, su referencia corresponde al dominio. |
| Filas acumulativas | Un bloque `tabla` agrupa los cinco campos, con `idFila` estable para cada fila y errores localizados por bloque, fila y campo. | El borrador actual admite edición y eliminación de filas. Confirmar correcciones, cierre, numeración, límites y conservación del historial. |
| Observaciones generales | `texto_largo` en una `seccion` independiente, almacenado en `Valores.campos` en el nivel del registro. | Confirmar obligatoriedad y longitud. Mantener las observaciones generales fuera de los valores de cada fila. |

La visualización de metadatos y controles se contrastó con [FormRenderer](../../src/modules/formatos/ui/FormRenderer.tsx), [FieldRegistry](../../src/modules/formatos/ui/FieldRegistry.tsx) y el [modelo de Formatos](../../src/modules/formatos/dominio/modelo.ts). En el código actual, «solo lectura» es una característica de pantalla. Un campo visible de ese tipo puede formar parte del contenido guardado, por lo que los valores oficiales deben provenir de su fuente autorizada.

## Clasificación de brechas y reglas propuestas

| Clasificación | Decisión técnica para revisión |
| --- | --- |
| Compatible con el motor existente | Tabla plana con cinco campos de negocio, observaciones multilínea, fecha por fila, texto y selectores, visibilidad simple y validación de tipos. El nombre y los identificadores documentales opcionales se pueden presentar desde los metadatos ya soportados. |
| Requiere extensión del motor | Ninguna extensión resulta imprescindible para la captura estructural descrita. Si se confirma un encabezado documental estructurado, evaluar primero un componente común de presentación. Si se necesitan búsqueda reutilizable, reglas entre filas, agregaciones o comparación local de fechas, evaluar extensiones declarativas o del control común con un caso confirmado. |
| Requiere entidades del dominio | Unidad, contenedor, usuario y evento, más laboratorio, plantilla, versión y registro como conceptos del sistema. Lote y destino se modelarán como entidades solo si su identidad y relaciones se confirman. Correspondencia unidad–contenedor, disponibilidad y reglas de transición pertenecen al dominio. |
| Requiere catálogos | Destinos controlados, si el responsable los confirma. Las referencias a unidades, contenedores y responsables pueden presentarse como opciones de catálogo, pero su validez depende de su fuente autorizada. Definir vigencia, alcance por sede y cómo mostrar valores históricos. |
| Requiere backend | Validar existencias y correspondencias reales. Si se aprueban, aplicar prevención de duplicados, cronología entre eventos, reservas o disponibilidad, cambios de estado, historial, generación de folio y concurrencia efectiva en el servicio de aplicación y la persistencia. |
| Requiere autorización o auditoría | Determinar permisos de captura, modificación, revisión, aprobación y cierre por laboratorio. Si se exige, tomar la identidad del actor de la sesión autenticada y registrar cambios de manera verificable. El responsable declarado en una fila y el actor autenticado tienen identidad y funciones por confirmar. |
| Requiere confirmación documental | Código y versión, obligatoriedad, destinos, unicidad, cardinalidad unidad–contenedor, eventos múltiples por unidad, reglas de corrección, aprobación y cierre, permisos, momento de generación del folio y gestión de errores. El insumo clasifica estas reglas como pendientes o propuestas. |

## Relaciones y límites de arquitectura

Un registro documental agrupa varias filas. Cada fila describe una unidad, un contenedor, un responsable, una fecha y un destino según el insumo. Se propone que el evento operativo y el registro documental tengan identidades distintas si el dominio requiere conservar el historial de la unidad. La posible relación unidad–lote y la sede del registro son integraciones del sistema. Quedan abiertos el alcance del lote y la sede, la vigencia de la relación unidad–contenedor, la cardinalidad de eventos por unidad y el tipo de destino.

`FormatosPage` compone catálogos y repositorio. `FormRenderer` recibe especificación, estado y callbacks genéricos. Los casos de uso y adaptadores futuros deben resolver las referencias y la autoridad de los datos antes del guardado. La Fase 1.3.1 puede evaluar un encabezado reutilizable que tome el nombre y el control documental de la versión exacta, y tome el folio confirmado de la instancia. El cuerpo conserva el renderer común. [Composición de Formatos](../../src/modules/formatos/ui/FormatosPage.tsx) · [Contrato de registros](../../src/modules/formatos/aplicacion/registros.ts)

| Aspecto | Límite comprobado |
| --- | --- |
| Validación | Tipos, obligatoriedad, longitud, rangos y pertenencia a opciones. Las reglas dependientes comparan una referencia con un literal y las condiciones de orden son numéricas. Por diseño actual, las reglas dependientes de un campo se evalúan después de validar un valor informado. La unicidad de `idFila` no implica unicidad del identificador de unidad o del evento. |
| Condiciones | Las referencias se limitan al registro simple o a la misma fila. Los valores ocultos se excluyen de condiciones, errores y carga guardada mientras estén ocultos. Si posteriormente se exige conservarlos, decidirlo antes de reutilizar esa semántica para datos auditables. |
| Tablas repetibles | Con mínimos omitidos, la tabla inicia vacía. Los límites declarados son opcionales y el esquema los admite hasta 1000. Esa capacidad técnica no fija un mínimo, un máximo operativo ni una garantía de rendimiento. El repositorio guarda el conjunto de valores del borrador y la UI permite quitar filas. |
| Versionado | El esquema admite `versionEsquema: 1`. La plantilla se registra por ID interno y versión de especificación, y la instancia guarda la pareja exacta. La revisión de la instancia, la versión de especificación y la versión documental son conceptos distintos. La conservación duradera de versiones, metadatos y catálogos históricos está pendiente. |
| Repositorio y sede | El repositorio en memoria comprueba la revisión esperada al actualizar el borrador. El filtro de sede en la interfaz y el parámetro de listado carecen de garantías de aislamiento o autorización real. |

Véanse [validador de esquema](../../src/modules/formatos/dominio/esquema.ts), [validación de captura](../../src/modules/formatos/dominio/captura.ts), [registro de plantillas](../../src/modules/formatos/dominio/RegistroPlantillas.ts) y [repositorio temporal](../../src/modules/formatos/adaptadores/RepositorioEnMemoria.ts).

## Propuesta técnica de Fase 1.3.1

**Objetivo propuesto** Diseñar los contratos del piloto y su plan de pruebas sintéticas. La revisión arquitectónica de este informe y una autorización independiente son condiciones de entrada. Cualquier prototipo o cambio funcional requiere que esa autorización lo incluya.

| Trabajo propuesto | Entregable y criterio de aceptación |
| --- | --- |
| Trazabilidad de requisitos | Correspondencia entre cada elemento confirmado, su representación y su capa responsable. Las reglas propuestas tienen estado, responsable de decisión y evidencia esperada. |
| Metadatos y versionado | Contrato que distinga plantilla, versión documental, versión de especificación, revisión de instancia, fecha de aprobación y folio. Un caso sintético comprueba que una revisión nueva se puede mostrar sin reinterpretar un registro ligado a la anterior. |
| Relaciones y fuentes de consulta | Modelo conceptual con identidad, cardinalidad confirmada o abierta, origen autorizado, política de vigencia y manejo de referencias faltantes. Los datos de lote y sede conservan su condición de integración y no se vuelven columnas oficiales por defecto. |
| Captura y validación | Diseño de una tabla genérica de cinco campos más observaciones del registro. Plan de pruebas para agregado, edición y retiro de filas, IDs estables, fecha inválida, destino desconocido, campos visibles u ocultos y casos por confirmar de obligatoriedad y duplicados. |
| Operación y control futuro | Contratos propuestos para corrección, cierre, revisión, autenticación, concurrencia y auditoría. Cada garantía se atribuye a su capa y se documenta un caso de rechazo sintético. Su implementación requiere autorización posterior. |
| Revisión arquitectónica | Dictamen sobre reutilización del renderer común y justificación de cualquier extensión. Los criterios verifican el flujo con datos sintéticos y separan la viabilidad de prototipo de las garantías necesarias para producción. |

**Riesgos y mitigaciones.** Duplicidad o pérdida de eventos al guardar acumulaciones, confusión entre folio e ID técnico, cambios de significado al actualizar catálogos y atribución del evento a la identidad equivocada. Acordar política de correcciones y claves con el responsable, versionar las referencias de manera trazable y evaluar en pruebas separadas la captura declarada y la identidad del actor.

**Decisiones pendientes.** Resolver código y versión oficiales, obligatoriedad, origen de valores del encabezado, catálogos permitidos, cardinalidades, reglas de modificación y cierre, folio, permisos y auditoría. Ninguna de estas decisiones se toma en esta fase.

## Cierre y evidencias de la Fase 1.3.0

- **Cumplido.** Cotejo de encabezado, las cinco columnas y observaciones con el código existente. Matriz en las siete categorías y separación entre estructura confirmada y reglas propuestas.
- **Cumplido.** Dictamen de reutilización del renderer, límites y relaciones, y propuesta de la siguiente fase con criterios verificables. Los requisitos institucionales sin confirmar permanecen abiertos.
- **Cumplido.** Revisión exclusiva del insumo anonimizado. Los cambios son documentales y quedan en el árbol de trabajo con el índice vacío. La Fase 1.3.1 queda pendiente de autorización.
- **Evidencia técnica.** Un sondeo genérico en memoria comprobó tabla sin mínimo, dos IDs de fila distintos, errores localizados de fecha y catálogo, preservación de texto multilínea y recuperación de la plantilla por versión exacta. El mismo valor de texto se aceptó en dos filas con IDs técnicos distintos, lo que confirma el límite de unicidad. El sondeo no produjo una plantilla del piloto.
- **Regresión.** Pasaron lint, TypeScript, las 34 pruebas existentes y el build. La base local sigue en `431dd64`. La rama `main` conserva la diferencia previa de dos commits respecto de `origin/main`.

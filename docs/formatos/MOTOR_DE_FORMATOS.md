# Motor de formatos de CBC-LAB

La Fase 1.2 conecta la ruta `/modulos/formatos` a un renderer común, un catálogo de plantillas sintéticas y un repositorio temporal. El motor ejecuta en TypeScript puro la lectura del esquema, la gestión de valores, las reglas de visibilidad y la validación de la captura.

## Responsabilidades

```mermaid
flowchart TD
    JSON["Especificaciones JSON sintéticas"] --> Registro["Registro de plantillas y validación del esquema"]
    Catalogos["Adaptador de catálogos sintéticos"] --> Registro
    Registro --> Pagina["FormatosPage y contexto de sede"]
    Pagina --> Renderer["FormRenderer y registro de controles"]
    Catalogos --> Renderer
    Renderer --> Captura["Estado, condiciones y validación TypeScript"]
    Captura -->|Valores válidos y depurados| Pagina
    Pagina --> Contrato["RepositorioRegistros"]
    Contrato --> Memoria["Adaptador en memoria"]
```

| Ubicación | Contrato y responsabilidad |
| --- | --- |
| `dominio/modelo.ts` | `Especificacion`, `Bloque`, `Campo`, `Condicion`, `Valores`, `Fila`, `RutaCampo`, `ProblemaCaptura` y `Catalogos`. |
| `dominio/esquema.ts` | `validarEspecificacion(entrada, catalogos)` recibe JSON o datos desconocidos y devuelve una especificación o diagnósticos por ruta. |
| `dominio/RegistroPlantillas.ts` | Registra, enumera y consulta por ID interno y versión. Rechaza pares duplicados y guarda una copia inmutable de cada versión. |
| `dominio/condiciones.ts`, `captura.ts`, `valores.ts` | Evalúan visibilidad, inicializan y editan el estado, y validan los datos. Producen valores depurados y problemas asociados a bloque, campo e ID de fila. |
| `aplicacion/registros.ts` | `Borrador`, `Registro` y `RepositorioRegistros`. El contrato asíncrono permite reemplazar el adaptador por un cliente REST. |
| `adaptadores/` | Carga los JSON desde `especificaciones/`, proporciona catálogos sintéticos y guarda los registros en memoria. Un JSON rechazado se presenta como diagnóstico en el catálogo y las demás plantillas siguen disponibles. |
| `ui/` | El renderer recibe la plantilla, el estado y las opciones. `FieldRegistry` asocia tipos con controles. `FormatosPage` coordina la captura y el repositorio. |

Todas las rutas de la tabla se refieren a `src/modules/formatos/`. Los borradores vacíos previos permanecen fuera del módulo. La carga incluye únicamente JSON con sufijo `.demo.json` del directorio del adaptador.

## Especificación y versionado

Cada documento JSON tiene `versionEsquema`, `plantilla` y `bloques`. La versión de esquema soportada es **1**. Cada plantilla tiene ID interno, nombre, descripción, categoría, estado y una versión positiva de especificación. El código y la versión documentales son opcionales e independientes. La consulta de registros usa el par exacto de ID y versión de especificación. Si una versión falta, la edición informa el problema.

La validación comprueba la estructura, los valores predeterminados, los tipos, los límites, el ámbito de las referencias, las opciones, los catálogos y los ciclos de visibilidad. Los campos tienen IDs únicos por plantilla, y cada tabla o sección repetible aplica esos mismos campos a instancias de fila independientes. Los errores de esquema señalan la ruta afectada. El catálogo conserva plantillas válidas aunque otra falle.

La validación es propia y acotada a los tipos y operadores de esta fase. No añadió dependencias de ejecución. Las condiciones son datos interpretados mediante operadores conocidos.

## Controles, reglas y valores

| Tipos | Validación |
| --- | --- |
| Texto corto y largo | Obligatoriedad y longitud mínima o máxima en caracteres. |
| Entero y decimal | Números finitos, entero seguro si corresponde, unidad opcional y límites. Se admite punto o coma decimal en la captura. |
| Fecha y hora | Calendario válido con año, mes y día, y hora de 24 horas en minutos. |
| Selector simple y múltiple | IDs presentes en las opciones declaradas o en el catálogo. Un selector múltiple rechaza IDs duplicados. |
| Casilla | Booleano. `false` es un valor informado. |
| Solo lectura | Valor escalar de presentación derivado de la especificación. |

Un campo admite etiqueta, descripción, valor predeterminado, obligatoriedad, deshabilitación, visibilidad y mensajes de validación cuando corresponda. `0` y `false` son valores informados. Una cadena en blanco, un valor nulo o ausente y una selección múltiple vacía se consideran sin captura, conservando su representación hasta que se genere la carga válida.

Las condiciones se aplican a campos, secciones y reglas dependientes. Admiten `igual`, `diferente`, `mayor`, `menor`, `contiene`, `existe`, `y` y `o`. Las comparaciones de orden son numéricas. Una referencia de registro apunta a un campo de sección simple. Una referencia de fila apunta a un campo de la misma fila. La visibilidad de una sección se determina mediante campos de registro.

Al ocultar un campo, se conserva su valor en el estado de edición para que reaparezca si se cumple de nuevo la condición. Mientras está oculto se trata como ausente en las condiciones y se excluye de la validación y del guardado. Las secciones ocultas se excluyen completas. Se valida la captura antes de guardar el borrador.

## Metadatos del piloto

La plantilla sintética de trazabilidad utiliza el bloque opcional `plantilla.metadatosDocumentales` del esquema v1. El bloque contiene una referencia provisional y una fecha de aprobación con formato `YYYY-MM-DD` o `null` para indicar que sigue pendiente. El encabezado común muestra estos valores cuando están declarados. El folio sintético se deriva del ID del borrador tras el primer guardado en memoria y permanece estable al editarlo. El folio documental oficial y las validaciones operativas pertenecen a futuras decisiones. [Informe del piloto](../reports/FASE_1_3_1.md)

## Filas y borradores

Las secciones repetibles y las tablas agregan y eliminan filas con UUID estable. Cada grupo admite mínimo y máximo de filas. La especificación admite límites explícitos de hasta 1000 filas y las plantillas sintéticas usan máximos de tres y cinco. Comprobar el mínimo y el máximo forma parte de la validación de dominio. Los errores de captura se asocian al UUID, aunque el índice visible de la fila cambie. En pantallas angostas, el desplazamiento horizontal se limita a la tabla, que se puede enfocar con teclado.

Cada registro asocia un ID interno, el laboratorio, el par de plantilla y versión, los valores, la revisión, el estado y fechas locales de creación y modificación. Las referencias opcionales a usuario quedan reservadas. `RepositorioRegistros` ofrece `crear`, `consultar`, `listar` por sede y `actualizar` por ID y revisión esperada. El adaptador en memoria opera únicamente con borradores, conserva la sede y la versión al editar y detecta revisiones desactualizadas. El reloj y los IDs se pueden inyectar en pruebas.

Cuando hay cambios pendientes, el selector pide confirmación. Cancelar conserva la edición en la sede actual. Aceptar descarta los cambios desde el último guardado y abre el catálogo de la sede nueva. Volver al catálogo también pide confirmación si hay cambios pendientes. Al navegar a otro módulo, la edición que aún no se guardó se descarta. Al recargar, desaparecen todos los borradores guardados en memoria. El filtrado por sede es visual y los datos de la demostración son sintéticos. Autorización, aislamiento, cambios oficiales de estado, firmas y auditoría corresponden a una integración futura validada en el backend.

## Plantillas y cobertura

| Especificación | Demuestra |
| --- | --- |
| [Temperatura](../../src/modules/formatos/adaptadores/especificaciones/temperatura.demo.json) | Fecha, hora, catálogo sintético, decimal, unidad y observación condicional. |
| [Inventario](../../src/modules/formatos/adaptadores/especificaciones/inventario.demo.json) | Identificación, solo lectura, selectores, cantidades enteras, tabla, grupo repetible y validación dependiente por fila. |

Las pruebas de dominio se ejecutan en Node sin montar React. Las pruebas de integración recorren captura, validación, guardado, edición, cambio de sede, fallos y teclado. El workflow de la Fase 1.1 conserva los mismos pasos y ejecuta ambas suites mediante `npm run test`.

## Análisis documental e integración futura

La Fase 1.3.0 autoriza el análisis de compatibilidad entre el motor y el primer formato oficial. El cotejo de la descripción anonimizada está listo para revisión arquitectónica. Consulta el [dictamen de compatibilidad](../reports/FASE_1_3_0.md). Los temas siguientes corresponden a etapas de integración posteriores y requieren decisiones propias.

1. Confirmar el alcance de integración y qué artefactos sintéticos se usarán para validar el contrato REST. Resolver por separado la decisión documental del primer formato oficial.
2. Definir identidad de sede y usuario, autorización en servidor y contrato de revisión optimista. Acordar errores de conflicto, versiones ausentes y acceso a catálogos.
3. Diseñar persistencia de versiones de plantilla y borradores con pruebas de aislamiento por sede, recuperación y concurrencia. Conservar la referencia exacta de versión en todos los registros.
4. Acordar cuándo se habilitarán estados oficiales, firma y auditoría. Aceptar el incremento cuando el backend valide valores, sede y permisos, y las pruebas cubran los rechazos correspondientes.

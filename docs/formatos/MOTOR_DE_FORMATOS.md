# Propuesta técnica del motor de formatos

Diseño para revisión en Fase 1.1. La implementación se reserva para la Fase 1.2, previa autorización. La primera prueba usará una plantilla sintética con nombres ajenos a los formatos oficiales.

## Responsabilidades y ubicación propuesta

| Ubicación futura | Responsabilidad |
| --- | --- |
| `src/modules/formatos/dominio/` | Tipos de especificación y valores. Lectura desde JSON, validación de estructura, evaluación de condiciones y validación de registros. TypeScript puro. |
| `src/modules/formatos/aplicacion/` | Contratos para consultar plantillas y catálogos, preparar borradores y solicitar el guardado o una transición de estado. |
| `src/modules/formatos/ui/` | Renderer React, mapa de controles por tipo y presentación accesible de secciones, filas y errores. |
| `src/modules/formatos/adaptadores/` | Especificaciones declarativas y catálogos sintéticos durante la prueba. En una fase posterior, cliente del API REST. |

La aplicación entrega al renderer una especificación previamente validada, los valores, los errores por campo y los catálogos permitidos. El renderer emite cambios por ruta de campo o fila. El núcleo evalúa visibilidad y devuelve problemas sin importar React ni acceder a red, navegador o almacenamiento. Agregar una plantilla consiste en proporcionar otro JSON compatible. Un control React nuevo se reserva para ampliar los tipos disponibles en el motor.

## Contratos TypeScript propuestos

```ts
type EstadoPlantilla = 'borrador' | 'en_revision' | 'aprobada' | 'retirada'
type EstadoRegistro = 'borrador' | 'en_revision' | 'aprobado' | 'devuelto'

interface IdentidadPlantilla {
  idInterno: string
  codigoDocumental: string | null
  nombre: string
  versionDocumental: string | null
  versionEspecificacion: number
  estado: EstadoPlantilla
}

type Escalar = string | number | boolean | null
type Comparacion =
  | { operador: 'igual' | 'distinto'; campo: string; valor: Escalar }
  | { operador: 'informado'; campo: string }

type Condicion = Comparacion & { ambito: 'registro' | 'fila' }

interface BaseCampo {
  id: string
  etiqueta: string
  obligatorio?: boolean
  visibleSi?: Condicion
}

interface Opcion {
  id: string
  etiqueta: string
}

type Campo = BaseCampo & (
  | { tipo: 'texto'; longitudMinima?: number; longitudMaxima?: number }
  | { tipo: 'numero'; minimo?: number; maximo?: number; entero?: boolean }
  | { tipo: 'fecha' | 'hora' | 'fecha_hora'; desde?: string; hasta?: string }
  | { tipo: 'selector'; opciones: readonly Opcion[] }
  | { tipo: 'casilla'; requiereConfirmacion?: boolean }
  | { tipo: 'referencia'; catalogo: string }
)

interface BloqueBase {
  id: string
  titulo: string
  visibleSi?: Condicion
  campos: readonly Campo[]
}

type Bloque = BloqueBase & (
  | { tipo: 'seccion' }
  | { tipo: 'seccion_repetible' | 'tabla'; minimoFilas?: number; maximoFilas?: number }
)

interface Especificacion {
  versionEsquema: 1
  plantilla: IdentidadPlantilla
  bloques: readonly Bloque[]
}

interface Fila {
  idFila: string
  valores: Readonly<Record<string, Escalar>>
}

interface Valores {
  campos: Readonly<Record<string, Escalar>>
  filasPorBloque: Readonly<Record<string, readonly Fila[]>>
}

interface ProblemaValidacion {
  bloque: string
  idFila?: string
  campo?: string
  codigo: string
  mensaje: string
}

interface ContextoCaptura {
  idLaboratorio: string
}

interface Borrador {
  contexto: ContextoCaptura
  plantilla: Pick<IdentidadPlantilla, 'idInterno' | 'versionEspecificacion'>
  valores: Valores
}

interface Registro extends Borrador {
  idRegistro: string
  revision: number
  estado: EstadoRegistro
  creadoPor: string
  creadoEn: string
  actualizadoPor: string
  actualizadoEn: string
}

interface EventoAuditoria {
  idRegistro: string
  idLaboratorio: string
  revision: number
  actorId: string
  ocurridoEn: string
  accion: 'creacion' | 'edicion' | 'envio_revision' | 'aprobacion' | 'devolucion'
}

interface Catalogos {
  listar(clave: string, contexto: ContextoCaptura): Promise<readonly Opcion[]>
}

interface Registros {
  crear(borrador: Borrador): Promise<Registro>
  actualizar(idRegistro: string, revisionEsperada: number, valores: Valores): Promise<Registro>
  transicionar(
    idRegistro: string,
    revisionEsperada: number,
    destino: EstadoRegistro,
  ): Promise<Registro>
}
```

## Reglas propuestas

- **Carga.** Validar el JSON como dato desconocido. Rechazar versiones de esquema desconocidas, claves de bloque o campo duplicadas, referencias a campos inexistentes, comparaciones incompatibles, límites invertidos y ciclos de dependencias. El ámbito de fila solo es válido dentro del bloque repetible correspondiente. La especificación contiene reglas declarativas y mensajes en español.
- **Valores.** Guardar IDs de opción o entidad. Distinguir ausencia de valor, cero y falso. Usar fechas de calendario `YYYY-MM-DD`, horas `HH:mm` y fecha-hora con zona explícita. Usar IDs de fila estables para que altas, bajas y reordenamientos mantengan los errores asociados a su fila.
- **Validación.** Evaluar condiciones con un conjunto cerrado de operadores. Validar obligatoriedad y límites de los campos visibles. Los valores que pierdan visibilidad pueden mantenerse durante la edición, pero se excluyen de la carga enviada. Distinguir los errores de definición de los errores de captura.
- **Versiones.** Distinguir la versión del documento oficial, la versión de la especificación de cada plantilla y la versión del esquema que interpreta el motor. Un registro referencia la versión exacta con la que se creó. Una especificación aprobada queda inmutable y cualquier cambio crea otra versión. El código documental queda vacío hasta su confirmación.
- **Revisión y auditoría.** El backend futuro define las transiciones permitidas, asigna el actor y la fecha, valida de nuevo la plantilla y los datos, verifica la sede y controla concurrencia mediante la revisión esperada. El acceso a los catálogos de referencia también se valida por sede. El frontend prototipo trabaja con catálogos sintéticos explícitos.

## Plan de Fase 1.2

| Paso | Trabajo y criterio de aceptación |
| --- | --- |
| 1. Delimitar | Aprobar el alcance y elegir una plantilla sintética. Confirmar semántica de fechas, obligatoriedad, valores ocultos y estados de la prueba. El formato institucional sigue pendiente de la decisión documental. |
| 2. Construir el núcleo | Implementar la carga desde JSON, diagnóstico por ruta, modelo de valores y validaciones del primer conjunto de campos. Las pruebas unitarias cubren casos válidos, incompatibilidades, IDs duplicados, límites y condiciones. |
| 3. Construir el renderer | Mapear tipos a controles accesibles con etiquetas y errores. Añadir secciones, repetición y tabla. Probar altas y bajas de filas, actualización de campos condicionales y recorrido por teclado. |
| 4. Integrar el prototipo | Conectar la plantilla sintética al módulo de Formatos mediante un adaptador local en memoria. Verificar dos especificaciones sintéticas usando el mismo renderer y el mismo núcleo, con catálogos simulados. |
| 5. Verificar y documentar | Ejecutar lint, tipos, pruebas y build. Revisar en escritorio y móvil. Documentar un ejemplo declarativo, casos de error y las decisiones todavía pendientes para backend, permisos, versiones oficiales y auditoría. |

El criterio de salida propuesto es un único renderer capaz de cargar dos especificaciones sintéticas por el mismo contrato, validar la captura y mostrar los errores por campo y por fila. La digitalización de un formato oficial requiere la aprobación de su identidad, su versión y su flujo documental.

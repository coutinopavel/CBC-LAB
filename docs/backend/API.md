# Contrato REST preliminar de CBC-LAB

**Estado** Dirección REST aprobada bajo `/api/v1`. La Fase 2.0.0 implementa únicamente la [ruta de salud](FUNDACION.md#contrato-vigente). Los recursos operativos y los ejemplos sintéticos de este documento siguen como contratos preliminares.

## Convenciones

JSON en UTF-8, IDs opacos, tiempos de servidor en UTC y fechas de formulario en `YYYY-MM-DD`. El laboratorio forma parte de la ruta. La identidad procede de una sesión verificada en el servidor. Los DTO de escritura omiten campos cuyo dueño es el servidor, como actor, estado, revisión, fechas de auditoría y folio. Se rechazan propiedades desconocidas y discrepancias de sede.

En colecciones paginadas usar `limite` de 1 a 100, con 25 por defecto, y `cursor` opaco asociado a la sede, los filtros y el orden. Propuesta para registros: orden descendente por `creadoEn` e ID para desempatar. La autorización se revalida en cada página. Un cursor inválido, expirado o incompatible responde `400`. El sobre de lista tiene `items` y `siguienteCursor` con texto o `null`. La paginación ordinaria no garantiza una instantánea ante cambios concurrentes.

## Recursos preliminares

Prefijo común `/api/v1`. `{l}` representa el identificador del laboratorio autorizado.

| Método y ruta | Entrada y éxito | Permiso y validación específica |
| --- | --- | --- |
| `GET /laboratorios` | Paginación. `200` con lista de laboratorios visibles. | Sesión válida. Filtrar por membresía y permiso de lectura antes de paginar. |
| `GET /laboratorios/{l}/areas` | Paginación y filtro `activo`. `200` con `AreaResumenDto`. | `organizacion:leer` en la sede. Recurso candidato para cuando se confirme el catálogo. |
| `GET /laboratorios/{l}/equipos` | Paginación, `idArea` y `activo`. `200` con `EquipoResumenDto`. | `equipos:leer` en la sede. Validar el ámbito del área. Recurso candidato. |
| `GET /laboratorios/{l}/plantillas` | Paginación y filtro `categoria`. `200` con versiones publicadas disponibles para esa sede. | `plantillas:leer`. Listar por cada pareja publicada. Orden determinista por `idInterno` y `versionEspecificacion`. |
| `GET /laboratorios/{l}/plantillas/{idInterno}/versiones/{v}` | `v` entero positivo. `200` con el DTO de versión exacta. | `plantillas:leer`. Versiones históricas retiradas solo son legibles cuando la política permita interpretar un registro accesible. |
| `GET /laboratorios/{l}/registros` | Paginación, `estado`, `idPlantilla` y fechas `creadoDesde`, `creadoHasta` con intervalo semiabierto en UTC. `200` con resúmenes. | `registros:leer`. Aplicar sede, filtros y visibilidad de cada recurso en la consulta. `idPlantilla` corresponde a `idInterno`. |
| `GET /laboratorios/{l}/registros/{id}` | `200` con `RegistroDto` y `ETag` fuerte. | `registros:leer` y acceso al recurso de la sede. |
| `POST /laboratorios/{l}/registros` | `CrearRegistroDto` y `Idempotency-Key`. `201` con `RegistroDto`, `Location` y `ETag`. | `registros:crear` en la sede. Solo borrador con versión publicada y disponible. Validar el contenido en servidor. |
| `PATCH /laboratorios/{l}/registros/{id}` | `EditarCapturaDto` e `If-Match`. `200` con estado completo y nuevo `ETag`. | `registros:editar` en la sede y acceso al borrador. Sustituye el conjunto de valores y conserva la plantilla exacta. Acepta `application/vnd.cbc-lab.captura+json`. |
| `GET /laboratorios/{l}/auditoria` | Paginación y filtros aprobados de entidad, operación y fechas. `200` con metadatos de auditoría con proyección restringida. | `auditoria:leer` separado de la captura. Recurso candidato. |

Sesiones, cuentas y administración de permisos corresponden a un contrato posterior, así como publicación de plantillas, correcciones de registros cerrados, emisión operativa de folios y movimientos. Los límites finales de paginación, cuerpo y filas se fijarán con evidencia de capacidad y decisiones documentales.

## DTO principales

| DTO | Propiedades |
| --- | --- |
| `LaboratorioResumenDto` | `idLaboratorio`, `nombre`, `activo`. |
| `AreaResumenDto` | `idArea`, `idLaboratorio`, `nombre`, `activo`. |
| `EquipoResumenDto` | `idEquipo`, `idLaboratorio`, `idArea` nullable, `nombre`, `activo`. |
| `PlantillaVersionRef` | `idInterno` y `versionEspecificacion`. |
| `PlantillaVersionDto` | Respuesta de detalle con `versionEsquema`, `plantilla` y `bloques` según el contrato del motor. `plantilla` contiene `idInterno`, `versionEspecificacion`, nombre, descripción, categoría, el estado de plantilla conforme al motor y metadatos documentales opcionales. La publicación y disponibilidad se gobiernan aparte de la especificación inmutable. En el listado usar un resumen con referencia, nombre, categoría y estado. |
| `ValoresDto` | `campos` como mapa de clave a escalar o lista de textos. `filasPorBloque` como mapa a listas ordenadas de objetos con `idFila` y `valores`. Su forma y semántica se validan con la versión exacta de plantilla. |
| `CrearRegistroDto` | `plantilla: PlantillaVersionRef` y `valores: ValoresDto`. La sede se toma de la ruta una vez autorizado el acceso. |
| `EditarCapturaDto` | Solo `valores: ValoresDto`. La concurrencia se expresa en `If-Match`. |
| `RegistroResumenDto` | `idRegistro`, `idLaboratorio`, `plantilla`, `estado`, `revision`, `creadoEn`, `modificadoEn` y `folio` nullable. |
| `RegistroDto` | El resumen más `valores`. Internamente se conserva el actor verificado. La inclusión de identificadores de actores en respuestas se revisará con la política de exposición. |
| `EventoAuditoriaResumenDto` | `idEvento`, `idLaboratorio`, `ocurridoEn`, `operacion`, `recurso` e `idCorrelacion`. Proponer acceso separado a diferencias y actor cuando la política lo permita. |

El servidor comprueba forma, tamaño, tipos, campos, IDs de fila, reglas de dominio y opciones. Los campos desconocidos se rechazan. Los valores de campos ocultos se excluyen de la captura validada de borrador en consonancia con el motor y se presentan explícitamente en el contrato de normalización. Proyectar la respuesta canónica y usarla tras guardar. El estado inicial es `borrador`. Las transiciones oficiales quedan fuera de estas rutas propuestas.

## Ejemplo sintético de guardado

```http
POST /api/v1/laboratorios/lab-demo-01/registros
Content-Type: application/json
Idempotency-Key: req-demo-crear-001
```

```json
{
  "plantilla": { "idInterno": "demo-trazabilidad-001", "versionEspecificacion": 1 },
  "valores": {
    "campos": { "observacion_general": "Observación sintética" },
    "filasPorBloque": {
      "eventos": [
        { "idFila": "fila-demo-01", "valores": { "unidad": "unidad-ficticia", "fecha_evento": "2040-02-29" } }
      ]
    }
  }
}
```

```http
HTTP/1.1 201 Created
Location: /api/v1/laboratorios/lab-demo-01/registros/reg-demo-01
ETag: "reg-demo-01-r1"
Cache-Control: no-store
Content-Type: application/json
```

```json
{
  "idRegistro": "reg-demo-01",
  "idLaboratorio": "lab-demo-01",
  "plantilla": { "idInterno": "demo-trazabilidad-001", "versionEspecificacion": 1 },
  "revision": 1,
  "estado": "borrador",
  "creadoEn": "2040-03-01T12:00:00Z",
  "modificadoEn": "2040-03-01T12:00:00Z",
  "folio": null,
  "valores": {
    "campos": { "observacion_general": "Observación sintética" },
    "filasPorBloque": {
      "eventos": [
        { "idFila": "fila-demo-01", "valores": { "unidad": "unidad-ficticia", "fecha_evento": "2040-02-29" } }
      ]
    }
  }
}
```

Para editar, enviar `PATCH` al recurso de registro con `If-Match: "reg-demo-01-r1"`. El cuerpo contiene el conjunto de valores deseado. El contrato de edición exige un ETag fuerte concreto en `If-Match` para proteger una revisión determinada. Se rechazan comodines, etiquetas débiles y listas en este flujo. El ETag representa la versión exacta de la respuesta canónica. Cualquier dato de esa respuesta que pueda variar debe cambiar el token. Los detalles para concurrencia e idempotencia se encuentran en [Concurrencia y folios](CONCURRENCIA_Y_FOLIOS.md).

```http
PATCH /api/v1/laboratorios/lab-demo-01/registros/reg-demo-01
Content-Type: application/vnd.cbc-lab.captura+json
If-Match: "reg-demo-01-r1"
```

```json
{
  "valores": {
    "campos": { "observacion_general": "Segunda nota sintética" },
    "filasPorBloque": {
      "eventos": [
        { "idFila": "fila-demo-01", "valores": { "unidad": "unidad-ficticia", "fecha_evento": "2040-02-29" } }
      ]
    }
  }
}
```

La respuesta exitosa incluye la captura aceptada, `revision: 2` y `ETag: "reg-demo-01-r2"` para este ejemplo. Una edición posterior con la etiqueta de la revisión 1 responde `412`. Si falta `If-Match`, responde `428`.

## Errores estructurados

Usar `application/problem+json` con `type`, `title`, `status`, `detail` seguro y código de aplicación. Para validación agregar `errores` con `ruta` como puntero JSON y, cuando aplique, `idFila`, `codigo` y `mensaje`. `idCorrelacion` refiere al identificador del servidor y nunca sustituye el control de acceso. Tipos de problema bajo un dominio propio aún por definir. En los ejemplos se usa un dominio reservado. [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)

| Código | Uso propuesto |
| --- | --- |
| `400`, `413`, `415` | `400` para JSON malformado, parámetros o cabeceras inválidas. `413` para cuerpo excesivo y `415` para tipo de contenido no admitido. |
| `401` | Identidad ausente o inválida. Incluir el desafío correspondiente al mecanismo de autenticación que se apruebe. |
| `403` | Actor autenticado sin permiso de acción en una sede conocida y visible. |
| `404` | Sede o recurso ausente, o existencia que la política exige ocultar. La respuesta es indistinguible entre ambos casos. |
| `409` | Transición incompatible, reutilización de clave idempotente con otro contenido o solicitud equivalente aún en curso si el mecanismo la distingue. |
| `412` / `428` | Revisión obsoleta respecto a `If-Match` / ausencia de la precondición obligatoria. |
| `422` | JSON bien formado que no cumple el DTO, la plantilla o la validación semántica. Si la versión es visible pero retirada para nuevas capturas, devolver `409`. |
| `429`, `500`, `503` | Límite de solicitudes, fallo inesperado y servicio temporalmente indisponible. Sin detalles de implementación. |

```json
{
  "type": "https://api.example.test/problemas/captura-invalida",
  "title": "Captura inválida",
  "status": 422,
  "detail": "Revisa los valores de la plantilla.",
  "codigo": "captura_invalida",
  "idCorrelacion": "correlacion-demo-01",
  "errores": [{
    "ruta": "/valores/filasPorBloque/eventos/0/valores/fecha_evento",
    "idFila": "fila-demo-01",
    "codigo": "tipo",
    "mensaje": "Indica una fecha válida."
  }]
}
```

**Evaluación OpenAPI.** Recomendar declarar el contrato revisado con OpenAPI 3.1.x si herramientas y validadores elegidos verifican compatibilidad. Describir seguridad, DTO, respuestas, cabeceras y ejemplos. Validar la parte variable con el esquema exacto de la plantilla en el dominio. Evaluar pruebas de contrato y un cliente tipado antes de generar código. [OpenAPI 3.1.1](https://spec.openapis.org/oas/v3.1.1.html) · [Semántica HTTP](https://www.rfc-editor.org/rfc/rfc9110.html)

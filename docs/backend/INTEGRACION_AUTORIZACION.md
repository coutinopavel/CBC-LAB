# Integración de autorización con API sintética

El piloto de 2.0.4.3 integra un recurso ficticio tras una habilitación explícita y restringida a desarrollo y pruebas. Comparte la identidad HTTPS vigente y mantiene los cambios de interfaz fuera del piloto. [Frontera transaccional](AUTORIZACION_TRANSACCIONAL.md)

## Recurso de prueba

| Atributo | Restricción |
| --- | --- |
| UUID | Identidad interna del recurso |
| Sede canónica y área opcional | FK a laboratorio y FK compuesta de área y laboratorio. El ámbito nulo queda fuera del modelo |
| Estado | Ciclo sintético reducido con estados editable y cerrado. La operación de contenido exige estado editable |
| Revisión | Contador positivo incrementado por cada modificación relevante. La prueba de traslado cambia ámbito y revisión dentro de una transacción del fixture |
| Contenido y tiempos | Texto acotado y marcas de creación/modificación del servidor. Sin referencias operativas o datos reales |

El runtime solo necesita leer y editar el contenido permitido del recurso sintético. La ruta de modificación no administra roles ni cambia ámbito. Los fixtures organizacionales se aprovisionan fuera de HTTP.

## Contrato HTTP

Prefijo `/api/v1/demo/autorizacion/recursos`. Montaje desactivado por defecto. Para habilitarlo se requiere `CBC_DEMO_AUTORIZACION=true`, `NODE_ENV=development` o `NODE_ENV=test` e identidad con HTTPS. Se rechaza en producción. Usa el middleware de identidad vigente y la cookie de sesión segura existente. El UUID autenticado proviene del contexto resuelto del servidor. El tipo de recurso y la acción son constantes del caso de uso. El UUID de ruta solo identifica el recurso.

| Operación | Comportamiento |
| --- | --- |
| `GET /:id` | Consulta el recurso con ámbito canónico y autorización de lectura. Las respuestas para ausencia y fuera de alcance comparten el mismo `404` |
| `GET /` | Filtra autorización antes de ordenar y paginar. El total y los metadatos cuentan solo recursos autorizados. Limita tamaño de página, valida cursor y establece orden estable |
| `PATCH /:id` | Exige origen exacto, CSRF vigente y `If-Match` con revisión canónica. Cuerpo estricto de contenido sintético. Autoriza y comprueba revisión antes de modificar. Devuelve revisión nueva |

La colección lee el recurso y las proyecciones de autorización en una sentencia PostgreSQL con lateral y un reloj compartido. Evalúa y descarta los recursos sin acceso antes de ordenar, paginar o calcular el total. El máximo del piloto es 128 recursos de base en la proyección. Superarlo hace fallar la solicitud con 503 en lugar de devolver una colección parcial. La proyección interna toma memoria proporcional al límite y reutiliza el evaluador. Una aplicación operativa necesita un plan representativo de rendimiento.

| Condición | Respuesta |
| --- | --- |
| Sin autenticación | `401` según el contrato vigente |
| Origen o CSRF no válidos | `403` sin indicar si el recurso existe |
| Referencia válida ausente o fuera de alcance | `404` indistinguible |
| Revisión ausente | `428` para solicitud sin precondición |
| Revisión obsoleta del recurso ya autorizado | `412`, sin modificar |
| Formato de entrada inválido | `400` genérico |
| Fallo técnico del evaluador o persistencia | Error genérico sin detalles internos; `503` propuesto para indisponibilidad |

## Matriz de cobertura

| Requisito | Cobertura validada |
| --- | --- |
| Identidad y alcance | Dos sedes y varias áreas. Sede y área exactas, permiso aplicable a ambos, asignación o puesto sin concesión, roles múltiples y permiso de otra sede con concesión local insuficiente |
| Entradas y límites públicos | UUID fuera de alcance, campos y headers de identidad no confiables, origen, CSRF y precondición de revisión. Verificar `404` equivalente y paginación con total autorizado |
| Revocación y rollback | Confirmación de revocación primero, operación primero, rollback de la escritura con revocación en espera y rollback de la revocación con operación en espera |
| Otras carreras | Cambio de política, bajas del actor y asignación, disponibilidad, traslado del recurso, dos modificaciones y revisión obsoleta. Consultar estado y revisiones persistidas al final |
| Tiempo, fallos y recuperación | Vencimiento antes del efecto protegido, excepción después de evaluar, repositorio indisponible, rollback y siguiente solicitud válida |
| Evidencia de sincronización | Conexiones separadas, barreras controladas y observación de bloqueos. Para bajas equivalentes, justificar fila bloqueada, modo en conflicto, cambio de generación y punto de revalidación |
| Regresión y operación | Frontend y API completas, PostgreSQL y Keycloak reales, migración limpia y ascendente, Chromium sobre HTTPS, lint, TypeScript, builds, auditoría de dependencias e integridad Git |

Las pruebas reales de concurrencia y el banco HTTPS se desglosan en el informe. Los rechazos de falta de identidad, ausencia de alcance y revisión obsoleta se verificaron desde Chromium. [Diagnóstico](../reports/FASE_2_0_4_3.md)

## Validación de cierre de 2.0.4.3-C

La validación de cierre en Chromium HTTPS comprobó la revocación de lectura y edición conservando la sesión activa. También verificó los límites sintéticos de 128 recursos y 128 concesiones, con fallo completo al rebasarlos. El filtrado evita exponer contenido o totales fuera del ámbito. El tiempo de respuesta y la indisponibilidad por volumen siguen siendo señales residuales. [Informe](../reports/FASE_2_0_4_3_C.md)

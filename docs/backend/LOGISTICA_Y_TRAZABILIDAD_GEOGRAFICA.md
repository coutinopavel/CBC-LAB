# Logística inteligente y trazabilidad geográfica

Requisito futuro. La fase de logística aún no tiene numeración definitiva ni autorización de implementación. Su preparación se limita al diseño y a futuros escenarios sintéticos autorizados. [Roadmap](../ROADMAP.md)

## Dominio y fronteras

Logística sería un módulo del monolito. La entrega interna tendría identidad propia, laboratorio responsable y referencias verificadas a pedidos, lotes y registros internos. Identificaría los intentos de despacho, el modo de ejecución, las transiciones, las incidencias y las evidencias relacionadas. El módulo consumiría contratos de referencia de los dominios propietarios, que conservarían autoridad sobre sus datos. Un identificador externo correspondería a un intento de entrega en una cuenta y entorno concretos. Los identificadores de lotes y registros quedan bajo control de CBC-LAB. El adaptador externo transmite solo los datos mínimos aprobados para la entrega.

```mermaid
flowchart LR
    Operacion["Operación autorizada"] --> Aplicacion["Casos de uso de logística"]
    Aplicacion --> Dominio["Entrega, custodia, evidencia e incidencias"]
    Aplicacion --> Referencias["Contratos de pedidos, lotes y registros"]
    Aplicacion --> Politica["Autorización por actor, acción, recurso y sede"]
    Aplicacion --> Despacho["Puerto de despacho"]
    Propio["Adaptador de choferes propios"] --> Despacho
    Externo["Adaptador backend de Uber Direct"] --> Despacho
    Eventos["Entrada autenticada del proveedor"] --> Aplicacion
    Aplicacion --> Seguimiento["Proyección acotada de seguimiento"]
    Seguimiento --> Mapa["Vista de mapa futura"]
    Aplicacion --> Auditoria["Auditoría y trazabilidad interna"]
```

| Capacidad | Responsabilidad conceptual |
| --- | --- |
| Despacho | Casos de uso para solicitar, asignar, cancelar, consultar y reconciliar un intento. El adaptador de choferes propios resolvería la asignación interna. El de Uber Direct se limitaría a entregas locales autorizadas y usaría la API exclusivamente desde el backend. Un adaptador sintético permitiría ensayar el mismo contrato. |
| Estados y custodia | El dominio controla las transiciones de entrega y conserva hechos confirmados de custodia con actor o fuente, ámbito, evento y hora. Una notificación de entrega del proveedor es una observación externa. El cierre interno requiere confirmar la recepción con las evidencias que apruebe la organización. Las correcciones conservan el hecho anterior y su motivo. |
| Evidencia de recepción | Referencia a la evidencia, su origen y a la entrega concreta. Diferenciar recepción confirmada, evidencia faltante, devolución e incidencia. Aplicar controles de acceso y retención propios. Uber Direct describe mecanismos de verificación de entrega cuya disponibilidad y uso deben validarse. [Prueba de entrega de Uber Direct](https://developer.uber.com/docs/deliveries/guides/proof-of-delivery) |
| Ubicación y mapas | Recibir observaciones de ubicación durante una entrega activa autorizada. Mostrar al actor autorizado el último dato válido, su hora y si está desactualizado o indisponible. El proveedor de mapas será sustituible y solo recibirá lo necesario para representar la vista autorizada. Uber Direct documenta eventos de ubicación del repartidor. [Actualización de repartidor](https://developer.uber.com/docs/deliveries/daas/references/api/webhooks/courier-update-webhook) |
| Incidencias y alertas | Crear incidencias por discrepancias, evidencia faltante, interrupciones o alertas de seguridad. Mostrar alertas a roles autorizados y permitir revisión y resolución trazables. La ausencia de señal o una alerta automática no acredita por sí sola incumplimiento. |
| Sensores de temperatura | Reservar una interfaz futura de observaciones asociadas a la entrega y a una fuente identificada. Distinguir medición, calidad de señal e incidencia. La monitorización y los criterios de aceptación quedan sujetos a validación posterior. |

## Eventos externos y recuperación

- **Autenticación de origen.** El adaptador de recepción verifica HTTPS y la firma del proveedor sobre el cuerpo original antes de confiar en el contenido. Después valida esquema, entorno, cuenta y referencia interna registrada. El alcance de laboratorio se obtiene de esa asociación en el backend, independientemente de lo que informe el evento. La autenticación del mensaje acredita su origen y no determina permisos de un usuario ni confirma por sí sola un hecho de custodia. [Guía de webhooks de Uber Direct](https://developer.uber.com/docs/deliveries/guides/webhooks)
- **Idempotencia en ambas direcciones.** Correlacionar cada comando de creación o cancelación con un intento interno. Antes de reintentar un resultado incierto, resolver si el proveedor ya aplicó la operación, usando las capacidades verificadas del API. Para avisos entrantes, deduplicar por proveedor, cuenta, entorno e identificador de evento, o por una clave canónica validada si falta ese ID. Registrar recepción y efecto de forma consistente para que un duplicado no repita el despacho, el cambio de estado ni la alerta.
- **Orden y reconciliación.** Conservar hora de origen y recepción. Aplicar transiciones válidas y la secuencia del proveedor cuando exista. Un evento retrasado no hace retroceder una entrega cerrada ni reactiva su seguimiento. Resolver faltantes o contradicciones con una consulta al proveedor desde el backend y, si persisten, mediante revisión autorizada. Mantener el estado como incierto ante falta de evidencia suficiente.
- **Fallos y credenciales.** Prever reintentos acotados, separación de errores transitorios y permanentes, aislamiento de eventos no procesables y recuperación auditada. Confirmar la recepción solo cuando la aceptación sea durable. Custodiar secretos de API y de firma en el backend, separados por finalidad y entorno, con rotación y permisos mínimos. Excluir credenciales, ubicaciones precisas y mensajes íntegros del diagnóstico ordinario.

## Autorización y privacidad

Solo el superusuario de aplicación podrá configurar los permisos de logística, seguimiento GPS, despacho, cancelación, recepción y administración de integraciones. Configurar permisos es una función administrativa. Ejecutar una operación o consultar un mapa exige una concesión explícita de negocio, un ámbito vigente y verificación de la adscripción real de la entrega en el backend. La administración operativa sigue condicionada a auditoría persistente. Listados, mapas, evidencias, incidencias y exportaciones se filtran por sede antes de entregar los datos. Una transferencia entre sedes requiere un flujo específico aprobado para origen y destino. [Administración de permisos](ADMINISTRACION_DE_PERMISOS.md) · [Aislamiento multi-sede](AISLAMIENTO_MULTI_SEDE.md)

El modo de chofer propio se contempla inicialmente para **Periférico e ITESO**. El seguimiento de trabajadores solo se habilita durante el tramo activo de una entrega autorizada para la persona asignada. Debe cesar al concluir, cancelar, expirar o retirar la asignación. El backend verifica esa condición tanto al recibir observaciones como al proyectarlas. Los avisos tardíos quedan fuera de la vista activa. Se propone una indicación clara cuando el seguimiento esté habilitado. El periodo de conservación, la precisión necesaria y los accesos deberán aprobarse antes de un piloto. [Catálogo organizacional](ORGANIZACION.md#ocho-puestos-confirmados)

| Clase de información | Tratamiento conceptual |
| --- | --- |
| Trazabilidad interna | Pedidos, lotes, registros, entrega interna, cambios de custodia, incidencias y evidencias confirmadas se rigen por el ámbito y la política de retención de CBC-LAB. Registrar el origen si un hecho interno se valida a partir de una observación externa. |
| Datos temporales de terceros | Ubicación, ETA, estados y mensajes externos se usan con finalidad de seguimiento y reconciliación. Conservar solo lo necesario según el contrato y los plazos aprobados, con depuración verificable. La incorporación de una evidencia externa a la trazabilidad interna requiere base y retención autorizadas. |
| Telemetría de chofer propio | Separada del historial laboral y de los hechos de custodia. Limitar observaciones, acceso y retención a la entrega autorizada. La ubicación no sustituye la confirmación de custodia o recepción. |

## Condiciones previas a cualquier piloto con productos reales

Antes de habilitar Uber Direct, obtener validación del contrato aplicable y revisión sanitaria competente para los materiales y el servicio concretos. Confirmar los artículos admisibles, las condiciones de cadena de frío requeridas y que el servicio realmente pueda cumplirlas, la cobertura efectiva para los orígenes y destinos autorizados y las restricciones de tratamiento y conservación de datos, incluidos ubicación y comprobantes. La disponibilidad técnica o una cobertura confirmada no acredita admisibilidad contractual ni sanitaria. Si falta alguna validación, la opción externa permanece inhabilitada. [Términos de Uber Direct en México](https://www.uber.com/mx/es/legal/uber-direct-dashboard-terms-and-conditions/) · [Restricciones publicadas por Uber Direct](https://help.uber.com/es/merchants-and-restaurants/article/qu%C3%A9-art%C3%ADculos-est%C3%A1n-restringidos-a-trav%C3%A9s-de-uber%C2%A0direct?nodeId=63024079-3274-4259-8c7c-96724b882da5)

La futura fase requerirá autorización expresa y contratos de pedidos, lotes y registros, autorización por sede, auditoría y políticas de retención. El piloto sintético deberá cubrir ambos modos de despacho, rechazo entre sedes, finalización del seguimiento, evidencia de recepción, mensajes duplicados o atrasados y recuperación sin duplicar operaciones.

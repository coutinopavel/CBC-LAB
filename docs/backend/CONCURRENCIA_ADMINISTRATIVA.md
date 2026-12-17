# Coordinación transaccional de administración

Propuesta 2.0.4.4-A. Se conserva una conexión por mutación en READ COMMITTED y se toma una decisión nueva después de esperar. El reloj PostgreSQL ordena vigencia y efecto. La estrategia adapta los principios del piloto y amplía el conjunto protegido a sesión, designación y evidencia. [Autorización transaccional vigente](AUTORIZACION_TRANSACCIONAL.md)

## Invariantes y orden de bloqueos

1. Antes de abrir la transacción validar forma, límites, origen, CSRF e identidad, y preparar cualquier interacción con Keycloak. La autenticación inicial identifica al actor para resolver el alcance y las filas candidatas. La decisión definitiva se hace dentro de la transacción.
2. Para integrar revocación federada, adquirir primero la coordinación de identidad compatible con el bloqueo por emisor y cliente que usan cierre e ingreso de sesión. Derivar la clave internamente de una referencia validada y releerla tras esperar. Aplicar presupuestos de espera. Evaluar si sostener ese bloqueo común aporta garantías necesarias a cada caso sin provocar contención general.
3. Adquirir una barrera de autoridad de una fila preexistente y estable. SHARE para actos que solo consumen autoridad y FOR UPDATE desde el inicio para alta, baja, traslado de autoridad o cambios que afecten elegibilidad. Los caminos de bootstrap, recuperación y cambios locales a usuario o vínculo que incidan en el conjunto de titulares deben pasar por el mismo coordinador. La barrera serializa cambios sobre conjuntos, incluso ante ausencia de filas o candidatas nuevas.
4. Fijar el puntero de política común antes de las dependencias organizacionales, en modo exclusivo para activación y compartido en los demás casos que lo consumen. Prohibir adquirirlo después de tomar un usuario o escalar de SHARE a exclusivo. Resolver el estado de autoridades, actor, objetivos y dependencias desde PostgreSQL. Bloquear usuarios relevantes en orden estable, después vínculos, sesión, designación y contexto reforzado/confirmación en su orden de clave. Coordinar bajas de sesión con su fila y evitar retenerla mientras se inicia una interacción externa.
5. Continuar con sede, área, asignación, adscripción, ocupación, puesto, disponibilidad y rol. Bloquear las filas necesarias por orden estable de UUID dentro de cada grupo. Para concesión y revisión, decidir de entrada el modo exclusivo de asignación que exige el escritor consolidado. Las versiones de catálogo y política quedarían inmutables tras preparar. Bloquear puntero y revisiones mutables, y proteger ausencias con FK, separación de privilegios o la fila padre que estabiliza inserciones.
6. Tras esperar, repetir en sentencia nueva la comprobación de sesión y vínculo, generaciones, designación y revisión, contexto reforzado, ámbito, dependencias y política. Comparar revisión y huella de confirmación contra el impacto recalculado. Validar la elegibilidad usando el mismo tiempo lógico que el efecto protegido y excluir a quien gane autoridad o vigencia después de que el camino haya quedado fijado.
7. Condicionar la escritura a identidad, soporte administrativo, revisiones y dependencias coordinadas. El punto de ordenación temporal es el inicio de la sentencia de mutación con comprobación basada en `statement_timestamp()`, después de bloquear. Consumir confirmación, insertar evidencia y registrar el identificador de solicitud dentro de esa unidad. Emitir resultado después del COMMIT. Si la auditoría obligatoria falla, revertir toda la operación.

El piloto toma su recurso primero y sigue con puntero, actor y dependencias. Los escritores consolidados de política y concesiones comienzan por el puntero. La propuesta administrativa evita bloquear recursos del piloto y conserva el orden relativo común. En caso de intervenir sobre actor y destinatario, el orden global dentro de cada grupo es obligatorio incluso si el actor no es la primera fila por UUID. El cierre federado adquiere su bloqueo asesor antes de escribir sesiones. Los caminos existentes de baja organizacional, baja de vínculo, logout local, limpieza y rotación requieren inventario de bloqueos, incluidos los implícitos de FK y triggers. En particular, una ruta existente que tome un usuario o sesión y luego intente adquirir una de las barreras anteriores invertirá el orden. B deberá migrar o reubicar esos caminos antes de presentar las garantías. El modo de adquisición y el orden pueden cambiar tras validar estas interacciones. [Bloqueos de PostgreSQL 18](https://www.postgresql.org/docs/18/explicit-locking.html)

## Última autoridad utilizable

En operación normal, cada cambio controlado debe dejar al menos un titular elegible y recuperable tras simular el estado posterior bajo la barrera exclusiva, incluyendo bajas que incidan en el vínculo y en la generación del usuario. El sistema verifica elegibilidad con datos persistentes y constancia de disponibilidad de identidad cuando esté definida. Una ventana futura por sí sola no reemplaza a un titular vigente. El vencimiento ocurre sin escritor y no pasa por la barrera por sí mismo. Se propone mantener una designación recuperable sin caducidad o, si la institución exige vencimientos, exigir continuidad verificada durante un horizonte de recuperación acordado, renovación anticipada, alertas y transición a recuperación al agotarse la cobertura. Las reglas de continuidad se verifican al crear o cambiar fechas y en la admisión de cada acto, con reloj PostgreSQL. La supervisión temporal complementa el invariante local.

Si se pierde el acceso exterior, el reloj supera la última cobertura o existe un compromiso, el sistema debe poder cerrar la administración ordinaria y entrar en modo de recuperación controlada. El proveedor puede suspender su identidad sin escribir en PostgreSQL. Tampoco puede garantizarse el acceso real a un factor MFA mediante un contador. La excepción de contención del último titular se registra con autoridad de recuperación verificable y preserva evidencia. Se sale de recuperación solo tras establecer y verificar de nuevo cobertura local. [Bootstrap y recuperación](AUTORIDAD_ADMINISTRATIVA.md#bootstrap-titular-recuperable-y-recuperación)

## Secuencia propuesta

```mermaid
sequenceDiagram
    participant C as Consumidor interno
    participant A as Caso de uso
    participant P as PostgreSQL
    C->>A: Solicitud con contexto y revisión esperada
    A->>A: Validar forma, autenticación y confirmación inicial
    A->>P: BEGIN y adquirir bloqueos en orden
    A->>P: Releer autoridad, sesión, alcance e impacto
    alt Cambió autoridad, revisión o ámbito
        A->>P: ROLLBACK
        A-->>C: Error tipado
    else Acto vigente y permitido
        A->>P: Escritura condicionada y evidencia
        A->>P: COMMIT
        P-->>A: Confirmación
        A-->>C: Resultado y revisión
    end
```

| Carrera o fallo | Resultado exigido para B |
| --- | --- |
| Revocación de autoridad, baja del actor, baja del vínculo o sesión primero | La decisión nueva deniega. Una confirmación obtenida antes carece de vigencia. |
| Acto primero | La baja incompatible espera hasta el final. COMMIT y evidencia se conservan. ROLLBACK deja ambos sin efecto. |
| Retiradas simultáneas o cambio de fechas de los últimos titulares | La barrera exclusiva serializa. Tras confirmar la primera, la segunda observa el estado nuevo y se rechaza si pierde cobertura. |
| Edición de ámbito, política o concesión | Resolver ámbito tras confirmar la modificación. Aplicar revisión esperada y huella. Regenerar la vista previa si el conjunto de dependencias cambió. |
| Vencimiento de contexto o designación | Si ocurrió antes del inicio de la sentencia protegida, denegar. Una escritura ordenada válida puede confirmar después. |
| Fallo de evidencia, timeout de bloqueo o interbloqueo | Revertir y devolver fallo controlado. Registrar diagnóstico técnico sin contenido protegido. Probar con dos conexiones y barreras observables, no con esperas arbitrarias como evidencia única. |
| Cancelación y conexión perdida | Cancelar en lo posible antes de iniciar COMMIT y verificar rollback. La desconexión del cliente no garantiza cancelación. Descartar la conexión si su estado es incierto. |
| Acuse de COMMIT perdido | Resultado indeterminado. No reintentar automáticamente. Consultar por identificador opaco de solicitud ligado a actor y huella, con autorización vigente. Un mismo identificador con otra huella se rechaza. Si no puede comprobarse el resultado, conservar la incertidumbre. |

Se propone separar fallos técnicos de denegaciones. Presupuestos por conexión, bloqueo, sentencia e inactividad deben calibrarse con mediciones y cubrir consulta de impacto, escaneo de candidatos y contención del puntero global. La transacción no depende de red externa. Las lecturas administrativas acotadas usarían una instantánea con autoridad y datos, o una transacción breve de lectura coordinada si abarcan varias sentencias. La aprobación de bloqueo del último titular debe exigir pruebas en PostgreSQL real con `pg_blocking_pids`, revisión de rutas actuales no migradas y pruebas de recuperación. El aislamiento, la durabilidad y la atomicidad se especifican para la base de aplicación. Un backend o propietario de esquema comprometido queda fuera de esa frontera.

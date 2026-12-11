# Autorización transaccional de un recurso sintético

Implementación del piloto 2.0.4.3 conforme a la autorización condicionada de privilegios. El diagnóstico inicial se ejecutó sobre `02b21de826c87151e67461c39593cb713bb39e99`. [Informe](../reports/FASE_2_0_4_3.md)

## Privilegios verificados

`cbc_app` puede leer `aut_politica_comun` y `organizacion_puestos_sedes`, pero carece de `UPDATE` en ambas y de `EXECUTE` sobre `aut_bloquear_dependencias`. En el PostgreSQL 18 sintético, ambos `FOR SHARE` devolvieron `42501`. El control de asignación sí adquirió el tipo de bloqueo permitido por sus ACL. PostgreSQL exige privilegio de actualización en al menos una columna para los bloqueos de fila solicitados mediante SELECT. [Sintaxis y privilegios de PostgreSQL 18](https://www.postgresql.org/docs/18/sql-select.html)

| Alternativa | Evaluación |
| --- | --- |
| Bloqueos de fila directos con los permisos vigentes | La asignación y otras filas con escritura técnica por columna se pueden coordinar. Faltan el puntero de política y la disponibilidad de puestos. El protocolo queda incompleto |
| Releer revisiones y generaciones en una segunda sentencia | Reduce la ventana de una decisión vieja. Un cambio puede confirmar entre esa lectura y la escritura protegida |
| `REPEATABLE READ` o `SERIALIZABLE` sin coordinación explícita | Una instantánea estable puede conservar el estado anterior. La serialización puede admitir un orden lógico anterior a una revocación concurrente cuando no hay ciclo de dependencias. Esta estrategia no obliga al escritor que revoca a esperar el efecto protegido |
| Bloqueos de tabla o nuevos bloqueos asesores globales | Aumentan la contención. Una coordinación nueva exige que activación, concesiones, bajas y disponibilidad adopten todos el protocolo |
| Bloqueos de fila con una rutina acotada y escritura condicional | Reutiliza los puntos de coordinación consolidados. Es la propuesta recomendada. Requiere aprobación de una capacidad nueva de ejecución sobre una rutina con privilegios de propietario |

[Modos de bloqueo](https://www.postgresql.org/docs/18/explicit-locking.html) · [Aislamiento y serialización](https://www.postgresql.org/docs/18/transaction-iso.html)

## Protocolo implementado

1. Autenticar en Express con el contrato de identidad vigente. Pasar al caso de uso solo el UUID interno obtenido de la sesión. Validar origen, CSRF, revisión y cuerpo donde apliquen.
2. Abrir una transacción `READ COMMITTED` y fijar un cliente. Obtener el recurso sintético con bloqueo de fila para que estado, sede, área y revisión permanezcan estables durante la operación.
3. Con la misma conexión, invocar una función acotada al piloto cuyo propietario sea el migrador. La función resuelve dependencias desde el recurso y el actor. Mantiene el orden relativo de los escritores consolidados: puntero común, usuario, laboratorio, área, asignación, adscripciones, ocupaciones, puestos, disponibilidad y roles. En cada clase, usa orden estable de claves. En la asignación, el acceso compartido entra en conflicto con el bloqueo exclusivo de alta, revisión o revocación. En disponibilidad, el acceso compartido entra en conflicto con `UPDATE` de estado. Un candidato que carezca de las filas protegidas no puede usarse para decidir.
4. Después de cualquier espera, construir una lectura nueva del evaluador en el cliente fijado. Vincular la decisión con actor, acción, recurso, revisión y ámbito. Usar solo concesiones cuya cadena de dependencias quedó bloqueada. La reevaluación descarta candidatas que no estén en el conjunto efectivamente protegido. Guardas y pertenencias usan el alcance resuelto bajo bloqueo.
5. Ejecutar el efecto condicionado al recurso, revisión, ámbito, estado y a la existencia de al menos una concesión de soporte que siga vigente al inicio de la sentencia de escritura. El tiempo se toma de PostgreSQL. Si el permiso vence durante la espera o entre evaluación y escritura, no hay efecto. Si vence después de ese punto, la escritura ya ordenada puede confirmar. La revisión se incrementa en la misma unidad que el cambio.
6. Conservar los bloqueos hasta COMMIT o ROLLBACK. Una excepción antes de confirmar revierte el efecto. No realizar llamadas externas dentro de la transacción.

**Punto de ordenación.** Una vez adquiridos los bloqueos, la sentencia condicional ordena la autorización y el efecto protegido. Una revocación que ya confirmó se observa en la reevaluación. Una revocación que compite con una operación que ya tomó ese punto de coordinación espera al final de la transacción. El bloqueo compartido del puntero común coordina con la activación exclusiva y permite evaluaciones simultáneas de otros recursos. [Protocolo consolidado](PERSISTENCIA_AUTORIZACION.md#concurrencia-y-revocación)

**Restricción de privilegios.** La migración ascendente `202612110001_demo_autorizacion.js` añade la rutina limitada al piloto. Solo toma los bloqueos requeridos para el actor y recurso sintéticos, sin SQL dinámico ni mutaciones de política, concesión o designación. Usa nombres calificados, `search_path` fijo, privilegio público revocado y `EXECUTE` explícito únicamente para `cbc_app` entre roles consumidores. El backend seguirá verificando la identidad y el evaluador seguirá decidiendo. Incluso una función de solo bloqueo puede retrasar una activación mientras dure la transacción; por eso se fijan presupuestos de bloqueo y ejecución. El UUID aceptado por la rutina no constituye autenticación.

**Fallos y reintentos.** Si hay interbloqueo, conflicto de serialización o vencimiento de espera, revertir y traducir a un conflicto técnico controlado. El piloto prescinde de reintentos automáticos de modificaciones. Una siguiente solicitud debe repetir la resolución, autorización y verificación de revisión. La conexión se descarta ante pérdida o confirmación indeterminada. Un error durante COMMIT no se reintenta como si el efecto necesariamente hubiese fallado.

## Dos órdenes de concurrencia

```mermaid
sequenceDiagram
    participant R as Revocación
    participant B as PostgreSQL
    participant E as Escritura protegida
    R->>B: Bloqueo exclusivo de asignación
    E->>B: Solicitar bloqueo compartido
    B-->>E: Espera
    R->>B: Revisar concesión y confirmar
    B-->>E: Conceder bloqueo
    E->>B: Reevaluar con una sentencia nueva
    B-->>E: Concesión inelegible
    E->>B: Terminar sin efecto
```

```mermaid
sequenceDiagram
    participant E as Escritura protegida
    participant B as PostgreSQL
    participant R as Revocación
    E->>B: Bloquear recurso y dependencias
    E->>B: Reevaluar y actualizar con revisión vigente
    R->>B: Solicitar bloqueo exclusivo de asignación
    B-->>R: Espera
    E->>B: Confirmar efecto
    B-->>R: Conceder bloqueo
    R->>B: Revocar y confirmar
    Note over E,R: La operación confirmada se conserva y una nueva decisión observa la revocación
```


## Matriz de bloqueos y alcance

| Dependencia | Piloto | Escritor relevante |
| --- | --- | --- |
| Recurso | UPDATE de fila durante toda la transacción | UPDATE que modifica contenido, ámbito, estado o revisión |
| Puntero de política | SHARE de fila | Activación usa UPDATE de fila. Las dos lecturas coordinadas son compatibles entre sí |
| Usuario, sede, área | SHARE sobre el actor y ámbito canónico | UPDATE de estado y sus triggers de generación |
| Asignación | SHARE sobre la pertenencia actor–sede | Concesión, revisión, ratificación y revocación toman UPDATE explícito. La baja por columna también entra en conflicto |
| Adscripción y ocupación | SHARE sobre las referencias de las candidatas | UPDATE de estado y triggers. La comprobación de ocupación puede bloquear puesto y disponibilidad en el mismo orden |
| Puesto y disponibilidad por sede | SHARE en puesto y fila existente de disponibilidad | UPDATE de estado y generación. Un puesto confirmado sin fila bloqueada deja fuera su concesión dependiente |
| Rol de cada concesión | SHARE sobre la identidad de rol | UPDATE de estado y generación. Las relaciones rol–permiso del snapshot permanecen inmutables para el runtime |
| Revisiones de catálogo y política | Protegidas por el puntero y por las ACL de las revisiones | La activación cambia el puntero y la relación de cada revisión se fija al crearla |

SHARE entra en conflicto con UPDATE y NO KEY UPDATE. Las FK pueden adquirir KEY SHARE durante las escrituras, compatible con SHARE. La rutina fija el recurso, sigue el orden de tablas indicado y ordena los UUID dentro de cada grupo. El estado de los elementos se comprueba de nuevo tras esperar. Se usa un máximo de 128 candidatas por actor y recurso, incluyendo las futuras del ámbito. Las pruebas comprobaron bloqueos sobre filas presentes y una disponibilidad que aparece después de coordinar.

La escritura comprueba la vigencia mediante `aut_concesiones_vigentes` en su propia sentencia, incluyendo el `statement_timestamp()` de esa sentencia. Empareja cada concesión concreta mediante UUID y revisión. Admite otro soporte solo si figuraba en la evaluación positiva y estaba protegido.

## Presupuestos y riesgos

El piloto usa el pool existente. El valor predeterminado es cuatro conexiones y la configuración general admite de una a dieciséis. Los límites PostgreSQL dentro de la operación son 500 ms para esperar un bloqueo, 900 ms por sentencia, 1.500 ms de inactividad transaccional y 3.500 ms para toda la transacción. Acotan fuentes distintas de espera. Conservar límites de cliente y servidor coherentes al cambiar la configuración del pool.

Una conexión directa de `cbc_app` o un proceso comprometido puede invocar la rutina y retrasar otros escritores. El aislamiento depende también de la custodia del rol técnico y de los límites de transacción. El módulo limita su propio uso y carece de llamadas externas durante los bloqueos. Los límites locales de este adaptador no son un control de acceso sobre conexiones SQL directas.

## Validación de cierre de 2.0.4.3-C

La autorización por actor reside en el caso de uso y la prueba de identidad reside en la sesión. La credencial técnica del runtime puede actualizar directamente el contenido sintético y conserva sus primitivas históricas. El UUID recibido por la rutina solo señala filas por coordinar. Los presupuestos de espera viven en el adaptador y un acuse de COMMIT perdido puede dejar el resultado indeterminado. La revisión de cierre repitió la matriz en PostgreSQL real, con pruebas de orden observable y preservación de ACL. [Informe](../reports/FASE_2_0_4_3_C.md)

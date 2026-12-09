# CBC-LAB · Fase 2.0.3.2-B · Seguridad de sesiones y OIDC Back-Channel Logout

**9 de diciembre de 2026.** El candidato implementa y valida Back-Channel Logout en el entorno local sintético. Keycloak entregó notificaciones reales a Express. La aplicación verificó su firma y revocó las sesiones correspondientes después de confirmar PostgreSQL. El primer HTTP `401` se observó entre **53 y 158 ms** en el candidato, incluida una entrega con demora inducida. El cierre global del realm, la baja de cuenta, la revocación de access token y la expiración SSO dejaron vigente la sesión local en los ensayos realizados. La revisión inicial detectó una discrepancia en las respuestas HTTP del receptor. La sección de corrección documenta el contrato definitivo, su regresión y la consolidación.

## Antecedente y línea base

El dictamen anterior de B describía el estado sin receptor, correlación de sesiones ni deduplicación federada. A había observado una sesión con **298 s de vigencia local restante** después del cierre en Keycloak. Esa cifra no era una latencia. Esta fase inició una reproducción independiente sobre la base consolidada antes de intervenir el código. Se completó el ingreso OIDC, se cerró al usuario desde Keycloak, se confirmó que el proveedor tenía cero sesiones y CBC-LAB todavía respondió `200`. La fila conservaba aproximadamente **299 s de vigencia**. El primer `401` se observó a **299.979 s** con un sondeo de **1000 ms**. Se trata del vencimiento local observado en esa repetición, sin notificación federada. [Informe de A](FASE_2_0_3_2_A.md#revisión-preliminar-de-seguridad)

## Arquitectura y contratos

```mermaid
flowchart LR
    OP["Keycloak sintético"] --> HTTP["POST de cierre federado"]
    HTTP --> JOSE["Validador específico de Logout Token"]
    JOSE --> KEYS["JWKS del emisor permitido"]
    JOSE --> APP["Caso de uso de cierre"]
    APP --> PG["PostgreSQL · deduplicación y revocación"]
    LOGIN["Callback OIDC"] --> PG
    PG --> SES["Lectura autenticada de sesión"]
```

| Componente | Implementación |
| --- | --- |
| HTTP | `POST /api/v1/identidad/backchannel-logout`, habilitado mediante `CBC_OIDC_BACKCHANNEL`. Formulario `application/x-www-form-urlencoded` con un único `logout_token`, máximo 8192 bytes y parser exclusivo de la ruta. Rechaza cuerpos ambiguos, compresión y formatos ajenos. Conserva el contrato del parser JSON del resto de la API. |
| Respuestas | `200` tras commit, sesión ya cerrada o duplicado válido. `400` con JSON OAuth ante solicitud o token inválidos. `400` sin cuerpo ante fallo interno. El flujo servidor a servidor usa firma y claims como autenticación. El logout local del navegador conserva origen y CSRF. |
| Criptografía | `jose 6.3.1` se declaró dependencia directa y exacta. El validador comprueba RS256, JWKS del emisor configurado, `iss`, audiencia exclusiva del cliente, `iat`, `exp`, `jti`, evento Back-Channel Logout, SID o sujeto y ausencia de nonce. La edad máxima es 120 s con 5 s de tolerancia. La caché JWKS dura 5 min y permite recargar una clave desconocida tras 1 s. El token recibido no elige el destino de red. |
| Inicio y OIDC | `openid-client 6.9.1` y su dependencia `oauth4webapi 3.8.9` conservan el flujo de ingreso. Se transmite al dominio el SID del ID token ya verificado, el cliente y el tiempo de emisión. Existe un validador independiente de Logout Token. |
| Persistencia | La migración ascendente `202612090002_cierre_federado.js` añade las columnas de ámbito OIDC, una referencia compuesta al vínculo e índices de acceso. Crea `identidad_cierres_oidc` con unicidad por emisor, cliente y hash del JTI. La migración histórica se conserva. Las filas antiguas sin ámbito federado mantienen su expiración y revocación locales. Si un futuro ID token válido carece de SID, la nueva sesión solo puede identificarse por sujeto en modo explícito o mediante los controles locales. El cliente sintético verificado sí emitió SID. |
| Concurrencia | El ingreso y el evento comparten un bloqueo asesor por emisor y cliente. Se registran JTI y revocación en una sola transacción. La marca persistida impide crear una sesión del ámbito revocado si el evento llegó antes que el callback. Una excepción durante la revocación revierte la deduplicación y permite reintentar. |

El realm sintético usa `sid`, cliente confidencial, back-channel habilitado, front-channel desactivado y `use.refresh.tokens=false`. El receptor sólo revoca filas del mismo emisor, cliente y SID. Cuando también hay sujeto, se verifica contra el vínculo. El modo explícito `sid_o_sujeto` permite un cierre sin SID para el sujeto del mismo emisor y cliente, acotado al inicio anterior o simultáneo al corte de emisión. Se probó en HTTP y PostgreSQL. Keycloak real se ensayó con el modo SID requerido. Las marcas de cierre y deduplicación se retienen al menos 24 h y su limpieza oportunista opera en lotes de hasta 100 por ámbito. El Logout Token completo permanece fuera del almacenamiento y los registros. [Diseño de identidad](../backend/IDENTIDAD.md#cierre-federado-servidor-a-servidor) · [Especificación OIDC](https://openid.net/specs/openid-connect-backchannel-1_0.html) · [JWKS de jose](https://github.com/panva/jose/blob/v6.3.1/docs/jwks/remote/functions/createRemoteJWKSet.md)

## Keycloak real, latencia y degradación

Se verificó la configuración efectiva del cliente en un proyecto Compose efímero con Keycloak 26.8.2-3, PostgreSQL 18.7 y Colima Linux ARM64. El enlace interno a Express usó `host.lima.internal`. Los servicios publicados se limitaron a loopback. Los tiempos de la tabla corresponden al candidato final y a un sondeo de **50 ms**. Recepción se mide tras extraer el token del formulario y commit cuando retorna el repositorio tras confirmarlo.

| Acción comprobada | Notificación y resultado | Acción a recepción / recepción a commit / acción a primer 401 |
| --- | --- | --- |
| Cierre administrativo por SID | Entregada en tres repeticiones. Otra sesión del mismo usuario continuó autenticada. | 53 / 10 / 106 ms, 6 / 4 / 53 ms y 5 / 5 / 54 ms. |
| Cierre de todas las sesiones del usuario desde Administración | Llegaron los cierres y las dos sesiones del usuario dejaron de autenticar. | 31 / 4 / 155 ms para la sesión observada. |
| Cierre iniciado por el usuario en Keycloak | Entregado. Se introdujeron 120 ms de demora dentro del receptor. Reenviar el mismo token devolvió `200` y la sesión siguió en `401`. | 7 / 127 / 158 ms. |
| Rotación real del firmante | El Logout Token emitido con la nueva clave revocó una sesión preexistente. Se comprobó la identidad de la clave en memoria. | 7 / 9 / 53 ms. |
| Cierre administrativo global del realm | El proveedor quedó sin sesiones del usuario probado. Se observaron cero notificaciones y la cookie local siguió en `200`. | Sin `401` federado observado. |
| Desactivación de usuario | La cuenta sintética quedó inactiva en Keycloak. Durante la observación no llegó aviso y la cookie local siguió en `200`. | Sin `401` federado observado. |
| Revocación de access token | El endpoint de revocación respondió `200`. No llegó notificación y la sesión local siguió en `200`. | Sin `401` federado observado. |
| Expiración del SSO | El proveedor devolvió token inactivo por introspección con un límite sintético reducido. No llegó aviso y la sesión local siguió en `200`. | Sin `401` federado observado. |

Todas las entregas medidas quedaron por debajo del objetivo provisional de dos segundos. El ensayo no establece garantía de entrega, tiempo máximo en producción ni caracterización de cada versión de Keycloak. El criterio de la siguiente solicitud autenticada después de la revocación confirmada se verificó en cada cierre observado. [Configuración de cierre en Keycloak](https://www.keycloak.org/docs/latest/server_admin/index.html)

- **Express detenido.** Tras el cierre por SID, se volvió a abrir el listener y en la ventana de 2400 ms no se observaron reintentos. La sesión devolvió `200` y tenía **297.042 s** de vigencia restante medida en PostgreSQL. El cierre local o el vencimiento siguen siendo el respaldo si no llega el aviso.
- **PostgreSQL pausado.** Keycloak entregó una notificación sin commit local. Al recuperar PostgreSQL, la sesión devolvió `200`. El reenvío controlado del mismo token devolvió `200` y la siguiente consulta autenticada devolvió `401`. Además, una prueba real que bloqueó una fila comprobó el rollback del JTI y el reintento válido.
- **Keycloak detenido y reiniciado.** Un acceso local válido siguió en `200` y uno revocado siguió en `401`. El ingreso volvió a funcionar tras el reinicio.
- **JWKS indisponible y tokens inválidos.** El ensayo HTTP de fixture verificó `503` al fallar el JWKS, y ausencia de efectos para firmas, claims, algoritmo y formularios inválidos. Una prueba exploratoria mostró que el cacheo previo del flujo de ingreso puede rechazar inicialmente un ID token con clave recién rotada. La prueba concluyente de rotación de logout usó una sesión previa y verificó el nuevo firmante. La transición de claves para nuevos ingresos merece un ensayo operativo propio.

## Validaciones y archivos

| Validación | Candidato reproducido | Árbol principal |
| --- | --- | --- |
| Instalación | `npm ci --offline --no-audit` con el lockfile. | Dependencias del mismo lockfile. |
| Frontend | Lint, TypeScript y build correctos. 39 pruebas. | Lint, TypeScript y build correctos. 39 pruebas. |
| API | Lint, TypeScript y build correctos. 30 pruebas. | Lint, TypeScript y build correctos. 30 pruebas. |
| PostgreSQL real | 17 casos del runner, incluidos los 12 preexistentes y los nuevos escenarios de SID, subject, concurrencia, rollback, reintento y limpieza. | Mismo resultado. |
| Keycloak real | Siete escenarios de identidad ya existentes. Ejecución ampliada con 17 casos del runner, incluidos los casos contenedores. | Mismo resultado. |
| Auditoría | Cero vulnerabilidades reportadas. | Cero vulnerabilidades reportadas. |
| Git | Parche revisado con `git apply --check` desde la base exacta. | `git diff --check` y `git fsck --full --no-dangling` correctos. |

El punto de entrada compilado devolvió health y readiness `200`, inicio OIDC `302` y receptor `400` ante un formulario inválido. Se verificó la configuración efectiva de Keycloak tras reiniciarlo. Se detuvieron los servicios efímeros y Colima y se comprobó que el inventario de volúmenes se conservó. Se usó Node.js 26.13.1. La prueba PostgreSQL de concurrencia comprobó conexiones con IDs de backend distintos antes de ejecutar las operaciones concurrentes. La regresión mantuvo las 80 pruebas base y los siete escenarios previos con Keycloak real.

- **Código nuevo:** migración `202612090002_cierre_federado.js`, caso de uso `aplicacion/cierreFederado.ts`, adaptador HTTP `http/cierreFederado.ts` y validador `infraestructura/logoutToken.ts`.
- **Código modificado:** `app.ts`, `server.ts`, configuración y contratos del módulo Identidad, caso de uso de inicio y adaptadores OIDC y PostgreSQL.
- **Pruebas:** `cierreFederado.test.ts`, `cierreFederado.postgres.ts` y `cierreFederado.keycloak.ts`, más la ampliación de las suites OIDC, PostgreSQL y Keycloak existentes.
- **Configuración:** manifiesto API, lockfile, ejemplo de entorno, realm sintético y los dos Compose de Keycloak. Se actualizaron los manuales de identidad, amenazas, operación de Keycloak y PostgreSQL.
- **Gestión del proyecto:** se registró el cierre funcional de A.2 en los cuatro documentos de gestión y se mantuvo C pendiente.

## Candidato, riesgos y siguiente autorización

La copia exacta del candidato está en `/private/tmp/cbc-lab-32b.aEVHkF/candidato-final`. El parche reproducible está en `/private/tmp/cbc-lab-32b.aEVHkF/FASE_2_0_3_2_B.patch`. SHA-256 `6a6ff9bc875408ab79cf2e60d9ea3505059b90a3db566752c8eb73ed5bd5a562`. Para reproducirlo, extraer `git archive` de `502a10b805b17db91e88642d970b4ca9988c2ee0` en un directorio limpio, comprobar y aplicar el parche, instalar mediante `npm ci` y usar las instrucciones de entorno sintético. El parche separa el código funcional y los manuales de los documentos acumulados de gestión. La ruta del candidato y el ensayo de infraestructura son locales y temporales. [Ejecución y variables de pruebas](../backend/KEYCLOAK_LOCAL.md#piloto-de-cierre-federado)

Los riesgos restantes son la falta de entrega en eventos observados sin notificación, la ventana durante la indisponibilidad, la transición de claves para nuevos ingresos, el cuello de botella potencial del bloqueo por emisor y cliente y la retención oportunista en ámbitos sin tráfico. Quedan pendientes HTTPS en navegador, AMD64 nativo y pruebas de carga y despliegue. Para C se propone probar TLS con orígenes separados, cookie **Secure** y **HttpOnly**, SameSite, CSRF, revocación tras recarga y el alcance de la ventana durante indisponibilidad. C requiere autorización expresa. [Procedimiento HTTPS](FASE_2_0_3_2_A.md#procedimiento-propuesto-para-validar-https-en-navegador)

`main` conserva `502a10b`, trece commits por delante de la referencia de seguimiento local `origin/main`, con índice vacío. El código B está en el árbol de trabajo y separado del frontend preexistente. Se preservaron catálogo, renderer de borrador, archivos internos, respaldos y referencia de recuperación. La validación inicial se hizo sin commits ni publicación. La sección de corrección registra la consolidación posterior.

## Revisión previa a la corrección HTTP

**Resultado histórico.** La implementación original superó la regresión funcional. Su contrato de error bloqueó la consolidación en esa revisión. A.2 permaneció funcionalmente cerrada.

### Bloqueo reproducido

`rutaCierreFederado` delega los errores de formulario, token y persistencia al middleware común `manejarErrores`. Una petición de formulario sin `logout_token` y un token sintético rechazado devolvieron HTTP `400` con `application/problem+json` y el campo interno `codigo`, sin el campo OAuth `error`. Al simular indisponibilidad a la salida del caso de uso se obtuvo `503` con el mismo formato. Los tres casos conservaron `Cache-Control: no-store`.

OIDC Back-Channel Logout §2.8 exige HTTP `400` ante solicitud inválida o cierre fallido. Si se envía cuerpo, establece `application/json` con el campo OAuth `error`. El código cumple el rechazo y evita efectos para un token inválido, pero la representación observada no satisface el contrato acordado. El `503` para un fallo de persistencia se debe resolver en la misma revisión contractual, ya que el ensayo de Keycloak no demuestra que ese estado induzca reintentos. [Ruta HTTP](../../apps/api/src/identidad/http/cierreFederado.ts#L22) · [Middleware de errores](../../apps/api/src/problemas.ts#L47) · [OIDC Back-Channel Logout §2.8](https://openid.net/specs/openid-connect-backchannel-1_0.html#BCResponse)

**Acción requerida en ese momento.** Aislar el tratamiento de errores de la ruta y verificar código, cuerpo, tipo de contenido, límites, indisponibilidad, reintento y respuesta sin caché. La sección de corrección registra el resultado.

### Evidencia de controles

| Control | Código comprobado | Evidencia |
| --- | --- | --- |
| Firma, emisor, audiencia y algoritmo | `crearValidadorLogout` limita JWKS al origen del emisor configurado, bloquea redirecciones y verifica firma RS256, emisor exacto y audiencia exclusiva. | Fixture criptográfico rechaza firma y algoritmo incorrectos, servidor distinto, audiencia ajena y audiencia adicional. [Validador](../../apps/api/src/identidad/infraestructura/logoutToken.ts#L14) · [Pruebas HTTP y criptográficas](../../apps/api/test/cierreFederado.test.ts#L23) |
| Tiempo, claims y separación de flujos | Verifica `iat`, `exp`, edad y tolerancia, JTI, evento, SID o sujeto y ausencia de nonce. El adaptador de login conserva su validador independiente. | El fixture rechaza ventana vencida, emisión futura, expiración, JTI ausente o inválido, evento incorrecto y campos que confundirían los dos flujos. |
| SID, subject y sesiones previas | `crearSesion` correlaciona emisor, cliente, vínculo y SID comprobados. `revocarFederada` exige correspondencia de sujeto cuando llega junto al SID. El piloto requiere SID. El modo por sujeto es explícito y aplica un corte temporal. Las filas migradas con ámbito nulo quedan bajo expiración y revocación locales. | PostgreSQL real preserva sesiones de otro usuario, emisor, cliente y SID del mismo usuario. Prueba rechazo por sujeto discordante, preservación de sesiones posteriores al corte y selección por sujeto. Keycloak real comprobó el alcance por SID. [Persistencia](../../apps/api/src/identidad/infraestructura/postgres.ts#L47) · [Migración](../../apps/api/migraciones/202612090002_cierre_federado.js#L1) · [Pruebas PostgreSQL](../../apps/api/test/cierreFederado.postgres.ts#L47) |
| JTI, atomicidad y replay | `crearCierreFederado` registra el hash. `revocarFederada` inserta bajo unicidad por emisor y cliente y actualiza las sesiones en la misma transacción. | El mismo evento concurrente produce un aplicado y un duplicado. El replay del token emitido por Keycloak devuelve éxito sin restaurar la sesión. [Caso de uso](../../apps/api/src/identidad/aplicacion/cierreFederado.ts#L5) · [Transacción](../../apps/api/src/identidad/infraestructura/postgres.ts#L92) |
| Creación concurrente y sesiones revocadas | Ingreso y cierre adquieren el mismo bloqueo de ámbito. Ingreso consulta las marcas antes de insertar y `usarSesion` requiere `revocada_en IS NULL`. | El callback posterior a un cierre previo no crea sesión. La carrera no deja una sesión utilizable. Se comprobaron dos conexiones PostgreSQL distintas en el ensayo final. Cada escenario positivo de Keycloak repite la lectura después de que el repositorio confirma el commit y exige `401`. [Prueba concurrente](../../apps/api/test/cierreFederado.postgres.ts#L60) · [Consulta autenticada](../../apps/api/src/identidad/infraestructura/postgres.ts#L135) |
| JWKS y rotación | Caché de cinco minutos, recarga ante una clave desconocida después de la ventana de un segundo y rechazo ante fallo de JWKS. | Fixture con servidor JWKS indisponible y rotación simulada. Prueba Keycloak con firma nueva aplicada a una sesión previa. [Rotación real](../../apps/api/test/cierreFederado.keycloak.ts#L190) |
| Rollback y retención | `revocarFederada` retiene al menos 24 h y elimina hasta 100 registros vencidos por ámbito. Deduplicación, limpieza y efecto local comparten transacción. | PostgreSQL real provoca timeout tras registrar el JTI, comprueba rollback y reintenta. Otra prueba verifica la eliminación de un registro vencido. PostgreSQL pausado reproduce recepción sin commit y reenvío manual exitoso. [Rollback y retención](../../apps/api/test/cierreFederado.postgres.ts#L80) |

El fallo del contrato HTTP bloqueó esa revisión. Los riesgos de entrega, los eventos que no llegaron al receptor, las sesiones antiguas en transición y la ventana residual se pueden tratar como condiciones operativas posteriores si se mantiene el control local. Para un despliegue se requiere definir cómo coordinar bajas en ambos sistemas, probar TLS y cambios de clave de ingreso y medir de nuevo reintentos y latencia. Los reintentos automáticos no se observaron en la ventana ensayada de 2400 ms tras reabrir Express. La sesión permaneció autenticada durante esa observación. En la caída de PostgreSQL sólo se comprobó el reenvío manual después de recuperar la base.

### Matriz de los seis eventos solicitados

Los tiempos de esta tabla corresponden a las mediciones originales del candidato final. En casos sin recepción, el ensayo no instrumentó el interior de Keycloak para distinguir falta de emisión de fallo de entrega.

| Acción ejecutada | Emisión | Recepción en Express | Revocación PostgreSQL | Sesión local | Latencia al primer `401` y límite |
| --- | --- | --- | --- | --- | --- |
| Cierre individual mediante DELETE administrativo por SID | Confirmada por entrega | Sí, tres repeticiones | Confirmada, limitada al SID | `401`; una sesión independiente del mismo usuario siguió en `200` | 106, 53 y 54 ms |
| Cierre de todas las sesiones del usuario mediante POST de su cuenta | Confirmada por entrega | Sí | Confirmada para las sesiones observadas | Las dos sesiones observadas devolvieron `401` | 155 ms para la primera sesión sondeada |
| Cierre administrativo global del realm mediante POST | Sin emisión comprobable en el receptor | Cero; el proveedor reportó cero sesiones de la cuenta | No se observó una revocación federada | `200` | Sin `401` federado en la ventana de observación |
| Desactivación del usuario por administración | Sin emisión comprobable en el receptor | Cero; estado de cuenta inactivo confirmado | No se observó una revocación federada | `200` | Sin `401` federado observado |
| Revocación del access token con el endpoint de Keycloak | Sin emisión comprobable en el receptor | Cero; endpoint del proveedor respondió `200` | No se observó una revocación federada | `200` | Sin `401` federado observado |
| Expiración del SSO con límite de prueba reducido | Sin emisión comprobable en el receptor | Cero; introspección devolvió inactivo | No se observó una revocación federada | `200` | Sin `401` federado observado |

Dos comprobaciones positivas adicionales fueron el cierre iniciado por el usuario con una demora inducida de 120 ms (**158 ms**) y el cierre firmado tras rotar la clave (**53 ms**). La línea base de **299.979 s** corresponde a una repetición con sondeo de 1000 ms, medida desde la acción administrativa hasta el primer `401`, sin receptor federado. Los **53–158 ms** corresponden a seis observaciones positivas del candidato con sondeo de 50 ms, desde la acción en Keycloak hasta detectar el primer `401`. Los intervalos individuales acción a recepción y recepción a commit figuran en la tabla de latencia anterior. Son medidas del ensayo local, con resolución limitada por el sondeo.

### Inventario de pruebas nuevas y ampliadas

| Suite | Inventario exacto y cobertura |
| --- | --- |
| API HTTP y criptografía | **1 caso nuevo** en `cierreFederado.test.ts`, con múltiples aserciones sobre token válido, forma del cuerpo, parámetros duplicados, tamaño, separación del parser, firma, emisor, audiencia, algoritmo, claims, tiempo, políticas SID y sujeto, rotación e indisponibilidad de JWKS. `oidc.test.ts` actualiza la aserción del contrato devuelto por el inicio verificado. |
| PostgreSQL real | **4 subescenarios nuevos y 1 caso contenedor** en `cierreFederado.postgres.ts`: aislamiento por SID, replay concurrente y cierre antes del callback, rollback después del JTI y reintento, y alcance por sujeto más retención. `postgres.integracion.ts` incorpora el registro de la cuarta migración, su reaplicación idempotente y un pool de hasta cuatro conexiones para las pruebas de cierre. |
| Keycloak real | **7 escenarios previos** de identidad y sesión, más **8 escenarios federados**: cierre individual y aislamiento, cierre de usuario y de realm, cierre iniciado por usuario con replay, baja y revocación de access token, Express detenido, expiración SSO, rotación real y caída y recuperación de PostgreSQL y Keycloak. El runner ampliado suma **17 casos** al incluir los dos contenedores. Con la extensión deshabilitada suma 8, incluidos los siete previos y su contenedor. |

Los dos archivos PostgreSQL solicitados se compararon byte por byte entre el árbol principal, el candidato final y una nueva reproducción del parche. La versión verificada crea un pool independiente para cierres y comprueba dos IDs de backend PostgreSQL distintos antes del ensayo concurrente. No se sustituyeron por las versiones anteriores del candidato.

### Regresión de revisión y estado Git

La regresión se repitió sobre los 28 archivos exactos del candidato y sobre el árbol principal. En ambos pasaron lint, TypeScript, ambos builds, **39 pruebas frontend**, **30 API**, **17 casos PostgreSQL** y **17 casos de Keycloak** en el runner ampliado. Las dos auditorías informaron cero vulnerabilidades. También pasaron `git diff --check` y `git fsck --full --no-dangling`. La prueba HTTP adicional del receptor compilado reprodujo el bloqueo de formato y se mantiene diferenciada de la regresión.

En esta repetición, el candidato registró seis primeros `401` a **109, 53, 52, 51, 158 y 54 ms**. El árbol principal registró **109, 53, 54, 155, 160 y 53 ms**, en el mismo orden de escenarios. El sondeo fue de 50 ms y cada caso confirmó otra respuesta `401` después del commit de revocación. Los servicios efímeros y Colima quedaron detenidos. El inventario de volúmenes coincidió antes y después.

Se verificó el SHA-256 del parche registrado arriba y se reconstruyó desde `502a10b805b17db91e88642d970b4ca9988c2ee0` con `git archive` y `git apply --check`. Las 28 rutas coincidieron con el candidato original y el árbol. Se verificaron la identidad noreply, el índice vacío, la referencia de recuperación y la presencia y cabecera cifrada del respaldo. Se contaron 28 archivos internos excluidos. El catálogo, las rutas explícitas, `findModuleById`, el renderer y los demás cambios preexistentes quedaron fuera del índice.

En esa revisión no se creó commit por el bloqueo HTTP. La publicación remota continuó bloqueada y C quedó pendiente de autorización.

## Corrección del contrato HTTP y consolidación

### Requisitos normativos y respuesta definitiva

| Fuerza | Requisito aplicado |
| --- | --- |
| MUST | §2.5 exige POST de formulario con `logout_token` e ignorar parámetros ajenos. §2.6 exige comprobar el token y rechazar la validación fallida con `400`. §2.7 considera exitoso un cierre válido de una sesión ya cerrada. §2.8 exige `200` en éxito y `400` si la petición es inválida o el cierre falla. Si el error lleva cuerpo, se entrega JSON con el campo OAuth obligatorio `error`. |
| SHOULD | §2.8 recomienda `Cache-Control: no-store`. Se aplica a las respuestas de la ruta, incluidas las originadas por el parser. |
| MAY | El error puede incluir cuerpo y `error_description`. El receptor elige `{"error":"invalid_request"}` para petición o token inválidos y un cuerpo vacío para fallos internos. Prescinde de descripciones que revelen información operativa. |

El contenido superior a 8192 bytes, codificación indebida, tipo incorrecto, token ausente, JWT malformado, duplicación del parámetro y errores del parser alcanzan el manejador local y devuelven `400` OAuth. Los rechazos de transporte anteriores a Express, por ejemplo una conexión cerrada o un mensaje HTTP que Node no pueda procesar, quedan fuera del contrato del receptor. El punto de readiness conserva su `503` cuando PostgreSQL no está disponible. [OIDC Back-Channel Logout §§2.5–2.8](https://openid.net/specs/openid-connect-backchannel-1_0.html#BCRequest) · [RFC 6749 §5.2](https://www.rfc-editor.org/rfc/rfc6749#section-5.2)

El nuevo diagnóstico estructurado registra únicamente ID de correlación y categoría. Distingue solicitud, token, JWKS, conectividad, PostgreSQL indisponible, transacción, persistencia e imprevistos. No serializa mensajes del controlador PostgreSQL, consultas ni valores OIDC. El cambio deja intacto el manejador global de Express. No cambia el orden transaccional ni los controles de autenticidad, SID, replay, aislamiento y vencimiento.

### Validación de la corrección

| Comprobación | Candidato corregido | Árbol principal |
| --- | --- | --- |
| Lint, TypeScript y builds frontend/API | Correctos | Correctos |
| Pruebas frontend y API | 39 y 31 | 39 y 31 |
| PostgreSQL real | 17 casos | 17 casos |
| Keycloak real, Linux ARM64 | 17 casos en el runner ampliado | 17 casos en el runner ampliado |
| `npm audit` | Cero vulnerabilidades reportadas | Cero vulnerabilidades reportadas |

La suite HTTP amplió las aserciones de autenticidad y parser para comprobar JSON exacto, tipo de contenido, ausencia de detalles, no-store y respuesta vacía para fallos internos. La nueva prueba verifica diagnósticos diferenciados y recuperación del mismo evento. PostgreSQL real verificó que un cierre válido sobre una sesión ya revocada conserva la revocación y que el fallo durante la actualización revierte el registro deduplicado. El smoke de la API compilada confirmó `400`, `application/json`, el campo OAuth `error` y ausencia del código interno.

Keycloak recibió respuestas `200` en los cierres aplicados, incluidos SID y rotación, y `400` en el intento durante la pausa de PostgreSQL. Readiness respondió `503` durante la pausa y volvió a `200` al recuperar la base. Durante 2.4 s tras la recuperación se observaron cero reintentos automáticos, igual que en el ensayo previo con `503`. El reenvío controlado del mismo token devolvió `200` y la cookie pasó a `401`, lo que demuestra que el fallo no había consumido el JTI. Con Express detenido se observó nuevamente ausencia de reintentos y el vencimiento se verificó con un límite acortado sólo en la fila sintética. Los refresh tokens continuaron deshabilitados.

Con sondeo de 50 ms, el candidato observó seis rechazos a **107, 54, 53, 104, 158 y 53 ms**. El árbol principal observó **105, 53, 53, 52, 161 y 53 ms**. La última muestra de 161 ms incluyó la misma demora inducida de 120 ms del cierre por navegador. La diferencia respecto de los 53–158 ms previos está dentro del intervalo de sondeo. En todos los casos, el siguiente acceso posterior al commit de revocación devolvió `401`. Los servicios efímeros se detuvieron y el inventario de volúmenes se conservó.

### Reproducción y estado final

El candidato funcional exacto se reconstruyó desde `502a10b805b17db91e88642d970b4ca9988c2ee0` mediante `git archive`, el [parche corregido](/private/tmp/cbc-lab-32b-http.mRERJt/FASE_2_0_3_2_B_HTTP.patch) y `npm ci --offline --no-audit`. El candidato está en `/private/tmp/cbc-lab-32b-http.mRERJt/candidato-verificable`. SHA-256 del parche `d2556dfbbb714c48b6eac2aafc061c0a23c36b708f2b17a0939f611cb5a70d8f`. Las 29 rutas del parche coinciden con el contenido validado. El informe se revisó por separado y se añadió a las rutas autorizadas para consolidación.

Se comprobó Git noreply, integridad del repositorio, conservación de la referencia de recuperación, presencia del respaldo cifrado y exclusiones de los 28 archivos internos. La consolidación de B abarca código, pruebas, configuración, manuales asociados y este informe. La referencia del commit se registra en los [documentos de gestión](../CURRENT_TASK.md). Los cambios acumulados de gestión permanecen fuera del commit, al igual que el catálogo, los borradores, los archivos internos y los informes privados. A.2 permanece funcionalmente cerrada. La publicación y el inicio de C requieren autorización.

# Identidad y sesiones

**Estado** Contrato efectivo en el piloto sintético validado en Linux ARM64 hasta la Fase D. Keycloak es la dirección condicionada adoptada para este piloto. Auth0 sigue como alternativa de diseño. [Evaluación de proveedores](PROVEEDORES_DE_IDENTIDAD.md) · [Informe de cierre](../reports/FASE_2_0_3_2_D.md)

## Responsabilidades y límites

```mermaid
flowchart LR
    WEB["Navegador web"] --> HTTP["HTTP Express / identidad"]
    WEB --> IDP["Proveedor OIDC"]
    HTTP --> AP["Casos de autenticación"]
    AP --> PUERTOS["Puertos de proveedor, vínculos y sesiones"]
    AD["Adaptador OIDC"] -. implementa .-> PUERTOS
    AD --> IDP
    PG["PostgreSQL de CBC-LAB"] -. implementa .-> PUERTOS
    AP --> US["Consulta del core de usuarios"]
    HTTP --> CTX["Contexto autenticado del servidor"]
    CTX -. insumo futuro .-> POL["Autorización 2.0.4"]
    AP -. eventos futuros .-> AUD["Auditoría 2.0.5"]
```

| Componente | Responsabilidad |
| --- | --- |
| Proveedor | Verifica las credenciales sintéticas y emite identidad federada. Usa su propia base y rol. El piloto carece de política institucional de MFA, recuperación, alta y baja. Una caída puede impedir iniciar un ingreso nuevo. |
| Adaptador OIDC | Descubrimiento desde un emisor configurado y permitido, interacción por TLS, intercambio de código y validación protocolaria. Valida emisor exacto, firma con claves del emisor, audiencia, expiración, `nonce` y `azp` cuando corresponda. Devuelve una identidad normalizada. Los datos de JWT y los SDK quedan en el adaptador. |
| Aplicación de identidad | Consume la transacción de inicio, resuelve un vínculo autorizado, verifica el estado interno y crea o invalida una sesión propia. Conserva la independencia del core organizacional. |
| Middleware Express | Resuelve la sesión desde la cookie del servidor, comprueba vigencia y expone a los ejecutores el UUID autenticado y el contexto mínimo. Ignora IDs de actor declarados en el cuerpo, parámetros o cabeceras de negocio. |
| Core organizacional | Conserva usuario, UUID, estado administrativo y relaciones con laboratorios. Sus entidades continúan independientes de autenticación, Express y del proveedor. |
| Autorización y auditoría | Autorización 2.0.4 decidirá recursos, acciones, sede y política. Auditoría 2.0.5 conservará eventos de negocio. El diseño de autenticación prevé diagnóstico técnico mínimo y excluye códigos OIDC, cookies, tokens, credenciales y PII de respuestas y logs. |

### Contexto autenticado efectivo

| Atributo o control | Dónde existe y qué garantiza |
| --- | --- |
| UUID interno `usuarioId` | PostgreSQL lo resuelve desde la sesión y el core organizacional. `exigirAutenticacion` lo coloca en `res.locals.actor` junto con `nombre`. Es la identidad estable para casos de negocio. |
| `nombre` | Atributo de presentación leído del usuario interno. Se incluye en `GET actual` y puede cambiar. Correo, nombre, SID y subject quedan fuera de la identificación principal de negocio. |
| `csrf` | Control de la sesión que se coloca en `res.locals.csrf` y se entrega con `GET actual`. Su valor queda fuera de los futuros contratos de autorización y auditoría. |
| Sesión y estado del actor | El servidor verifica presencia y forma de cookie, expiración, revocación, generaciones y estado activo del usuario y vínculo en cada autenticación. Un resultado exitoso prueba esas condiciones al resolver la solicitud. El contrato no entrega un atributo de estado, la huella, el vencimiento ni la cookie como dato de negocio. |
| Identidad externa, emisor y correlación OIDC | `(iss, sub)` resuelve el vínculo. SID, cliente y emisor quedan en adaptadores y persistencia para revocación. Tokens de proveedor, estado de sesión y referencias federadas quedan fuera del JSON público. |
| Momento de autenticación | El adaptador usa `iat` del ID token y la base conserva el momento de creación local. El corte federado toma el menor de `iat` y la creación del prelogin. Estos tiempos tienen semánticas distintas de `auth_time`, que no se exige ni se entrega como garantía de reautenticación reciente. |
| Autorización y auditoría | El contexto carece de roles, permisos, grupos y laboratorios autorizados. Auditoría futura tomará UUID, acción, recurso, laboratorio resuelto, tiempo y correlación del servidor. Los registros técnicos actuales no forman un historial de negocio. |

El frontend operativo mantiene su contexto demostrativo. La página de validación de C se limita al banco; el único consumidor protegido existente de este middleware es `GET actual`. [Modelo organizacional](ORGANIZACION.md) · [Frontera futura](SEGURIDAD_Y_AUDITORIA.md#contrato-de-integración-propuesto-para-204)

## Modelo conceptual de identidad

| Concepto | Datos mínimos y relaciones |
| --- | --- |
| Usuario interno | El UUID actual permanece estable. El estado `activo/inactivo` pertenece al core. Puede tener cero o varios vínculos históricos y cero o más asignaciones organizacionales. |
| Proveedor | Identidad técnica local del proveedor y `issuer` exacto y permitido por entorno. Mantener configuración de clientes y credenciales fuera del modelo de usuario. |
| Identidad autenticada vinculada | Par único `(issuer, subject)` obtenido de un ID token validado. Cada par resuelve un único UUID interno. Conservar estado del vínculo y fechas de activación y revocación. Los vínculos revocados no se reasignan de forma automática. |
| Sesión | Referencia interna opaca, usuario, vínculo que la originó, instante de autenticación, vigencia absoluta e inactividad y estado de revocación. `sid` del proveedor, si está presente y verificado, sirve para correlacionar cierre federado, sin sustituir la sesión local. |
| Asignación | Relación existente entre usuario y laboratorio. Puede permanecer después de una desactivación. Se consultará mediante su propio contrato al evaluar permisos. |

La primera vinculación requiere alta controlada, con verificación de identidad institucional y prueba de control de la cuenta OIDC. Un inicio válido sin vínculo devuelve error público genérico y carece de acceso. El correo y el nombre son atributos mutables y no sirven para vincular automáticamente ni identificar el historial. Los identificadores `sub` pueden ser distintos entre emisores, realms y, con sujetos pairwise, entre clientes. La unicidad del par se aplica al ámbito de la instancia de CBC-LAB. [OIDC Core, identificadores de sujeto](https://openid.net/specs/openid-connect-core-1_0.html#SubjectIDTypes)

**Migración o reemplazo de proveedor.** Registrar el nuevo emisor validado y activar vínculos preaprobados por UUID mediante prueba de identidad y control del nuevo acceso. Ensayar cohortes sintéticas, conflictos de par y reversión. Durante la transición aceptar solo emisores y clientes permitidos con vigencias explícitas. Retirar vínculos, revocar sesiones del emisor anterior y solicitar reinscripción de MFA o recuperación cuando no sea portable. Preservar el UUID y las referencias de negocio. No copiar credenciales por defecto. [Portabilidad por proveedor](PROVEEDORES_DE_IDENTIDAD.md#licenciamiento-costos-y-continuidad)

**Desactivación.** Denegar nuevas sesiones e impedir el siguiente acceso autenticado tras confirmar la baja interna o revocación del vínculo. Para ello comprobar el estado vigente en cada solicitud autenticada y hacer revocable la sesión. La reactivación requiere volver a autenticar y no restaura sesiones revocadas. La migración incorpora generaciones que avanzan con cada cambio de estado del usuario o vínculo. La creación condiciona la escritura a las generaciones observadas. El uso comprueba las generaciones vigentes y el estado administrativo. Una operación que ya estaba en curso requiere revisar su frontera transaccional en las fases que expongan operaciones. La baja en el proveedor es una acción separada, que debe propagarse por el canal acordado o conciliarse operativamente.

## Sesión web y cliente móvil futuro

El escritorio web usa un cliente OIDC confidencial en el backend y un origen HTTPS común para interfaz y API. El navegador navega hasta el proveedor y recibe solamente una cookie opaca de CBC-LAB al volver. El backend inicia **Authorization Code con PKCE S256**, guarda `state`, `nonce` y el verificador en una transacción efímera de un solo uso ligada al navegador, y canjea el código con la biblioteca. En el callback valida el contexto, resuelve el vínculo y regenera el identificador de sesión. Mantener respuestas del flujo con `Cache-Control: no-store`, `Referrer-Policy: no-referrer` y salida hacia una ruta local fija o permitida. [OIDC Core](https://openid.net/specs/openid-connect-core-1_0.html) · [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html)

| Mecanismo | Configuración del piloto |
| --- | --- |
| Sesión del lado servidor | PostgreSQL guarda el SHA-256 del identificador aleatorio de 256 bits, vínculo, actor, generaciones, límites, estado de revocación y el token sincronizador CSRF. El navegador presenta el identificador opaco. |
| Cookie segura | Para HTTPS, `__Host-cbc_sesion` y `__Host-cbc_prelogin`, con `Secure`, `HttpOnly`, `Path=/`, sin `Domain` y `SameSite=Lax`. HTTP exige habilitación explícita y loopback. Sus cookies sin prefijo restringen Path a `/api/v1/identidad`. El callback es una navegación GET. |
| CSRF y CORS | Para mutaciones autenticadas usar token sincronizador y verificar `Origin`, exacto. Si falta el origen se rechaza la mutación. `SameSite` complementa el control. El callback OIDC aplica el `state` de un solo uso. Mantener CORS cerrado para el origen común. Si luego se requiere otro origen, aprobar lista exacta y credenciales explícitas, sin comodines. |
| Expiración y rotación | Prelogin de 5 minutos y sesión con 30 minutos de inactividad y 8 horas de máximo absoluto por configuración. El límite efectivo es el menor entre el máximo local y `exp` del ID token validado. La actividad solo extiende la inactividad. El callback crea un identificador nuevo y revoca el anterior en una transacción. Al vencer, se requiere un nuevo flujo. |
| ID token y access token | El ID token prueba autenticación al cliente OIDC. El access token sirve para la audiencia del recurso autorizado. Ninguno se usa como cookie o bearer del frontend web en 2.0.3.1. El backend descarta tokens del proveedor tras resolver el inicio cuando no requiere llamadas posteriores. |
| Refresh token | Sin renovación OAuth automática en el piloto ni solicitud de `offline_access`. El cliente de Keycloak fija `use.refresh.tokens=false`. El backend no persiste tokens de proveedor. Cualquier cambio requiere autorización expresa. |
| Logout | Invalidar la sesión local de forma durable y limpiar la cookie. El SSO del proveedor tiene su propio ciclo. El Back-Channel Logout recibido desde Keycloak existe. La salida local no inicia RP-Initiated Logout. |
| Reautenticación | Exigir una prueba nueva tras eventos de riesgo o recuperación y antes de acciones de sensibilidad definida en fases posteriores. Validar antigüedad real mediante `max_age` y `auth_time` cuando se configure. La renovación local de actividad no reemplaza ese paso. |
| App móvil futura | Cliente público independiente y navegador del sistema con Code + PKCE. Preferir enlaces verificados cuando estén disponibles. Si el caso requiere access y refresh tokens, usar almacenamiento seguro de plataforma, acceso de vida corta, rotación o tokens ligados al cliente mediante prueba de posesión cuando aplique, y revocación comprobada. Mantener audiencia y credenciales de cliente separadas del flujo web. |
| Portal médico futuro | Cliente y audiencia independientes. Elegir directorio o realm según gobierno, alta, recuperación y segregación aprobados. Ninguna identidad externa recibe acceso interno por el hecho de autenticar. |

Para el navegador se evita persistir tokens sensibles en `localStorage`. Usar gestor de secretos para credenciales OIDC, claves de sesión y, si aplica, correo del proveedor. Restringir roles de base, cifrar transporte y respaldos y asegurar la rotación. Delegar generación y verificación criptográfica a bibliotecas mantenidas. La sesión local y el IdP pueden requerir acciones distintas de revocación. Un cierre exitoso en CBC-LAB garantiza el estado local solicitado, incluso cuando el IdP está caído. [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) · [OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) · [RFC 8252](https://www.rfc-editor.org/rfc/rfc8252.html) · [OIDC Logout RP](https://openid.net/specs/openid-connect-rpinitiated-1_0.html) · [OIDC Back-Channel Logout](https://openid.net/specs/openid-connect-backchannel-1_0.html)

## Contratos HTTP vigentes

Los endpoints de CBC-LAB comparten el prefijo `/api/v1/identidad`. Express aplica `Cache-Control: no-store`, `X-Request-Id`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` y CSP restrictiva. CORS carece de habilitación entre orígenes. Autorización, token, discovery y JWKS pertenecen al proveedor y se resuelven mediante OIDC.

| Método y ruta | Entradas y comprobaciones | Éxito y estado persistente | Errores y límites |
| --- | --- | --- | --- |
| `GET /inicio` | Sin sesión previa ni CSRF. Inicia Authorization Code sin destino recibido del cliente. | `302` con `Location` del proveedor, PKCE S256 y cookie prelogin. Guarda hashes de navegador y state, nonce, verificador y vigencia temporal. | `503` ante dependencia indisponible. `HEAD` devuelve `405`, `Allow: GET`. |
| `GET /retorno` | URI registrada, cookie prelogin, state y código válidos. A lo sumo un parámetro `iss`. Comprueba nonce y PKCE en el canje. La cookie anterior es opcional para rotación. | `303` al destino local fijo, limpia prelogin y emite cookie nueva. Consume el prelogin antes del canje. Crea sesión y marca la anterior como revocada en una transacción. | `400` para retorno inválido, expirado, reusado o sin vínculo activo. `503` para errores de dependencia previstos. `HEAD` devuelve `405` y `Allow: GET`. |
| `GET /actual` | Cookie de sesión opaca vigente y actor y vínculo activos. Lectura sin CSRF. | `200` con `{ usuarioId, nombre, csrf }`. Extiende el plazo de inactividad hasta el límite absoluto. | `401` si falta una sesión válida. `503` si falla la comprobación en PostgreSQL. |
| `POST /salida` | `Origin` exacto obligatorio y `X-CSRF-Token` válido cuando existe una sesión vigente que revocar. Sin cuerpo necesario. | `204` idempotente para sesión ausente o ya inválida con origen válido. Revoca la vigente y elimina las cookies. `X-CBC-Post-Logout` contiene destino fijo. SSO de Keycloak independiente. | `403` si el origen no coincide o el CSRF de una sesión vigente es incorrecto. `503` si falla la revocación durable. |
| `POST /backchannel-logout` | Habilitado por modo federado. Formulario UTF-8 sin compresión, hasta 8192 bytes, un solo `logout_token`. Prueba de emisor por firma y claims. La cookie y el CSRF del navegador quedan fuera de este flujo. | `200` sin cuerpo tras completar la operación o reconocer un duplicado válido. Confirma juntos el evento y la revocación cuando corresponde. | `400` con `{"error":"invalid_request"}` para solicitud o JWT inválidos, incluido método no permitido. `400` sin cuerpo para fallos internos, aunque readiness indique `503`. |

Los errores ordinarios de identidad usan `application/problem+json` y correlación. El receptor federado conserva su contrato OAuth. El `401` de `actual` indica que no se pudo establecer un actor autenticado. El `403` actual corresponde a protección de salida por origen o CSRF. El futuro `403` de negocio corresponderá a un actor autenticado al que la política deniega una acción. No se exponen todavía recursos de negocio con ese contrato. `GET /api/v1/health` mide liveness y `GET /api/v1/ready` mide PostgreSQL, con `503` cuando falla esa conexión. Readiness no certifica la disponibilidad de Keycloak. [Informe de B](../reports/FASE_2_0_3_2_B.md)

## Persistencia y configuración local

- `202612090001_identidad.js` añade las tablas `identidad_vinculos`, `identidad_prelogin` e `identidad_sesiones` y la generación del usuario. El vínculo tiene unicidad de emisor y sujeto, referencia al UUID y fechas del servidor. La sesión conserva su FK conjunta al vínculo y al usuario. El rol `cbc_app` puede consultar vínculos y no puede aprovisionarlos ni modificarlos.
- El prelogin guarda durante cinco minutos por defecto el hash de la cookie de navegador y del state, más nonce y verificador PKCE. Un `DELETE ... RETURNING` atómico dispone del prelogin solo si coinciden ambos hashes y sigue vigente. Buscar estado desde otro navegador deja intacta la transacción original. El inicio limpia prelogins caducados por lotes acotados. Un callback que ha resuelto un vínculo activo intenta depurar hasta 100 sesiones expiradas por plazo absoluto o inactividad, o revocadas desde hace un día, antes de crear la sesión. La retención y la limpieza programada para entornos de tráfico real quedan pendientes.
- En la API, declara todo el bloque `CBC_OIDC_*` de [la plantilla](../../apps/api/.env.example) para el perfil correspondiente. El origen incluye `/` final y el callback debe coincidir exactamente. El emisor y el origen de aplicación HTTPS usan nombres de host distintos. Configura TLS antes de arrancar en un origen no local. El servidor Express mantiene su escucha de loopback y la configuración HTTP explícita es para el piloto.
- Ejecuta las migraciones del core con el rol migrador. Para un usuario interno sintético activo ya creado con nombre que empieza por `Usuario sintético`, un operador puede ejecutar `node apps/api/scripts/vincular-identidad-sintetica.ts UUID_USUARIO UUID_SUJETO` con las variables del migrador. El operador debe comprobar el sujeto mediante el realm sintético antes de vincularlo. El script solo admite los emisores locales del manual y los conflictos se rechazan. La API jamás consulta la base de Keycloak. [Manual PostgreSQL](POSTGRESQL.md) · [Keycloak local](KEYCLOAK_LOCAL.md)
- Se fijó `openid-client@6.9.1` para Node.js 24 y TypeScript ESM. El adaptador verifica firma mediante las comprobaciones de no repudio de la biblioteca y permite RS256. Descubrimiento, token y JWKS se limitan al origen exacto del issuer, con destinos validados, tiempos máximos y redirecciones HTTP deshabilitadas. La rotación depende del manejo de JWKS de la biblioteca. Ante indisponibilidad comprobada se deniega la operación correspondiente. [Biblioteca](https://www.npmjs.com/package/openid-client/v/6.9.1) · [Verificación de firma](https://github.com/panva/openid-client/blob/v6.9.1/docs/functions/enableNonRepudiationChecks.md)

### Expiración y revocación

La expiración local es automática en PostgreSQL y el middleware combina límite absoluto, inactividad, estado y generación. Logout revoca la sesión concreta y borra cookies, con el SSO del proveedor independiente. Dar de baja el usuario o desactivar el vínculo corta las sesiones locales sin restaurarlas al reactivar. La entrega de Back-Channel Logout permite revocar una sesión del proveedor en CBC-LAB. Para eventos sin aviso efectivo, se mantiene la expiración local acotada por la vigencia del ID token inicial. Una operación ya iniciada exige revisión propia cuando se incorporen operaciones de negocio.

## Cierre federado servidor a servidor

El piloto de 2.0.3.2-B agrega `POST /api/v1/identidad/backchannel-logout`. La ruta está activa si se establece `CBC_OIDC_BACKCHANNEL=sid` o `sid_o_sujeto`. Recibe un único parámetro `logout_token` en `application/x-www-form-urlencoded` con un máximo de 8192 bytes y sin compresión. Valida el JWT antes de invocar el repositorio. Devuelve `200` tras confirmar la revocación o reconocer un duplicado válido. Ante una solicitud o token inválido devuelve `400` con `application/json` y `{"error":"invalid_request"}`, incluso si el propio parser rechaza el formato o el tamaño. Si no puede ejecutar el cierre, devuelve `400` sin cuerpo. Todas las respuestas de la ruta usan `Cache-Control: no-store`. Los diagnósticos del servidor distinguen fallos de JWKS, conectividad, disponibilidad, transacción, persistencia y fallos inesperados. La autenticación del receptor proviene de la firma y de los claims de ese flujo. El cierre local del navegador conserva su mecanismo CSRF.

El adaptador se apoya en `jose 6.3.1` para validar RS256 con JWKS del emisor configurado, con redirecciones deshabilitadas, audiencia exclusiva del cliente, `iat`, `exp`, `jti`, evento específico y ausencia de `nonce`. Acepta eventos de hasta 120 segundos de antigüedad, con cinco segundos de tolerancia. La caché JWKS dura hasta cinco minutos y un identificador de clave desconocido permite una recarga tras un segundo. El ID token de inicio conserva su validación independiente en `openid-client`. [OIDC Back-Channel Logout](https://openid.net/specs/openid-connect-backchannel-1_0.html) · [JWKS remoto de jose](https://github.com/panva/jose/blob/v6.3.1/docs/jwks/remote/functions/createRemoteJWKSet.md)

En modo `sid`, el piloto exige un SID y revoca solo el ámbito `(emisor, cliente, sid)`. Si llega además `sub`, se comprueba su correspondencia con el vínculo. El modo explícito `sid_o_sujeto` admite un evento sin SID para el sujeto vinculado al mismo emisor y cliente y limita el efecto a los ingresos anteriores o simultáneos al corte de emisión. Las sesiones antiguas sin ámbito federado conservan los controles locales hasta vencer. No se infieren sus identificadores.

La migración `202612090002_cierre_federado.js` añade el alcance a las nuevas sesiones y una tabla de eventos con el hash del JTI. PostgreSQL comparte un bloqueo asesor transaccional por emisor y cliente entre el ingreso y la revocación. La deduplicación y la marca local de revocación se confirman juntas. El registro del cierre también impide que un callback demorado vuelva a crear una sesión para el ámbito ya revocado. Las marcas se retienen al menos 24 horas y se limpian por lotes de hasta 100 al procesar notificaciones del mismo ámbito. Nunca se guarda el Logout Token completo. [Persistencia](POSTGRESQL.md) · [Informe de verificación](../reports/FASE_2_0_3_2_B.md)

## Validación HTTPS de la Fase C

El banco local de Chromium reúne la interfaz sintética y Express bajo un origen HTTPS y separa Keycloak en otro origen. Keycloak valida la CA y el nombre del receptor dedicado antes de enviar una notificación. La transacción de revocación se confirma únicamente al recibir y procesar un aviso válido. La baja administrativa en CBC-LAB y la expiración local siguen siendo controles independientes de la entrega del proveedor. El banco también verifica persistencia del cliente, claves y configuración federada al reiniciar Keycloak conservando PostgreSQL. [Informe](../reports/FASE_2_0_3_2_C.md) · [Procedimiento](../../infrastructure/https-validacion/README.md)

## Política efectiva de tiempos y retención

| Parámetro | Valor efectivo y alcance |
| --- | --- |
| Prelogin | 300 s por defecto, configurable entre 30 y 600 s. Se consume una vez, vinculado a state y navegador. |
| Límite absoluto local | 28.800 s por defecto, configurable entre 60 y 28.800 s. PostgreSQL fija `expira_en = min(exp del ID token, hora de creación local + límite absoluto)`. |
| Inactividad | 1.800 s por defecto o el límite absoluto si es menor. Configurable entre 30 s y el absoluto. Cada uso válido actualiza la inactividad sin superar `expira_en`. |
| ID token inicial | Su `exp` limita la sesión local aunque la cookie se haya emitido con el máximo absoluto configurado. Se midieron 300 s entre emisión y expiración de un ID token verificado del realm sintético en D. [Evidencia](../reports/FASE_2_0_3_2_D.md#tls-sesiones-y-revisión-de-confidencialidad) |
| Validación del ID token | Firma RS256 y claims de OIDC. `iat` admite hasta 30 s de adelanto y se rechaza si es anterior a la ventana del prelogin más 30 s. Se exige `exp > ahora` y `exp > iat`. El timeout configurado del transporte es 5 s por defecto, entre 1 y 15 s. |
| Logout Token | Antigüedad máxima de 120 s, tolerancia de reloj de 5 s y `exp > iat`. JWKS remoto con caché máxima de 300 s y espera mínima de 1 s entre intentos de actualización por clave desconocida. |
| Rotación y baja | Identificador aleatorio nuevo por ingreso. La sesión anterior presentada se revoca en la transacción. Logout local y recepción federada marcan revocación. La baja interna o del vínculo incrementa su generación e impide reutilizar sesiones aunque se reactiven. |
| Limpieza | El inicio elimina hasta 100 prelogins vencidos. El callback intenta eliminar hasta 100 sesiones inelegibles, con `SKIP LOCKED`. El cierre federado elimina hasta 100 marcas de más de 24 h del mismo emisor y cliente. Es limpieza oportunista. No existe garantía de eliminación al instante ni job periódico. |
| Refresh y retención institucional | Cliente sin refresh tokens. Los vínculos y registros organizacionales mantienen su propio ciclo. Los plazos operativos, borrado verificable y backups requieren decisión institucional. |

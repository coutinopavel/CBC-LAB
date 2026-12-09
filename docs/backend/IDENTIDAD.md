# Arquitectura propuesta de identidad y sesiones

**Estado** Diseño aprobado de la Fase 2.0.3.0. Se seleccionó Keycloak con OIDC como dirección principal condicionada y Auth0 como respaldo. La Fase 2.0.3.1-A cubre la infraestructura local. La implementación en Express requiere autorización de 2.0.3.1-B. [Evaluación de proveedores](PROVEEDORES_DE_IDENTIDAD.md) · [Infraestructura local](KEYCLOAK_LOCAL.md)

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

| Componente | Responsabilidad propuesta |
| --- | --- |
| Proveedor | Verifica credenciales y autenticadores, ejecuta MFA y recuperación y emite la identidad federada. Keycloak tendría base, rol, respaldo y secretos separados de CBC-LAB. Una falla del IdP puede impedir iniciar o renovar una autenticación. |
| Adaptador OIDC | Descubrimiento desde un emisor configurado y permitido, interacción por TLS, intercambio de código y validación protocolaria. Valida emisor exacto, firma con claves del emisor, audiencia, expiración, `nonce` y `azp` cuando corresponda. Devuelve una identidad normalizada. Los datos de JWT y los SDK quedan en el adaptador. |
| Aplicación de identidad | Consume la transacción de inicio, resuelve un vínculo autorizado, verifica el estado interno y crea o invalida una sesión propia. Conserva la independencia del core organizacional. |
| Middleware Express | Resuelve la sesión desde la cookie del servidor, comprueba vigencia y expone a los ejecutores el UUID autenticado y el contexto mínimo. Ignora IDs de actor declarados en el cuerpo, parámetros o cabeceras de negocio. |
| Core organizacional | Conserva usuario, UUID, estado administrativo y relaciones con laboratorios. Sus entidades continúan independientes de autenticación, Express y del proveedor. |
| Autorización y auditoría | Autorización 2.0.4 decidirá recursos, acciones, sede y política. Auditoría 2.0.5 conservará eventos de negocio. El diseño de autenticación prevé diagnóstico técnico mínimo y excluye códigos OIDC, cookies, tokens, credenciales y PII de respuestas y logs. |

El contexto propuesto contiene `usuarioId`, una referencia interna de sesión y `autenticadoEn`. Puede incluir un nivel de autenticación solo si se verifica su significado para el emisor aprobado. Los roles, asignaciones, audiencia OAuth y claims de grupos tienen semánticas distintas. Las asignaciones siguen siendo datos del core y la sede declarada por el navegador no determina el actor ni los permisos. [Modelo organizacional](ORGANIZACION.md) · [OIDC Core](https://openid.net/specs/openid-connect-core-1_0.html) · [OWASP Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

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

**Desactivación.** Denegar nuevas sesiones e impedir el siguiente acceso autenticado tras confirmar la baja interna o revocación del vínculo. Para ello comprobar el estado vigente en cada solicitud autenticada y hacer revocable la sesión. La reactivación requiere volver a autenticar y no restaura sesiones revocadas. Definir una invalidación durable, incluida la carrera entre baja y callbacks, para que ninguna sesión anterior vuelva a ser válida tras reactivar el usuario. Una operación que ya estaba en curso requiere revisar su frontera transaccional en las fases que expongan operaciones. La baja en el proveedor es una acción separada, que debe propagarse por el canal acordado o conciliarse operativamente.

## Sesión web y cliente móvil futuro

El escritorio web usa un cliente OIDC confidencial en el backend y un origen HTTPS común para interfaz y API. El navegador navega hasta el proveedor y recibe solamente una cookie opaca de CBC-LAB al volver. El backend inicia **Authorization Code con PKCE S256**, guarda `state`, `nonce` y el verificador en una transacción efímera de un solo uso ligada al navegador, y canjea el código con la biblioteca. En el callback valida el contexto, resuelve el vínculo y regenera el identificador de sesión. Mantener respuestas del flujo con `Cache-Control: no-store`, `Referrer-Policy: no-referrer` y salida hacia una ruta local fija o permitida. [OIDC Core](https://openid.net/specs/openid-connect-core-1_0.html) · [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html)

| Mecanismo | Decisión candidata |
| --- | --- |
| Sesión del lado servidor | Predeterminada para web. Almacén durable compartido por instancias, TTL y una operación de revocación por usuario o vínculo. Persiste el estado mínimo en PostgreSQL con rol acotado e índices según operaciones verificadas. Evitar almacenamiento en memoria del proceso para un despliegue real. |
| Cookie segura | Proponer `__Host-cbc_session`, `Secure`, `HttpOnly`, `Path=/`, sin `Domain` y `SameSite=Lax`. El flujo de callback usa navegación principal GET; revisar si cambia el modo de respuesta. Conservar HTTPS en el entorno de integración del piloto. Configurar confianza de proxy por topología comprobada, sin confiar en cabeceras reenviadas arbitrarias. |
| CSRF y CORS | Para mutaciones autenticadas usar token sincronizador y verificar `Origin`, con una alternativa `Referer` de origen exacto cuando sea apropiado, denegando si no se puede verificar. `SameSite` complementa el control. El callback OIDC aplica el `state` de un solo uso. Mantener CORS cerrado para el origen común. Si luego se requiere otro origen, aprobar lista exacta y credenciales explícitas, sin comodines. |
| Expiración y rotación | Valores candidatos para el piloto sintético: transacción de inicio 5 min, sesión 30 min de inactividad y 8 h absolutas. Hacer cumplir ambos plazos en el servidor. Rotar el ID después de autenticación o reautenticación y revocar el anterior. La renovación de actividad conserva el límite absoluto. Al vencer, exigir un nuevo flujo. |
| ID token y access token | El ID token prueba autenticación al cliente OIDC. El access token sirve para la audiencia del recurso autorizado. Ninguno se usa como cookie o bearer del frontend web en 2.0.3.1. El backend descarta tokens del proveedor tras resolver el inicio cuando no requiere llamadas posteriores. |
| Refresh token | Sin renovación OAuth automática en el piloto ni solicitud de `offline_access`. Si el proveedor emite refresh, se descarta. Cualquier necesidad futura de conservarlo exige custodia de servidor, rotación o prueba de posesión, revocación y retención aprobadas. |
| Logout | Invalidar la sesión local de forma durable y limpiar la cookie. El SSO del proveedor tiene su propio ciclo. Para un cierre federado futuro usar RP-Initiated Logout según metadatos y una URI registrada. Si se exige revocación remota, validar y ensayar Back-Channel Logout o una integración equivalente y medir su ventana. |
| Reautenticación | Exigir una prueba nueva tras eventos de riesgo o recuperación y antes de acciones de sensibilidad definida en fases posteriores. Validar antigüedad real mediante `max_age` y `auth_time` cuando se configure. La renovación local de actividad no reemplaza ese paso. |
| App móvil futura | Cliente público independiente y navegador del sistema con Code + PKCE. Preferir enlaces verificados cuando estén disponibles. Si el caso requiere access y refresh tokens, usar almacenamiento seguro de plataforma, acceso de vida corta, rotación o tokens ligados al cliente mediante prueba de posesión cuando aplique, y revocación comprobada. Mantener audiencia y credenciales de cliente separadas del flujo web. |
| Portal médico futuro | Cliente y audiencia independientes. Elegir directorio o realm según gobierno, alta, recuperación y segregación aprobados. Ninguna identidad externa recibe acceso interno por el hecho de autenticar. |

Para el navegador se evita persistir tokens sensibles en `localStorage`. Usar gestor de secretos para credenciales OIDC, claves de sesión y, si aplica, correo del proveedor. Restringir roles de base, cifrar transporte y respaldos y asegurar la rotación. Delegar generación y verificación criptográfica a bibliotecas mantenidas. La sesión local y el IdP pueden requerir acciones distintas de revocación. Un cierre exitoso en CBC-LAB garantiza el estado local solicitado, incluso cuando el IdP está caído. [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) · [OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) · [RFC 8252](https://www.rfc-editor.org/rfc/rfc8252.html) · [OIDC Logout RP](https://openid.net/specs/openid-connect-rpinitiated-1_0.html) · [OIDC Back-Channel Logout](https://openid.net/specs/openid-connect-backchannel-1_0.html)

## Contratos HTTP candidatos

Todos quedan sujetos a la aprobación de 2.0.3.1. CBC-LAB conserva su convención REST `/api/v1`. Keycloak se consulta por metadatos del realm para elegir las rutas estándar. [Endpoints OIDC de Keycloak](https://www.keycloak.org/securing-apps/oidc-layers)

| Superficie | Entrada y respuesta propuesta |
| --- | --- |
| `GET /api/v1/identidad/inicio` | Crea la transacción de login y redirige `302` a la autorización OIDC. La ruta de retorno solo puede ser interna y permitida. Si el IdP o el almacén no están disponibles, `503` sin diagnóstico. |
| `GET /api/v1/identidad/retorno` | Callback registrado. Canje y validación del código. Éxito con cookie nueva y `303` a destino interno. Ante cancelación, token inválido o usuario sin vínculo, inactivo o revocado, descartar el estado de inicio y dirigir con `303` a una pantalla interna de error genérico. Para un callback malformado se puede responder `400` sin parámetros originales. Respuesta pública indistinguible para fallos relacionados con cuentas. |
| `GET /api/v1/identidad/actual` | Con sesión vigente, `200` con `usuarioId`, nombre de presentación mínimo, estado de sesión y el token CSRF ligado a esa sesión. El cliente mantiene este último en memoria y lo devuelve en una cabecera para mutaciones. Ausente, expirada, inválida o revocada devuelve `401`. Un almacén no disponible devuelve `503`. Las asignaciones y permisos quedan fuera de esta respuesta. |
| `POST /api/v1/identidad/salida` | Valida origen y CSRF si hay sesión que invalidar. Revoca la sesión, limpia cookie y devuelve `204` de manera idempotente. Si falla la revocación durable, `503` con respuesta genérica. El cierre federado usa el mecanismo del proveedor cuando se apruebe. |
| Renovación | La actividad autenticada puede extender el plazo por inactividad sin superar el absoluto, con las garantías de revocación del Store. Tras expirar o si se requiere reautenticación, se vuelve a iniciar OIDC. El piloto carece de endpoint de refresh. |
| Revocación | Operación interna de ciclo de vida y cierre local. Una notificación estándar de back-channel es candidata solo si se necesita, puede verificarse y el proveedor la soporta. Sin endpoint público de administración en 2.0.3.1. |
| Recuperación | La interfaz de ingreso del proveedor ofrece el procedimiento de recuperación autorizado. CBC-LAB no solicita la contraseña ni duplica el endpoint. Tras recuperar, exigir autenticación y aplicar la revocación que se acuerde. |
| `GET /api/v1/health` y `GET /api/v1/ready` | Conservar contratos existentes. Health mide el proceso. Readiness sigue midiendo PostgreSQL en el piloto. Una eventual señal de disponibilidad de login se mide internamente y el IdP indisponible no modifica estos contratos. |

Para llamadas API usar `application/problem+json` con códigos técnicos estables y correlación. Códigos candidatos `solicitud_identidad_invalida` (400), `autenticacion_requerida` (401), `solicitud_no_permitida` (403 por CSRF) e `identidad_no_disponible` (503). En la navegación del callback, mostrar mensaje genérico por la misma condición sin incluir parámetros originales, nombres, emisor, tokens o detalles internos. Limitar intentos con `429` donde corresponda. La autorización de negocio y sus respuestas quedan para 2.0.4. [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)

[Modelo de amenazas y aceptación](AMENAZAS_IDENTIDAD.md) · [Propuesta de integración en Express](../reports/FASE_2_0_3_1_A.md#propuesta-para-la-fase-2031-b)

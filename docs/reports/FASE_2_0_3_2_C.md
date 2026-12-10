# CBC-LAB · Fase 2.0.3.2-C · Autenticación HTTPS en Chromium

- Validación inicial · 9 de diciembre de 2026
- Revisión final · 10 de diciembre de 2026
- Base de validación · `58a470cedd11c1e0ed1cffddc87fa520beac7639`
- Estado · Evidencia local para revisión técnica y arquitectónica

## Alcance y arquitectura de la validación inicial

Se implementó un banco reproducible de identidad para Linux ARM64, con Chromium, la entrada real de Express, Keycloak y dos servidores PostgreSQL separados. La interfaz HTML sintética y el proxy son exclusivos del banco. El catálogo, la navegación, el renderer en borrador y el código funcional de Express conservan su estado previo.

| Componente | Dirección y función |
| --- | --- |
| Interfaz sintética y API | `https://app.cbc.test:3443`. La navegación y las solicitudes JavaScript usan el mismo origen. |
| Keycloak e issuer | `https://idp.cbc.test:4443/realms/cbc-lab-sintetico`. El proxy conecta a Keycloak en `8080`. |
| URI de retorno | `https://app.cbc.test:3443/api/v1/identidad/retorno` |
| Back-Channel Logout | `https://app.cbc.test:3443/api/v1/identidad/backchannel-logout` |
| Origen externo de prueba | `https://externo.test:3443` |
| Controles negativos TLS y HTTP | `nombre-invalido.cbc.test:3443` carece de SAN. `app.cbc.test:3445` presenta un certificado expirado. `http://app.cbc.test:3080` devuelve solo un indicador de presencia de cookie y carece de reenvío. |
| PostgreSQL de aplicación | Relay TCP interno de `127.0.0.1:55433` a `postgres:5432`, con bootstrap y cuatro migraciones del candidato. |
| PostgreSQL de identidad | Servicio y credenciales independientes de la base de aplicación. Ambas bases usan tmpfs. |

Se adaptó el procedimiento de A para conservar un origen de aplicación y un host independiente para el proveedor. Los alias DNS de una red interna de Compose sustituyen a los IP loopback distintos del diseño preliminar. Esto permite ejecutar Chromium con almacén NSS desechable en Linux, mantener los hosts separados y prescindir de cambios en DNS y certificados del equipo. Compose carece de puertos publicados. Express escucha únicamente en `127.0.0.1:3001` dentro del contenedor. El procedimiento preliminar permanece en el informe local de A.

Una CA y claves desechables se generan bajo un directorio privado externo al repositorio. El proxy termina TLS 1.2 o superior con certificados SAN. Chromium incorpora la CA al NSS de su directorio de usuario desechable después de la prueba de CA desconocida. Node usa `NODE_EXTRA_CA_CERTS` para este proceso y Keycloak incorpora la CA a su truststore para entregar el cierre federado. El almacén global de macOS queda fuera del ensayo. Keycloak recibe `X-Forwarded-*` reconstruidos por el proxy, cuya IP privada está fijada explícitamente en `KC_PROXY_TRUSTED_ADDRESSES`. Los encabezados de reenvío enviados por el cliente se descartan. Express mantiene `trust proxy` en su valor predeterminado y usa exclusivamente la configuración canónica HTTPS para las cookies y las rutas de identidad.

La página sintética emite CSP, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff` y `Cache-Control: no-store`. Su script incorporado usa una política permisiva para scripts en línea dentro del banco. HSTS queda para la decisión de despliegue y se omite aquí para observar el envío de cookies en el control HTTP. La terminación TLS del banco se limita al perímetro privado de Compose. La topología de producción requiere su propia revisión.

## Contratos de identidad

- CBC-LAB utiliza `__Host-cbc_prelogin` y `__Host-cbc_sesion`, con `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/` y alcance host-only. La cookie prelogin se consume en el retorno. El JSON autenticado entrega el UUID del actor, nombre y CSRF. Los tokens OIDC se canjean en el servidor.
- `GET /api/v1/identidad/actual` responde `200` con sesión vigente y `401` después de la revocación o de la expiración. `POST /api/v1/identidad/salida` requiere el origen exacto y CSRF para sesiones vigentes. Un cierre válido responde `204` y limpia las cookies.
- El cliente de Keycloak registra exactamente el origen y retorno del banco y mantiene `use.refresh.tokens=false`. El navegador envía las credenciales de cookie al origen de aplicación por la política del navegador. El proxy y Express carecen de habilitación CORS entre orígenes, incluida la variante con credenciales. La comprobación de `Origin` y el CSRF de salida son controles de servidor distintos de CORS.
- El receptor federado carece de dependencia de cookies y CSRF. Valida JWT RS256 con JWKS del emisor configurado, emisor y audiencia exactos, evento de logout, `iat`, `exp`, `jti`, SID y ausencia de nonce. El registro del evento y la revocación ocurren transaccionalmente. La deduplicación evita aplicar dos veces una misma notificación válida. Con el cliente del banco en modo SID, un cierre por usuario se recibe como avisos por sesión. El modo opcional por subject pertenece al código consolidado y sus pruebas de API. [Validador](../../apps/api/src/identidad/infraestructura/logoutToken.ts) · [Repositorios](../../apps/api/src/identidad/infraestructura/postgres.ts)
- Un cierre válido y un duplicado válido responden `200`. Una solicitud inválida o un fallo interno en el receptor responde `400`. El receptor conserva `Cache-Control: no-store`. Readiness devuelve `503` cuando se interrumpe la conexión con PostgreSQL.

## Resultados en Chromium y servicios reales

La corrida final produjo **13 comprobaciones satisfactorias**, con salida 0 y cierre ordenado del servidor Express. La clasificación indica dónde se observó cada resultado.

| Escenario | Evidencia de la corrida final |
| --- | --- |
| TLS | Chromium rechazó por CA desconocida ambos orígenes antes de importar la CA. Después aceptó el certificado y rechazó SAN incorrecto y hoja expirada. Node aceptó el descubrimiento y JWKS del emisor canónico y rechazó nombre incorrecto y certificado expirado. Keycloak entregó Back-Channel Logout por HTTPS con su CA de prueba y la política de validación de nombre predeterminada. [Truststore de Keycloak](https://www.keycloak.org/server/keycloak-truststore) |
| OIDC normal | Chromium comenzó sin sesión y recibió `401`; siguió el enlace a Keycloak, inició como usuario sintético y volvió por el callback exacto. Se comprobó `code_challenge_method=S256`, consumo de prelogin, vinculación al UUID interno y respuesta autenticada `200`. |
| Cookies y persistencia | Se comprobaron controles de cookie, vigencia, `Path=/`, ausencia del atributo `Domain`, valores distintos entre sesiones y reautenticación con rotación. JavaScript no pudo leer la cookie de sesión y los dos almacenes web estaban vacíos. El origen HTTP recibió ausencia de cookie Secure. Recarga, pestaña nueva, historial y reinicio del proceso Express conservaron la sesión en PostgreSQL. La cookie previa a la rotación respondió `401`. |
| CORS y CSRF | Chromium rechazó la lectura cross-origin con credenciales y la solicitud con preflight y cabecera CSRF. Una navegación de formulario externo obtuvo `403`. En origen propio, token ausente o incorrecto produjo `403`. Por HTTPS directo, cabeceras `Origin` externo y `null` produjeron `403` aun con cookie y CSRF válidos. El preflight carecía de opt-in CORS. Los encabezados de proxy alterados conservaron emisor, callback y cookie segura. |
| Entradas OIDC de rechazo | Chromium generó códigos reales en escenarios controlados. En HTTPS directo se verificaron state inválido, retornos concurrentes con un solo `303`, retorno repetido, prelogin vencido, nonce incorrecto, verificador PKCE incorrecto, ausencia de vínculo y usuario inactivo. Keycloak devolvió `invalid_grant` al recanjear el código y rechazó PKCE ausente o URI de retorno ajena. El destino fijo `/cuenta` y la rotación se comprobaron con parámetros y cookie sintética preestablecidos. El banco difirió los retornos de estos controles en el proxy para modificar las condiciones antes de enviarlos a la API. |
| Logout local y expiración | Chromium obtuvo el cierre con CSRF de la sesión activa. La cookie se eliminó y su uso posterior obtuvo `401`. Keycloak notificó después el cierre de esa misma sesión y recibió `200`. Se verificó `401` para una cookie manipulada y una sesión cuya expiración se adelantó en PostgreSQL. |
| Revocación federada | Tres cierres administrativos por SID emitieron avisos reales. A obtuvo `401` y B conservó `200` en la prueba de aislamiento. Dos reenvíos concurrentes de una notificación válida devolvieron `200` de forma idempotente. Un JWT inválido obtuvo `400`. El cierre de todas las sesiones del usuario produjo ocho avisos para sesiones creadas durante la corrida. Los dos contextos observados obtuvieron `401`. |
| Indisponibilidad de PostgreSQL | Se interrumpió el relay entre Express y el PostgreSQL real. Readiness devolvió `503`, el receptor devolvió `400` y no confirmó revocación. Tras restaurar la conexión, readiness y la sesión devolvieron `200`. El reenvío manual por HTTPS devolvió `200` y la siguiente consulta del navegador obtuvo `401`. |
| Contenido mixto | Durante recarga, navegación y apertura de pestaña sobre HTTPS se observaron cero solicitudes HTTP en ese contexto. La prueba HTTP de cookie se ejecutó como navegación independiente e intencional. |

En la interfaz sintética el navegador observa la pérdida de sesión en la siguiente solicitud protegida. No hay un mecanismo de notificación al navegador. El reinicio de Keycloak se comprobó en el runner por loopback. En la corrida HTTPS con Chromium se reinició Express y se recuperó la conectividad a PostgreSQL.

## Mediciones

Los tiempos se tomaron con el reloj monotónico del proceso de validación. El tiempo de autenticación va de la navegación inicial a la confirmación en la interfaz. El tiempo de creación va desde el ingreso del callback al proxy hasta la respuesta `303` de Express, que ocurre después de crear la sesión. Esta ventana incluye el canje y las comprobaciones de OIDC.

| Medición inicial | A | B |
| --- | ---: | ---: |
| Flujo completo | 335 ms | 346 ms |
| Callback, canje y creación de sesión | 15 ms | 13 ms |
| Consulta autenticada inicial | 3 ms | — |

En los tres cierres selectivos el punto cero es el envío de la solicitud administrativa a Keycloak. La confirmación del commit se aproxima con la recepción de la respuesta `200` de Express en el proxy, emitida tras completar la transacción. Se sondeó la API desde el navegador cada 25 ms cuando la solicitud previa lo permitía.

| Muestra | Hasta la recepción | Hasta la respuesta tras commit | Hasta el primer `401` |
| --- | ---: | ---: | ---: |
| 1 | 113 ms | 125 ms | 155 ms |
| 2 | 5 ms | 9 ms | 22 ms |
| 3 | 6 ms | 10 ms | 25 ms |

Los tres cierres quedaron por debajo del objetivo provisional de 2 s. La banda observada fue **22–155 ms** frente a los **53–158 ms** históricos. El sondeo histórico era de 50 ms y la topología era HTTP, por lo que estas muestras no establecen una mejora de rendimiento ni una garantía de producción. La regresión HTTP de esta fase observó entre 53 y 159 ms para el cierre administrativo selectivo en ambos árboles.

Tras el fallo de entrega en el banco HTTPS no se observó un reintento a lo largo de **2.400 ms**. La sesión seguía válida y su vigencia residual registrada en PostgreSQL era de **296.575 ms** antes del reenvío. Eso es el tiempo restante registrado en ese punto, no el tiempo total observado hasta el vencimiento natural. La regresión con receptor detenido registró aproximadamente **297–298 s** de vigencia restante y comprobó el rechazo tras un vencimiento inducido. La falta de entrega conserva el vencimiento local como respaldo.

El runner verificó además la rotación de clave de firma, el reinicio de Keycloak, la suspensión real del contenedor PostgreSQL, el rechazo y reenvío y los eventos de administración. En esta ejecución el cierre global administrativo del realm, la revocación de access token, la baja de usuario y el vencimiento en el proveedor no emitieron un aviso en la ventana observada por el runner. Son observaciones del realm y cliente sintéticos ensayados.

## Regresión integral

| Validación | Candidato recompuesto desde HEAD | Árbol principal |
| --- | ---: | ---: |
| Vitest frontend | 39/39 | 39/39 |
| API, pruebas de Node | 31/31 | 31/31 |
| Integración PostgreSQL real | 17/17 | 17/17 |
| Runner ampliado Keycloak y PostgreSQL reales | 17/17 | 17/17 |
| Oxlint y TypeScript de frontend y API | Correctos | Correctos |
| Compilación de frontend y API | Correcta | Correcta |
| `npm audit` del lockfile de aplicación | 0 vulnerabilidades | 0 vulnerabilidades |

`npm ci` se ejecutó en la copia de regresión y en la imagen del banco. Además pasó `npm audit` del lockfile temporal de Playwright con 0 vulnerabilidades. Las auditorías de npm cubren dependencias de sus respectivos lockfiles. La revisión de imagen de sistema y dependencias Java queda fuera de esa medición. Se corroboraron las exclusiones de archivos internos en las salidas de ambos builds. `git diff --check` y `git fsck --full --no-dangling` finalizaron correctamente. Las comprobaciones manuales se limitaron a Git, los artefactos y el estado de los contenedores. La evidencia de navegador es automatizada.

## Entorno, archivos y reproducción

Colima 0.10.3, Docker CLI 29.10.1, Docker Engine 29.5.2, Compose 2.40.3 y OpenSSL 4.1.0. El host ejecutó Node 26.13.1 y npm 11.20.0. El contenedor de validación ejecutó Node 26.14.0 y Chromium 159.0.8154.6 con Playwright 1.65.2. Las imágenes de PostgreSQL 18.7 y Keycloak 26.8.2-3 conservan sus digests fijados. Express 5.3.0, openid-client 6.9.1, jose 6.3.1 y pg 8.23.1 proceden del lockfile vigente. Playwright se añadió al banco de forma aislada, con versión y digest de imagen fijados. El paquete de sistema `libnss3-tools` se instala dentro de esa imagen para preparar la confianza NSS descartable.

El perfil fue `cbc-lab`, ARM64, 4 vCPU, 6 GiB configurados y disco virtual de 40 GiB. Docker informó 5,77 GiB de memoria utilizable. Una muestra en arranque registró 1,023 GiB para Keycloak y 70,5 y 114,3 MiB para las bases. Es una muestra puntual, sin medición del pico de Chromium. Se retiraron los contenedores y la red del banco, quedaron cero contenedores en ejecución y se conservaron los dos volúmenes existentes.

| Archivos | Responsabilidad |
| --- | --- |
| `infrastructure/https-validacion/compose.yaml` | Redes, servicios, salud, orígenes, certificados y aislamiento. |
| `infrastructure/https-validacion/Dockerfile` y `Dockerfile.dockerignore` | Imagen de pruebas y lista de inclusión del contexto de build. |
| `infrastructure/https-validacion/preparar.sh` y `ejecutar.sh` | Material sintético privado, reconstrucción de candidato, manifiesto y cierre de servicios. |
| `infrastructure/https-validacion/proxy.mjs` | Terminación TLS, origen externo, página sintética, control de transporte y puntos de medición. |
| `infrastructure/https-validacion/navegador.mjs` | Escenarios de Chromium, fixtures, controles HTTP y mediciones. |
| `infrastructure/https-validacion/README.md` | Procedimiento reproducible y dependencias. |
| `docs/CURRENT_TASK.md`, `docs/ROADMAP.md`, `docs/PROJECT_STATE.md`, `docs/DECISIONS.md` y este informe | Alcance, estado, decisiones y evidencia de revisión. |

El candidato repetible está en el [procedimiento del banco](../../infrastructure/https-validacion/README.md). La corrida final conservó un árbol aislado bajo `/private/tmp`, con `candidato/`, `manifiesto.sha256`, `navegador.log` y `cierre.log`. La infraestructura versionable y el commit base permiten reproducirlo. Los certificados, claves y credenciales sintéticas quedaron fuera del índice, los builds y la evidencia distribuible. En un ensayo intermedio, un evento de error inesperado del pool de pruebas volcó su objeto de conexión al log privado. Se depuró ese log generado, se controló el evento de pool y se limitó la salida del procedimiento a eventos sanitizados. La corrida final utilizó credenciales sintéticas nuevas.

## Estado Git, criterios y pendientes

`main` permanece en `58a470cedd11c1e0ed1cffddc87fa520beac7639`, 14 commits por delante de la referencia local `origin/main`, con índice vacío. Se comprobó la identidad Git autorizada, la referencia local de recuperación, el respaldo cifrado en su raíz restringida, la exclusión de los 28 archivos internos y la presencia de los dos borradores del frontend. Los cambios preexistentes de navegación, `volcar.py` e informes locales se mantienen fuera del candidato de C. La publicación remota permanece bloqueada.

Quedaron demostrados el HTTPS con verificación de certificados, el flujo OIDC en Chromium, los atributos de cookie, la protección de salida por Origin y CSRF, la política CORS sin acceso entre orígenes, la separación de sesiones, la revocación y la regresión. La prueba de TLS de Keycloak observó entregas válidas con CA y configuración de nombre activa. Los rechazos explícitos de SAN y vencimiento corresponden a Chromium y Node. No se indujo una entrega de Keycloak con certificado incorrecto. El banco se probó en Chromium Linux ARM64 en modo headless y con infraestructura local. AMD64 nativo, navegadores adicionales, carga, recuperación de Keycloak desde Chromium HTTPS y el perímetro de despliegue quedan pendientes. El proxy HTTP interno, la CSP de prueba y el almacén NSS desechable son elecciones del banco local.

Para revisión de una futura Fase D se propone decidir el perímetro TLS, HSTS y renovación de certificados, validar la recuperación de Keycloak desde navegador, ensayar rotación y certificados incorrectos en el canal de entrega y medir fallos de entrega y revocación con carga representativa. El alcance futuro necesita autorización expresa. Este párrafo describe los pendientes al cierre de la corrida del 9 de diciembre. La revisión final consta a continuación.

## Revisión final y alcance del candidato

Se verificó la integridad de la evidencia inicial contra su manifiesto, incluidas 62 entradas y 13 comprobaciones. Los resultados iniciales, incluidos los 22, 25 y 155 ms y los 296,6 s de vigencia residual, se conservan como comparación histórica. La revisión final usa un manifiesto independiente y una reconstrucción limpia de la base.

| Categoría | Rutas y cambios de la revisión |
| --- | --- |
| Infraestructura HTTPS | `compose.yaml`, `ejecutar.sh`, `proxy.mjs`, `Dockerfile` y `Dockerfile.dockerignore` en el banco. El receptor dedicado escucha en `https://app.cbc.test:4444/api/v1/identidad/backchannel-logout`. |
| Certificados | `preparar.sh` genera en cada corrida una CA confiable, otra ajena y hojas válidas, con SAN incorrecto y expiradas. Las claves privadas quedan bajo el directorio externo `material/`. |
| Automatización y pruebas | `navegador.mjs` cubre los 13 escenarios originales y agrega el ensayo TLS, el reinicio y la baja administrativa con verificación de logs. `comprobar-registros.py` clasifica la salida en memoria. `comprobar-registros.test.py` comprueba su rechazo de trazas y valores privados sintéticos. |
| Dependencias | Playwright 1.65.2 con su propio manifiesto y lockfile en `infrastructure/https-validacion/playwright/`. Las tres imágenes conservan digests fijados. |
| Configuración de Keycloak | El banco configura el destino federado en el puerto dedicado, usa `KC_TRUSTSTORE_PATHS` para la CA del ensayo y `KC_TLS_HOSTNAME_VERIFIER=DEFAULT`. La lista de proxies confiables mantiene la IP interna fija. El banco acota el registro de eventos de usuario. |
| Configuración de Express | El banco arranca la entrada real, deja la escucha en loopback y observa los eventos técnicos del proceso. Las rutas, migraciones, dependencias de producto y plazos de sesión son los de la base. |
| Documentación | Informe, manual del banco, identidad, amenazas, tarea actual, decisiones, roadmap y estado. |
| Evidencias y cambios ajenos | El manifiesto, registros y certificados son locales. El catálogo, rutas explícitas, `findModuleById`, renderer, cambios de `volcar.py`, informes locales previos, borradores y archivos internos permanecen fuera del commit de C. |

### Matriz de criterios de aceptación originales

Las referencias N1–N13 siguen el orden de `navegador.mjs`. La evidencia de cada escenario es el objeto JSON del mismo nombre en `navegador.log`. Los scripts y el informe permiten reconstruir el conjunto sin adjuntar datos del navegador.

| Criterio | Escenario y archivo | Método y resultado | Evidencia y límite |
| --- | --- | --- | --- |
| HTTPS confiable | N1–N2, `navegador.mjs` | Chromium rechaza CA ajena, acepta CA local y rechaza SAN y fecha inválidos. Node valida emisor y JWKS. | Eventos TLS. La confianza es local al banco. |
| Datos y vínculo interno | N3–N4, `navegador.mjs` | Migrador real aplica cuatro migraciones. Chromium obtiene un código y HTTP directo comprueba rechazo sin vínculo. | Eventos de migración y callback. Fixtures de PostgreSQL sintético. |
| Inicio OIDC y cookie | N5, `navegador.mjs` | Chromium completa S256 y callback exacto, vincula el UUID, observa HttpOnly, Secure, Lax, Path y ausencia de Domain. | Evento de login y cookies. El control HTTP solo devuelve un indicador. |
| Sesión persistente y sin tokens en la interfaz | N5–N6, `navegador.mjs` | Chromium comprueba almacenamiento web vacío, sesión tras recarga, pestaña, historial y reinicio de Express. El identificador rota y el anterior recibe `401`. | Eventos de login y navegación. La interfaz es sintética. |
| Política CORS, Origin y CSRF | N7, `navegador.mjs` | Chromium bloquea lectura entre orígenes y preflight sin opt-in. Formulario externo y CSRF ausente o incorrecto reciben `403`. HTTP prueba Origin externo y nulo y encabezados reenviados. | Evento CORS. La política de la interfaz es de mismo origen. |
| State, nonce, PKCE, callback y fijación | N8, `navegador.mjs` | Chromium obtiene códigos reales. Se prueban por HTTPS directo state incorrecto, retorno repetido, reuso de código, prelogin vencido, verificador y nonce incorrectos, fijación, actor inactivo, URI ajena y destino de retorno fijo. | Evento de entradas negativas. Los retornos se difieren intencionalmente y se alteran fixtures. |
| Validación criptográfica y revocación federada | N9, `navegador.mjs`; pruebas de API de la base | Keycloak emite token firmado y Express lo verifica antes de confirmar. API rechaza token inválido, acepta duplicados idempotentes y responde `401` a A. | Evento por SID y suite de API. La variante por subject se cubre en la base, fuera del cliente por SID del banco. |
| Revocación local | N10, `navegador.mjs` | Chromium cierra con CSRF válido, borra la cookie y rechaza su reutilización. | Evento de logout local. |
| Expiración y cookie alterada | N11, `navegador.mjs` | Chromium observa `401` tras vencimiento inducido en base y con cookie manipulada. | Evento PostgreSQL. El vencimiento se adelanta como fixture. |
| Independencia y cierre de todas las sesiones | N9 y N12, `navegador.mjs` | A queda revocada y B conserva acceso en el cierre por SID. El cierre de usuario termina ambos contextos en un ensayo separado. | Eventos SID y cierre de usuario. Alcance al proveedor ensayado. |
| Fallos, reenvío y respaldo | N13, `navegador.mjs` | Relay a PostgreSQL interrumpido, readiness `503`, receptor `400`, ausencia de confirmación y reenvío válido seguido de `401`. | Evento PostgreSQL y regresión con pausa real del contenedor. La espera registrada es una ventana de observación. |
| Reproducibilidad y regresión | `ejecutar.sh`, manifiesto, suites de aplicación | Control manual de la instantánea, exclusiones y Git. Lint, compilaciones, auditorías y regresión automatizadas. | El banco y sus hashes están separados de los materiales efímeros. |

### Validación TLS saliente

Se conservó el certificado del origen web y de Keycloak durante el ensayo. El banco cerró cada conexión HTTP federada y deshabilitó la reanudación TLS por tickets en el receptor para que cada caso comprobara su certificado. Keycloak recibió la CA autorizada solo para este contenedor, con verificación predeterminada del nombre. El hostname anunciado y el destino registrado se mantuvieron fijos.

| Hoja del receptor | Observación en el canal | Estado HTTP del receptor | Siguiente consulta local |
| --- | --- | --- | --- |
| Válida, CA autorizada | Entrega firmada normal | `200` | `401` |
| Válida para el hostname, CA ajena | Alerta TLS y diagnóstico de cadena de Keycloak | Sin solicitud HTTP | `200` |
| CA autorizada, SAN incorrecto | Transporte cerrado antes de HTTP y diagnóstico de nombre de Keycloak | Sin solicitud HTTP | `200` |
| CA autorizada, hoja expirada | Alerta TLS y diagnóstico de expiración de Keycloak | Sin solicitud HTTP | `200` |
| Válida restaurada | Una nueva sesión recibió cierre normal | `200` | `401` |

Los tres fallos TLS conservaron la sesión local y el proxy no recibió un Logout Token por HTTP. El `204` administrativo de Keycloak indica su propia acción de cierre. La confirmación de revocación de CBC-LAB se comprobó por el `200` del receptor y el `401` posterior. La restauración usó una nueva notificación. El reenvío de una notificación capturada se comprobó en el caso independiente de fallo PostgreSQL.

### Reinicio real de Keycloak

La orquestación detuvo e inició el contenedor de Keycloak, con su base de identidad en ejecución. Después de readiness se repitieron descubrimiento OIDC y JWKS por HTTPS. Coincidieron el issuer, el identificador interno del cliente sintético y sus claves. Se comprobó el mismo callback, destino de cierre federado, requisito de SID, PKCE S256 y `use.refresh.tokens=false`.

Antes del reinicio existían dos sesiones distintas en el navegador y en Keycloak. Ambas seguían presentes en Keycloak tras el reinicio y las dos consultas locales obtuvieron `200`. En un contexto nuevo Chromium inició sesión tras la recuperación. El cierre selectivo produjo un aviso válido, `200` del receptor y `401` en la sesión afectada. La sesión independiente previa al reinicio conservó `200`. La persistencia observada corresponde a reiniciar el proceso con PostgreSQL intacto en esta configuración.

### Sanitización y riesgo residual

| Observación | Evidencia |
| --- | --- |
| Diagnóstico anterior | En el montaje privado, una conexión ociosa del pool `pg` del banco falló al interrumpir PostgreSQL. El evento `error` sin listener terminó el proceso y Node serializó el objeto de cliente adjunto. El volcado incluía configuración de conexión y credencial efímera de PostgreSQL de pruebas. La salida pasó por el flujo de diagnóstico de Compose y quedó en el log transitorio descrito en la revisión inicial. El original preservado para revisión es la evidencia ya depurada y su manifiesto. |
| Alcance del incidente | Los valores se generaron exclusivamente para el entorno sintético. Las bases y contenedores de ese ensayo terminaron. La evidencia disponible permite identificar el flujo local y el log transitorio. No permite descartar retención de la salida anterior por infraestructura de ejecución ajena al árbol. No se encontró un archivo publicado, datos reales ni una credencial reutilizable en el candidato o en la evidencia conservada. |
| Corrección en origen | El listener del pool cuenta incidentes sin serializar el cliente. La API emite campos técnicos conocidos y el banco verifica su salida antes de descartarla. El banco solo emite eventos Playwright con criterios y resultados controlados, sin URLs de callback ni stack de Playwright. Keycloak restringe la emisión de eventos de usuario en esta topología. |
| Verificación | La caída indujo un evento del pool. Se revisaron 221 eventos de Express, 221 líneas de Keycloak, 99 de PostgreSQL de aplicación y 98 de PostgreSQL de identidad. Las 16 líneas de eventos del banco y los logs de los contenedores no presentaron coincidencias de material privado. Tres pruebas unitarias comprobaron el tratamiento del diagnóstico y de artefactos textuales sintéticos. |
| Artefactos | La corrida no generó HAR, trazas de Playwright, capturas o vídeo. Los registros verificados y evidencia resumida están fuera del contexto de build. Se examinaron también las salidas de arranque, reinicio y cierre de Compose. |

En el candidato final, el primer `401` tras cierre selectivo llegó a los **385, 36 y 30 ms** en tres repeticiones con intervalo de sondeo de 25 ms. El intervalo hasta la solicitud federada fue 339, 14 y 12 ms. La respuesta tras commit llegó a los 353, 19 y 16 ms. Los tres casos cumplieron el objetivo provisional de 2 s. Los dos inicios medidos duraron 1.303 y 729 ms. Los callbacks y creación de sesión tomaron 42 y 25 ms, y la consulta inicial de A tardó 22 ms. Son mediciones locales puntuales.

Tras el fallo de entrega a PostgreSQL, se observaron **2.400 ms** sin reintento y **296.515 ms** de vigencia restante en la base. La cifra previa fue **296.575 ms**, aproximadamente 296,6 s. Ambas cifras son vigencia residual registrada antes del reenvío. La sesión permaneció en `200` tras recuperar la conexión y pasó a `401` después del reenvío válido. También se comprobó `401` tras expiración inducida y tras baja administrativa local. Reactivar el actor no recuperó su sesión anterior. La configuración de plazos y refresh tokens se mantuvo.

### Regresión definitiva y cierre

| Verificación | Candidato exacto | Árbol principal |
| --- | --- | --- |
| Frontend | 39/39 | 39/39 |
| API | 31/31 | 31/31 |
| PostgreSQL real | 17/17 | 17/17 |
| Runner ampliado de Keycloak y PostgreSQL reales | 17/17 | 17/17 |
| Lint y TypeScript, frontend y API | Correctos | Correctos |
| Builds de frontend y API | Correctos | Correctos |
| `npm audit` de aplicación | 0 vulnerabilidades | 0 vulnerabilidades |
| Banco HTTPS reproducido en copia limpia | 13 escenarios anteriores + 3 ampliados, incluidos cinco intercambios TLS | Mismos archivos del banco cotejados byte a byte |
| Sanitización | 3 pruebas de filtro y revisión de cuatro salidas de contenedor | Mismos filtros y lockfile cotejados |
| `npm audit` de Playwright 1.65.2 | 0 vulnerabilidades | Mismo lockfile verificado |

Los manifiestos de las tres imágenes fijadas ofrecen `linux/arm64` y `linux/amd64`. La evidencia de ejecución corresponde a ARM64. El [procedimiento AMD64](../../infrastructure/https-validacion/README.md#ensayo-pendiente-en-amd64-nativo) queda listo para un equipo autorizado. Se preservaron los 28 archivos internos, los dos borradores, el respaldo cifrado y las referencias de recuperación. El índice de consolidación se limitó al banco, el informe y los cambios documentales de C. La identidad autorizada se comprobó localmente. El commit de C se puede identificar como el hijo de la base con asunto `test: validate CBC-LAB authentication over HTTPS in real browser`. El resumen de entrega registra su hash efectivo. La publicación permanece bloqueada.

Para una Fase D autorizada quedan el perímetro de despliegue, certificados y HSTS, vigilancia de errores de entrega, procedimiento operativo durante fallos sostenidos, carga representativa y validación AMD64 nativa.

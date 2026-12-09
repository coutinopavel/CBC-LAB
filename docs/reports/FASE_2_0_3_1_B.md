# CBC-LAB · Fase 2.0.3.1-B · Identidad OIDC y sesiones de aplicación

**9 de diciembre de 2026.** Express completó el flujo de código OIDC con Keycloak real en Linux ARM64 y guardó sesiones revocables en PostgreSQL. El UUID sigue perteneciendo al core organizacional. La fase queda implementada en el árbol de trabajo para revisión y autorización de su commit.

## Consolidación local

| Incremento | Commit | Contenido |
| --- | --- | --- |
| 2.0.3.1-A | `c28dd1a18fc22aae7b8e6f567a0b3a47328c0f30` | Doce rutas de infraestructura Keycloak, realm sintético, Compose, verificador, skill y documentación técnica. Padre `12366120dfab610b3176f68b539d2a15c5b5035b`. |
| 2.0.3.1-A-V | `808cdb85ebbe0f9527b35da6653a77da7e7f4f52` | El plan técnico de contenedores y el informe de ejecución ARM64. Padre `c28dd1a18fc22aae7b8e6f567a0b3a47328c0f30`. |

Se confirmó la identidad noreply de autor y confirmador. Antes de los commits pasaron las 65 pruebas, lint, tipos y builds contra la base y los seis archivos de runtime revisados de Keycloak. Los documentos de gestión acumulados quedaron fuera de los dos commits y se actualizaron en el árbol de trabajo de esta fase. El índice excluyó cambios ajenos, informes privados, archivos internos y borradores. La referencia de recuperación se conservó fuera de los commits. La publicación remota sigue bloqueada.

## Arquitectura

```mermaid
flowchart LR
    N[Navegador] --> H[Rutas y middleware Express]
    H --> A[Aplicación de identidad]
    A --> O[Puerto OIDC]
    A --> P[Puertos de prelogin, vínculos y sesiones]
    O --> C[openid-client y Keycloak]
    P --> DB[PostgreSQL del core]
    C --> KDB[PostgreSQL propio de Keycloak]
```

Se fijó `openid-client 6.9.1` con `jose 6.3.1` y `oauth4webapi 3.8.9` en el lockfile existente. Es compatible con Node.js 24 y ESM, conserva el límite de Express 5.3.0 y verifica el protocolo, las firmas y JWKS mediante bibliotecas mantenidas. El cliente confidencial usa autenticación Basic en el endpoint de token. Se permite RS256, se restringen emisor y destinos de red, y se validan firma, audiencia, `azp`, nonce, `iat` y `exp`. La API descarta los tokens al construir el resultado de identidad. Se mantienen el realm sintético y `use.refresh.tokens=false`. [Release de openid-client](https://github.com/panva/openid-client/releases/tag/v6.9.1) · [Validación explícita de firmas](https://github.com/panva/openid-client/blob/v6.9.1/docs/functions/enableNonRepudiationChecks.md)

El prelogin persiste hashes del navegador y del estado, nonce y verificador PKCE. PostgreSQL consume la fila de forma atómica y comprueba la vigencia con su reloj. La migración `202612090001_identidad.js` añade vínculos únicos por emisor y sujeto, integridad referencial y almacenamiento temporal de prelogin y sesiones. La cuenta del proveedor se vincula explícitamente a un UUID interno. Se conserva el rol acotado de aplicación y las altas sintéticas usan un comando controlado del operador.

La sesión usa un ID aleatorio cuyo hash se guarda en PostgreSQL. La operación de ingreso rota la cookie y revoca en la misma transacción la sesión anterior presentada por ese navegador. PostgreSQL comprueba caducidad, inactividad, revocación y generaciones de usuario y vínculo. Las generaciones avanzan con los cambios administrativos y una reactivación requiere volver a autenticar. El plazo por inactividad es de 30 minutos y el máximo absoluto efectivo es el menor entre ocho horas y la vigencia del ID token inicial. La limpieza del piloto elimina hasta 100 filas elegibles por operación. [Configuración y modelo de sesión](../backend/IDENTIDAD.md#persistencia-y-configuración-local)

## Contratos HTTP

| Endpoint | Comportamiento |
| --- | --- |
| `GET /api/v1/identidad/inicio` | Crea el prelogin y redirige con `302` al proveedor configurado. |
| `GET /api/v1/identidad/retorno` | Canje confidencial y validación OIDC. Éxito `303` y cookie nueva. Respuesta genérica `400` ante flujo o vínculo rechazado. |
| `GET /api/v1/identidad/actual` | Devuelve UUID, nombre y token CSRF con `200`. Sin sesión válida devuelve `401`. El middleware usa solo identidad verificada en servidor. |
| `POST /api/v1/identidad/salida` | Verifica origen exacto y CSRF ante una sesión vigente. Revoca y borra cookies con `204`. Repetirlo es idempotente, y el cierre es local. |
| `GET /api/v1/health` y `GET /api/v1/ready` | Conservan las comprobaciones de proceso y PostgreSQL. Un fallo del proveedor no cambia esos contratos. |

## Validaciones y recursos

| Validación | Evidencia |
| --- | --- |
| Regresión base | Se conservaron las 65 pruebas. Pasaron 39 de frontend, 29 de API (14 previas y 15 nuevas) y 12 de PostgreSQL real. La migración quedó registrada y su reaplicación devolvió cero cambios. |
| Proveedor de pruebas local | Casos de issuer, audiencia, `azp`, nonce, firma, expiración, `iat`, PKCE, JWKS, fallos de proveedor y rechazo de destinos y redirecciones. Se usaron metadatos y tokens firmados de fixture. |
| Keycloak y PostgreSQL reales | La suite pasó sus siete escenarios y el caso contenedor. Cubrió alta explícita, rechazo por falta de vínculo, usuario y vínculo inactivos, callback duplicado concurrente, navegador ajeno, estado inválido, prelogin vencido, PKCE y nonce inválidos, rotación, fijación, inactividad, expiración, protección CSRF, logout, no restauración tras reactivación, y un fallo del repositorio con errores y logs genéricos. Las pruebas no consultaron las tablas de Keycloak. |
| Arranque compilado y fallos reales | Health `200`, readiness `200`, inicio de login `302`. Tras detener Keycloak de pruebas, un proceso nuevo mantuvo health y readiness en `200` y devolvió `503` al descubrir el proveedor. Tras detener también PostgreSQL de pruebas, health siguió en `200` y readiness pasó a `503`. Los tres procesos cerraron por SIGTERM con código cero. |
| Calidad | `npm ci --offline --no-audit` reproducible con caché, lint y tipos de frontend y API, ambos builds, `git diff --check` y `git fsck --full --no-dangling`. `npm audit` devolvió cero vulnerabilidades conocidas en el momento del ensayo. |

La regresión se ejecutó con Node.js 24.23.0 en una copia técnica de la base consolidada y los cambios autorizados de identidad. El chequeo de TypeScript del árbol de trabajo completo sigue fallando por trabajo frontend preexistente en navegación y un renderer que permanece sin seguimiento. Ese trabajo quedó fuera de la regresión y se preservó. Los builds de la copia contienen solo los artefactos técnicos esperados.

Colima 0.10.3 con Docker 29.5.2 y Compose 2.40.3 ejecutó Keycloak 26.8.2-3 y PostgreSQL 18.7 con los digests aprobados en A-V. La VM ARM64 del perfil `cbc-lab` tuvo 4 vCPU y 5.772 GiB de RAM disponibles para el motor. Con cuatro contenedores activos se midieron 1 293 MiB de RAM usados en la VM y 1.8 GiB de disco Docker. Keycloak usó 722.1 MiB. Las tres instancias de PostgreSQL usaron 116.6, 124 y 45.86 MiB. La CPU observada por contenedor estuvo entre 0 y 4.81 %. La lectura corresponde a una muestra puntual. Se detuvieron Express, los servicios del perfil y Colima. Los puertos quedaron cerrados y los volúmenes de desarrollo se conservaron. [Configuración de Colima y digests](FASE_2_0_3_1_A_V.md)

## Rutas incorporadas al árbol de trabajo

- **Nuevas.** `apps/api/src/identidad/` incluye dominio, puertos, aplicación, configuración, rutas, adaptadores OIDC y PostgreSQL. Se añadieron la migración `202612090001_identidad.js`, el script `vincular-identidad-sintetica.ts`, las pruebas `oidc.test.ts` e `identidad.keycloak.ts` y este informe.
- **Modificadas.** `apps/api/src/` en fábrica, servidor y problemas HTTP, `apps/api/test/postgres.integracion.ts`, `apps/api/.env.example`, ambos `package.json` y el lockfile. Se actualizaron los cuatro documentos de gestión y los manuales de arquitectura, identidad, PostgreSQL y Keycloak.
- **Estado de Git.** `main` queda en `808cdb85ebbe0f9527b35da6653a77da7e7f4f52`, doce commits por delante de la referencia local `origin/main`, con índice vacío. Los 28 archivos internos siguen excluidos y los dos borradores preexistentes siguen sin seguimiento. Se mantuvieron los informes privados y las referencias de custodia fuera de lo consolidado. La fase B permanece sin commit.

## Límites y propuesta para 2.0.3.2

La ejecución fue sintética en loopback y ARM64. AMD64 nativo, HTTPS y comportamiento de cookies en navegador con TLS quedan pendientes. Un proceso con descubrimiento en caché puede redirigir a Keycloak si cae después de descubrirlo. La revocación unilateral en el proveedor no se propaga a la aplicación. Durante ese intervalo, CBC-LAB corta el acceso al vencer el ID token inicial o al revocar el vínculo, el usuario o la sesión local. El cierre en CBC-LAB es independiente del SSO de Keycloak.

Para 2.0.3.2, propongo aprobar una topología HTTPS y probar el recorrido real en navegador, validar rotación de claves, caché y fallos de JWKS, medir la ventana de revocación federada y decidir si requiere notificaciones estándar. También conviene probar expiración y concurrencia con varias instancias, límites de solicitudes, retención y restauración de PostgreSQL, y ejecutar AMD64 nativo cuando se autorice un equipo. Los criterios de aceptación deberán cubrir respuestas y logs sin secretos, revocación medible, despliegue reproducible y recuperación sin reactivar sesiones antiguas.

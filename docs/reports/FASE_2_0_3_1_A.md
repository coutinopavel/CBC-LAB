# Fase 2.0.3.1-A · Infraestructura de identidad Keycloak

**Estado** Infraestructura implementada y proveedor validado de forma nativa en ARM64. Validación de ejecución en Compose pendiente por ausencia de motor Docker. La integración de identidad con Express queda para 2.0.3.1-B, previa autorización.

## Consolidación y confidencialidad

La referencia vigente de la Fase 2.0.3.0 en la línea local saneada es `12366120dfab610b3176f68b539d2a15c5b5035b`, con el mensaje `docs: define CBC-LAB identity architecture and authentication strategy`. Tras verificar el inventario, el índice y las 65 pruebas, se incorporaron selectivamente las 12 rutas autorizadas.

Durante la revisión del historial, los 28 archivos internos siguieron excluidos y los dos borradores permanecieron sin seguimiento. La publicación remota sigue bloqueada. Los informes de custodia quedan fuera de este informe técnico.

## Arquitectura y versión

Se fijó `quay.io/keycloak/keycloak:26.8.2-3` por digest. La revisión `-3` es una de las etiquetas que Keycloak identifica con OpenJDK corregido. El manifiesto confirma Linux ARM64 y AMD64. La documentación de Keycloak incluye PostgreSQL 18 en su matriz de soporte y describe OIDC, Code y PKCE S256. La distribución usada en la prueba nativa fue **Keycloak 26.8.2 con Eclipse Temurin 21.0.13.1+2**, sin instalar Java en el sistema. [Aviso y revisiones de imagen](https://www.keycloak.org/2026/11/java4shell-vulnerability-cve-2026-114938) · [Manifiesto OCI](https://quay.io/v2/keycloak/keycloak/manifests/26.8.2-3) · [Bases soportadas](https://www.keycloak.org/server/db) · [Protocolo OIDC](https://www.keycloak.org/securing-apps/oidc-layers)

| Artefacto | Responsabilidad |
| --- | --- |
| `infrastructure/keycloak/compose.yaml` | Keycloak solo en loopback, base con volumen propio, red privada, healthchecks, orden de arranque e imagen explícita. |
| `compose.pruebas.yaml` | Proyecto separado con puerto distinto y almacenamiento PostgreSQL efímero. |
| `inicializar.sql` | Aprovisiona esquema y rol Keycloak, restringe acceso a bases y esquema público. Roles y contraseñas distintos del core. |
| `cbc-lab-sintetico-realm.json`, `.env.example` | Un usuario ficticio y un cliente confidencial. Callback y origen exactos por entorno. PKCE S256 requerido, registro público y flujos innecesarios deshabilitados. Credenciales por variables locales ignoradas. |
| `verificar.py` | Comprueba en loopback descubrimiento, emisor, JWKS, URI exacta, requisito PKCE e ingreso y canje de código sin guardar tokens. |
| `cbc-lab-identity` y [manual](../backend/KEYCLOAK_LOCAL.md) | La skill existente incorpora la operación de Keycloak. La necesidad actual de infraestructura específica queda cubierta por las skills de identidad, base de datos y backend. Codex CLI `0.173.0-alpha.4.1` detectó las once skills desde la raíz y `apps/api`. |

Se evaluó una base Keycloak dentro del clúster del core. Se eligió reutilizar imagen y criterio de roles en una **instancia dedicada** para preservar el bootstrap y los volúmenes existentes y mantener separados privilegios, credenciales y redes. Keycloak solo administra su esquema. El core conserva su infraestructura PostgreSQL y las tres plantillas. [Roles, decisiones y comandos](../backend/KEYCLOAK_LOCAL.md)

## Evidencia de verificación

| Validación | Resultado |
| --- | --- |
| Entorno | macOS 26.7.3 ARM64, 16 GiB de RAM y 65 % de memoria libre según `memory_pressure -Q` durante la inspección. Node 26.13.1 y npm 11.20.0 instalados. Se validó CBC-LAB con Node 24.23.0. El equipo carece de CLI y motor Docker funcional. |
| Configuración Compose | Compose CLI independiente 2.40.3 validó la configuración de ambos entornos. Se comprobó el puerto publicado en loopback, la red interna de la base, dependencia de salud, volumen nombrado de desarrollo, tmpfs de pruebas y plantillas de entorno sin secretos. El motor Docker no ejecutó los servicios en este equipo. |
| Regresión CBC-LAB | Lint, comprobación de tipos y build de los dos paquetes. Pasaron 39 pruebas frontend, 14 de API y 12 de integración contra PostgreSQL 18.7 real. Se verificó health 200 y readiness 200→503 al detener PostgreSQL, más cierre ordenado. |
| Inicio nativo Keycloak | Se aplicó el SQL del bootstrap con variables equivalentes a las de psql sobre PostgreSQL 18.7 temporal. Keycloak 26.8.2 arrancó, comprobó el pool PostgreSQL y mantuvo todas sus escuchas TCP en loopback. Se verificaron emisor, descubrimiento y JWKS. |
| Cliente y autenticación | Se rechazaron una solicitud sin PKCE y una URI de retorno no registrada. Un usuario sintético completó el inicio con PKCE S256 y el canje confidencial, con comprobación de la URI y del estado. El proveedor entregó tokens de acceso e identidad y no emitió refresh token. Se mantuvieron solo en memoria del verificador y no se imprimieron. |
| Base y reinicio | Se confirmó el realm en el esquema propio. El rol Keycloak carece de privilegios administrativos y acceso a la base administrativa. La conexión de un rol del core a la instancia de identidad fue rechazada. Tras reiniciar Keycloak sin volver a importar, el JWKS conservó el conjunto de identificadores y el ingreso volvió a funcionar. |
| Arquitecturas | Ejecutado realmente en macOS ARM64 con Java nativo. Linux ARM64 y AMD64 de la imagen figuran en el registro, y ambos arranques con Compose quedan por comprobar. CI remoto sigue pendiente. |

La validación de Compose sigue bloqueada hasta disponer de un motor local autorizado o un runner aislado en cada arquitectura. La ruta nativa permitió probar comportamiento y persistencia del proveedor, sin establecer que el bootstrap de imagen, el healthcheck de contenedor o el volumen arrancan igual. El arranque productivo requiere TLS y pruebas independientes de backups, restauración, métricas y rotación. La importación de realm en arranque no actualiza uno existente. [Comandos y alternativas](../backend/KEYCLOAK_LOCAL.md#alternativas-de-validación)

## Propuesta para la Fase 2.0.3.1-B

1. **Cerrar prerrequisitos.** Ejecutar Compose con el digest fijado en Linux ARM64 y AMD64. Confirmar salud, red, importación, segregación de credenciales, reinicio y persistencia de desarrollo. Aprobar parámetros de sesión y versión de dependencias del piloto.
2. **Integrar el protocolo en Express.** Una vez autorizado, probar un cliente OIDC mantenido y fijado con Node 24, Express 5 y TypeScript. Implementar descubrimiento de un emisor permitido, transacción prelogin de un solo uso, canje confidencial, validación de firma, audiencia, nonce y tiempos. Hacer que el adaptador entregue una identidad normalizada al módulo, sin pasar tokens o datos declarados por el navegador como identidad.
3. **Incorporar vínculo y sesión por alcance autorizado.** Confirmar cómo vincular el par verificado de emisor y sujeto al UUID, con alta sintética controlada. Si se autoriza persistencia, separar vínculos, estado administrativo y Store; establecer revocación y evitar que la concurrencia restaure sesiones cerradas. Exponer exclusivamente las rutas técnicas de [identidad](../backend/IDENTIDAD.md#contratos-http-candidatos).
4. **Aceptar con evidencia.** Exigir inicio exitoso de una persona ficticia vinculada, reuso rechazado, rechazo de sesión vencida o usuario inactivo, prueba de CSRF y revocación, cookie segura, logs sin secretos y las 65 pruebas previas. Mantener la autorización de recursos, auditoría, portal y móvil en las fases que correspondan.

## Git

`main` está diez commits por delante de `origin/main` y el índice está vacío. La Fase 2.0.3.1-A sigue en el árbol de trabajo. No se creó su commit, no se ejecutó push y no se inició 2.0.3.1-B.

# CBC-LAB · Fase 2.0.3.2-D · Cierre de autenticación

- Fecha de ejecución · 10 de diciembre de 2026, Ciudad de México
- Candidato funcional · `d3e2b229d66a6468150cc036b6364d9eb6f0bae0`
- Alcance · Piloto sintético en Linux ARM64
- Estado · Cierre técnico aprobado y consolidado para desarrollo sintético local en ARM64

## Dictamen

La infraestructura de autenticación queda técnicamente validada para desarrollo sintético local en Linux ARM64. El backend resuelve el UUID interno a partir de una sesión válida, verifica la vigencia y el estado administrativo y aplica revocación local y federada con persistencia en PostgreSQL. Chromium comprobó el ingreso real, el aislamiento entre sesiones y la degradación ante fallos. La aplicación React conserva su experiencia demostrativa.

La frontera de identidad está preparada para diseñar la integración de 2.0.4 por actor, acción, recurso y laboratorio. Las asignaciones organizacionales y el selector de sede quedan fuera del contrato de permisos. El catálogo de acciones, las reglas y las autoridades de aprobación requieren confirmación. La fase 2.0.4 permanece pendiente de alcance y autorización expresa. [Contrato efectivo](../backend/IDENTIDAD.md) · [Propuesta de integración](../backend/SEGURIDAD_Y_AUDITORIA.md#contrato-de-integración-propuesto-para-204)

La ausencia de autorización efectiva entre sedes, el procedimiento administrativo aún no operativo, la posible pérdida de avisos federados y las condiciones de seguridad y operación del destino impiden usar esta evidencia como aceptación de producción o aval para tratar datos reales. AMD64 nativo y CI remoto permanecen pendientes. [Modelo de amenazas](../backend/AMENAZAS_IDENTIDAD.md) · [Matriz de preproducción](../backend/REQUISITOS_PREPRODUCCION.md)

## Inventario efectivo

| Componente | Implementación y garantías observadas |
| --- | --- |
| Composición Express | `apps/api/src/server.ts` monta casos de identidad y cierre federado sobre la fábrica `app.ts`. Escucha en loopback, puerto 3001 por defecto. Liveness y readiness en `/api/v1/health` y `/api/v1/ready`. `problemas.ts` y `registroTecnico.ts` acotan errores y correlación. |
| Dominio y aplicación | `identidad/dominio/modelo.ts` mantiene actor, sesión, federación y errores. `aplicacion/puertos.ts` define puertos de proveedor, vínculos, prelogin, sesiones y cierres. `aplicacion/identidad.ts` implementa inicio, retorno, autenticación y salida. `aplicacion/cierreFederado.ts` valida y solicita revocación. |
| Adaptadores | `infraestructura/oidc.ts` usa openid-client 6.9.1 para discovery, PKCE, OIDC y restricciones de destino. `logoutToken.ts` usa jose 6.3.1 para verificación de avisos. `postgres.ts` usa pg 8.23.1 para vínculo, sesiones y deduplicación. Express 5.3.0, TypeScript 7.0.2 y node-pg-migrate 9.0.1 proceden del lockfile. |
| HTTP | `http/rutas.ts` aplica `exigirAutenticacion` a `actual` y aporta `{ usuarioId, nombre }` y CSRF por separado en Express. `http/cierreFederado.ts` implementa el receptor sin cookie. Son cinco rutas de identidad y dos de diagnóstico. El inventario de entradas, cookies, encabezados, errores, efectos y límites está en el [contrato HTTP](../backend/IDENTIDAD.md#contratos-http-vigentes). |
| Organización | `apps/api/src/organizacion` y PostgreSQL conservan laboratorios, áreas, usuarios y asignaciones. Los casos de uso son internos y no exponen rutas de permisos o administración. |
| Infraestructura local | Keycloak 26.8.2-3 y PostgreSQL 18.7, ambos fijados por digest. Compose desarrollo publica Keycloak en 18080 y PostgreSQL del core en 55432, ambos en loopback. Pruebas de integración usan 18081 y 55433, con Express de prueba en 3101. La base de Keycloak es independiente y el puerto PostgreSQL interno es 5432. |
| Banco HTTPS | Compose privado sin puertos publicados. Chromium 159.0.8154.6 con Playwright 1.65.2 y Node 26.14.0 en Linux ARM64. El host ejecutó Node 26.13.1 y npm 11.20.0. OpenSSL generó el material efímero. El portal HTML del banco y el proxy son infraestructura de pruebas. |
| Fuera de implementación | Frontend definitivo de autenticación, autorización multi-sede, administración operativa de permisos, auditoría funcional, persistencia de formatos, MFA institucional y despliegue de producción. |

### Persistencia, restricciones e índices

| Migración | Esquema y límites |
| --- | --- |
| `202612080001_infraestructura.js` | Crea `cbc_infra.version_infraestructura`. Bootstrap del clúster separa administrador, rol migrador y rol de aplicación. |
| `202612080002_organizacion.js` | Crea tablas de laboratorios, áreas, usuarios y asignaciones. Aplica claves y restricciones de ámbito entre área y laboratorio. Indexa áreas y asignaciones por laboratorio. |
| `202612090001_identidad.js` | `identidad_vinculos` asocia UUID con emisor y sujeto únicos. La FK conjunta de sesión impide vincularla a otro UUID. `identidad_prelogin` usa hash de navegador como PK, state hash único e índice de vencimiento. `identidad_sesiones` usa hash como PK, límites absolutos e inactividad coherentes, e índices por vencimiento, inactividad, revocación parcial y vínculo. Triggers de generaciones invalidan sesiones ante cambios de estado. |
| `202612090002_cierre_federado.js` | Añade emisor, cliente, SID y origen temporal opcional con restricciones de conjunto y FK conjunta al vínculo. Crea índices de sesión por SID y vínculo para sujeto. `identidad_cierres_oidc` deduplica con PK de emisor, cliente y hash de JTI, requiere SID o sujeto e indexa SID, sujeto y corte temporal, y retención por ámbito. |

`cbc_app` tiene lectura de vínculos y permisos acotados de sesión, prelogin y cierres, sin permiso para aprovisionar o modificar vínculos. Las bases de aplicación e identidad usan roles y credenciales distintos. El banco repitió las cuatro migraciones ascendentes. La limpieza de registros de identidad es oportunista y por lotes, sin garantía de depuración en una hora exacta. [PostgreSQL](../backend/POSTGRESQL.md) · [Política de sesiones](../backend/IDENTIDAD.md#política-efectiva-de-tiempos-y-retención)

## TLS, sesiones y revisión de confidencialidad

En el banco, el navegador y Express comparten `https://app.cbc.test:3443`, Keycloak se anuncia en `https://idp.cbc.test:4443` y el receptor federado usa `https://app.cbc.test:4444`. El proxy termina TLS, filtra encabezados de reenvío del cliente y reconstruye los de Keycloak. Express mantiene `trust proxy` en su valor predeterminado y escucha en loopback. Su cliente Node sí valida el TLS saliente de OIDC. Keycloak confía en la CA local y verifica el nombre antes de entregar el aviso. Chromium confía mediante NSS desechable. Los orígenes y destinos se fijan por configuración y los certificados privados y credenciales se generan fuera del repositorio. La regresión HTTP explícita usa loopback y queda separada de la evidencia HTTPS. [Procedimiento del banco](../../infrastructure/https-validacion/README.md)

Chromium y Node rechazaron certificados inválidos y Keycloak rechazó CA ajena, SAN incorrecto y hoja expirada sin entregar HTTP al receptor. Restaurar el certificado válido permitió revocar una sesión nueva. El reinicio real de Keycloak conservó sus claves, cliente y las dos sesiones observadas. Un ingreso nuevo y un cierre selectivo posteriores obtuvieron `401` en el contexto revocado y `200` en el independiente.

La duración medida en un ID token verificado del realm sintético fue **300 s** entre `iat` y `exp`. Se registró únicamente la diferencia en un ensayo auxiliar sobre copia técnica. Sus casos repiten el runner y quedan fuera de los totales. En CBC-LAB el límite efectivo es el menor entre ese `exp` y el plazo absoluto local, cuyo valor predeterminado es 28.800 s. Los 1.800 s predeterminados de inactividad tampoco extienden el límite absoluto. El cliente conserva `use.refresh.tokens=false`.

Se revisaron 49 entradas de archivos cambiados en B y C con inventario de rutas y patrones de secretos y claves. Se cotejaron sin imprimir valores las credenciales efímeras disponibles de las corridas, los registros actuales y los builds. La revisión no encontró material privado incluido en el rango ni en los artefactos examinados. Su alcance se limita a esos objetos, las evidencias accesibles y las comprobaciones practicadas. El incidente de C fue un volcado de un cliente PostgreSQL con credencial efímera sintética en el diagnóstico del banco. D indujo un error de pool y verificó el conteo sin volcado, los 221 eventos técnicos de Express y los resúmenes de los cuatro contenedores sin coincidencias. [Detalle del incidente](FASE_2_0_3_2_C.md#sanitización-y-riesgo-residual)

## Regresión ejecutada en D

| Comprobación | Copia limpia | Árbol principal |
| --- | ---: | ---: |
| Frontend automatizado | 39/39 | 39/39 |
| API automatizada | 31/31 | 31/31 |
| PostgreSQL real | 17/17 | 17/17 |
| Runner ampliado Keycloak y PostgreSQL reales | 17/17 | 17/17 |
| Escenarios del banco HTTPS | 16/16 | Los 66 archivos del manifiesto se cotejaron con HEAD |
| Pruebas unitarias de sanitización | 3/3 | Mismo banco consolidado |
| Oxlint, TypeScript, build frontend y backend | Correctos | Correctos |
| Auditoría npm de aplicación | 0 vulnerabilidades reportadas | 0 vulnerabilidades reportadas |
| Auditoría npm de Playwright | Lockfile compartido, 0 vulnerabilidades reportadas | Mismo lockfile |

Son conjuntos distintos. Las 104 comprobaciones de aplicación e integración se repitieron en el árbol principal para detectar efecto de pendientes locales, sin contarlas como casos independientes. Los escenarios HTTPS, el filtro y los cotejos de Git se registraron aparte. El banco ejecutó `npm ci` para ambos lockfiles de Node. Las auditorías de npm no cubren imágenes de sistema, componentes Java ni un análisis del despliegue.

La revocación selectiva HTTPS obtuvo el primer `401` a los **282, 52 y 43 ms** con sondeo de 25 ms. Las respuestas tras commit llegaron a 239, 32 y 23 ms. Los dos ingresos medidos duraron 419 y 436 ms. El fallo de entrega dejó **297,031 s de vigencia restante** en PostgreSQL en D, comparables a **296,515 s registrados en C**. El reenvío válido convirtió el siguiente acceso de `200` a `401`. No se observó reintento en 2.400 ms. Estas cifras son vigencia restante y ventana de observación. No establecen una latencia máxima de revocación para fallos ni una garantía de producción. [Matriz de eventos y procedimiento operativo](../backend/OPERACION_DE_IDENTIDAD.md)

## Custodia, alcance documental y transición

`main` permaneció en `d3e2b22`, 15 commits por delante de la referencia local `origin/main`, con índice vacío. Se verificaron `git diff --check` y `git fsck --full --no-dangling`, la identidad noreply, 28 archivos internos ignorados y los dos borradores preexistentes. Se conservó la referencia local de recuperación, el respaldo cifrado en ruta restringida y los informes locales. El catálogo, las rutas explícitas, `findModuleById`, el renderer en borrador y `volcar.py` quedan fuera de D. Los contenedores de ensayo se detuvieron y se conservaron ambos volúmenes.

Los informes de diseño, infraestructura, reconciliación y regresión de 2.0.3.0 a 2.0.3.2-C se consultaron como antecedente. El dictamen se apoya además en el código efectivo y el nuevo ensayo. `IDENTIDAD.md` conserva el contrato vigente y `AMENAZAS_IDENTIDAD.md` el modelo consolidado. Se reutilizan esos nombres para evitar duplicar un contrato y una matriz ya existentes. Se añadieron el manual de operación y la matriz de preproducción. La propuesta de 2.0.4 se integró en el documento de seguridad y auditoría existente.

Los resultados permiten pasar a revisión de la propuesta de autorización. Antes de una implementación, el responsable debe aprobar actores, acciones, recursos y ámbito por sede, reglas de asignación, autoridades de aprobación, tratamiento de denegaciones y criterios de aislamiento. La aprobación del 10 de diciembre de 2026 cubre el cierre local de D. El diseño de autorización se ejecuta por separado bajo el alcance de 2.0.4.0. La publicación remota permanece bloqueada.

| Criterio de cierre | Resultado |
| --- | --- |
| Inventario y contrato de autenticación trazables al código | Cumplido para el commit de referencia. Atributos internos, datos públicos, estados y contratos HTTP documentados. |
| Separación de autorización y auditoría | Cumplido en arquitectura y propuesta. 2.0.4 y 2.0.5 permanecen como fases independientes. |
| Amenazas, revocación y requisitos productivos | Cumplido como caracterización y planificación. Las condiciones de operación con datos reales permanecen abiertas. |
| Regresión reproducible | Cumplido en Linux ARM64 con PostgreSQL, Keycloak y Chromium reales. AMD64 nativo permanece pendiente. |
| Preservación e integridad | Cumplido en las verificaciones de HEAD, índice, exclusiones, respaldo, recuperación, manifiesto y salidas. D queda como cambios documentales locales. |

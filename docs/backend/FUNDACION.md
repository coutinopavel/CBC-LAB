# Fundación local de la API

La Fase 2.0.0 añade el workspace `@cbc-lab/api` en `apps/api/`. El frontend permanece en la raíz, sus pruebas siguen en Vitest y usa su repositorio en memoria. Un solo `package-lock.json` fija ambas instalaciones. La Fase 2.0.1 incorpora la [infraestructura PostgreSQL](POSTGRESQL.md). Los contratos compartidos quedan para fases posteriores.

| Archivo | Responsabilidad |
| --- | --- |
| `apps/api/src/configuracion.ts` | Lee las variables técnicas y valida opciones antes de iniciar escucha. |
| `apps/api/src/app.ts` | Crea Express, define cabeceras, correlación, límites JSON, salud, readiness y fallback 404. |
| `apps/api/src/problemas.ts` | Traduce errores a `application/problem+json` con un código estable y correlación. |
| `apps/api/src/registroTecnico.ts` | Registra eventos técnicos JSON con campos seleccionados. |
| `apps/api/src/server.ts` | Abre escucha local y gestiona señales, errores de arranque y cierre acotado. |
| `apps/api/test/` | Pruebas unitarias y solicitudes HTTP contra loopback con puertos temporales. |

## Comandos

Ejecutar desde la raíz con Node 24.15 o posterior dentro de la rama 24 y npm 11. La API también admite la rama 26.

| Comando | Uso |
| --- | --- |
| `npm ci` | Instalar desde el lockfile. |
| `npm run dev:api` | Arrancar con observación de archivos, usando TypeScript nativo de Node. |
| `npm run build:api` | Generar ESM en `apps/api/dist/`. |
| `npm run start:api` | Ejecutar la compilación local. |
| `npm run typecheck:api`, `npm run lint:api`, `npm run test:api` | Validar API. |
| `npm run dev`, `npm run build`, `npm run typecheck`, `npm run lint`, `npm run test` | Comandos del frontend. |

La configuración se documenta en [`.env.example`](../../apps/api/.env.example). Los scripts de desarrollo y arranque pueden cargar un archivo `.env` del workspace. Las variables del proceso tienen precedencia. La configuración HTTP tiene estos valores predeterminados. La [configuración de PostgreSQL](POSTGRESQL.md#roles-técnicos-y-credenciales) exige la contraseña del rol de aplicación al iniciar.

| Variable | Valor predeterminado y rango |
| --- | --- |
| `CBC_API_HOST` | `127.0.0.1`. Único valor permitido en la fase. |
| `CBC_API_PORT` | `3001`, entero entre 1 y 65535. |
| `CBC_API_JSON_LIMIT_BYTES` | `16384`, entero entre 1 y 1048576. |
| `CBC_API_SHUTDOWN_TIMEOUT_MS` | `5000`, entero entre 100 y 30000. |

El proceso valida la configuración antes de escuchar. En `SIGINT` o `SIGTERM` deja de aceptar conexiones y concede tiempo a las activas. Si se agota el plazo, cierra las conexiones restantes y termina con código de error.

## Contrato vigente

```sh
curl -i http://127.0.0.1:3001/api/v1/health
```

La respuesta exitosa es `200` con `{"estado":"ok"}`. El alcance es la disponibilidad del proceso HTTP. Las solicitudes enrutadas por Express reciben `X-Request-Id` generado por la API y `Cache-Control: no-store`. No se confían IDs entrantes. Los errores 400, 404, 413, 415 y 500 devuelven un problema estructurado. Los logs registran método, estado, duración y correlación, más el código estable para errores. Excluyen rutas, payload, cabeceras y mensajes internos. El formato documentado es JSON UTF-8 sin compresión. El límite se aplica a transferencias JSON con o sin longitud declarada. El parser HTTP de Node puede rechazar una solicitud antes de Express. [Express 5](https://expressjs.com/en/5x/api/) · [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)

La API tiene alcance local. Persistencia de formatos, identidad, autorización, auditoría de negocio y rutas de captura quedan pendientes de las fases correspondientes. [Contratos futuros](API.md)

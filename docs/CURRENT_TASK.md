# Fase 2.0.3.2-C · Validación HTTPS en Chromium

| Ámbito | Estado |
| --- | --- |
| Base de trabajo | B aprobada y consolidada localmente en `58a470cedd11c1e0ed1cffddc87fa520beac7639`. |
| Alcance autorizado | Infraestructura sintética local y comprobación con Chromium, Express, PostgreSQL y Keycloak sobre HTTPS. Incluye TLS, OIDC, cookies, CORS, CSRF, revocación y regresión integral. |
| Criterios de aceptación | Flujo en navegador con confianza TLS comprobada, sesión persistente, protección de cookie y CSRF, revocación local y federada, aislamiento por sesión y evidencia reproducible. |
| Revisión final | TLS saliente, reinicio real, sanitización y regresión definitiva según los criterios autorizados. [Informe de C](reports/FASE_2_0_3_2_C.md) |
| Consolidación local | Autorizada para los cambios de C, condicionada a los criterios verificados. |
| Publicación remota | Bloqueada. |
| Fase D | Pendiente de alcance y autorización expresa. |

El alcance conserva el frontend operativo, la reconciliación A.2, los cambios locales preexistentes y la custodia de archivos internos. La sesión actual conserva el cliente sin refresh tokens y la expiración local de respaldo. [Informe de B](reports/FASE_2_0_3_2_B.md)

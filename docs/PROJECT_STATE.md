# Estado del proyecto CBC-LAB

## Base técnica

El motor de Formatos de Fase 1.2 quedó consolidado localmente en `431dd64`, con la Fase 1.1 como base en `33fc62b`. La infraestructura de agentes quedó consolidada en `2e22ad7` y el dictamen aprobado de la Fase 1.3.0 en `95dbd5e`. El piloto de Fase 1.3.1 quedó consolidado en `e780e9c`. El diseño de 1.3.2 quedó aprobado y consolidado en `50ff237`. La fundación del backend quedó consolidada en `26d2199`. La infraestructura PostgreSQL quedó consolidada localmente en `b3e491f`. El núcleo organizacional de la Fase 2.0.2 quedó aprobado y consolidado localmente en `8ad2768`. La Fase 2.0.3.0 completa el diseño documental de identidad, pendiente de decisión. Consulta [CURRENT_TASK.md](CURRENT_TASK.md) para el alcance autorizado y [ROADMAP.md](ROADMAP.md) para el estado de las fases.

| Área | Estado actual |
| --- | --- |
| Aplicación | Dashboard, 19 rutas de módulo, 404, navegación adaptable y contexto visual de sede. Dieciocho módulos conservan la vista genérica. |
| Formatos | Tres especificaciones sintéticas usan el mismo renderer, validación declarativa, condiciones, grupos repetibles y tablas. Los borradores se asocian a plantilla, versión y sede. El piloto muestra metadatos documentales provisionales y un folio sintético al guardar. |
| Simulación | Dashboard, perfil, catálogos y registros de demostración. La sede filtra visualmente los registros y los borradores en memoria se pierden al recargar. |
| Validación | Lint, TypeScript y build separados. 39 pruebas de frontend, 14 de API y 12 de integración contra PostgreSQL real. El workflow versionado usa Node 24. La Fase 1.2 comprobó sus pasos localmente y recorrió los tamaños de pantalla acordados en Chromium. |
| Backend | Workspace `apps/api` con Express, liveness, readiness, pool, transacciones y migración técnica. [PostgreSQL](backend/POSTGRESQL.md) El frontend sigue operando con el repositorio en memoria. [Fundación y comandos](backend/FUNDACION.md) · [Contratos futuros](backend/API.md) |
| Organización | Laboratorios, áreas, usuarios internos y asignaciones persistentes con casos de uso internos y rol PostgreSQL acotado. [Modelo](backend/ORGANIZACION.md) |
| Identidad | Evaluación de alternativas y diseño de OIDC y sesiones web. Keycloak es candidato principal y Auth0 respaldo. La selección y la implementación requieren autorización. [Diseño](backend/IDENTIDAD.md) |
| Documentos | Los archivos internos y los derivados quedan fuera del código, Git y build actuales. El primer formato oficial sigue pendiente de confirmación documental. |

## Límites y riesgos

- El cambio de sede y el repositorio en memoria tienen alcance demostrativo. La persistencia de formatos, el aislamiento efectivo, la autorización, las firmas y la auditoría corresponden al backend futuro.
- Los originales permanecen localmente junto al frontend. La reubicación requiere autorización. El nombre anterior de una carpeta de exportación permanece en el historial previo al punto `33fc62b`. Los informes evitan repetir ese identificador.
- La captura estructural del piloto anonimizado encaja en el motor. El encabezado con metadatos oficiales, la trazabilidad operativa y el código documental dependen de decisiones pendientes. [Informe de Fase 1.3.0](reports/FASE_1_3_0.md)
- La ejecución de Compose en Docker, la compatibilidad efectiva en ARM64 y AMD64 y la validación remota de CI siguen pendientes. Las diferencias entre otras superficies o versiones de Codex requieren verificación en su entorno respectivo.

Detalles en [estado del frontend](../src/ESTADO_ACTUAL_CBC_LAB.md), [motor de formatos](formatos/MOTOR_DE_FORMATOS.md) y [archivos internos](ARCHIVOS_INTERNOS.md).

## Fase 2.0.3.2-C

Chromium, Keycloak, Express y PostgreSQL se validaron con HTTPS en Linux ARM64. El receptor distingue fallos TLS de respuestas HTTP. El reinicio controlado de Keycloak, la regresión integral y la sanitización cuentan con evidencia reproducible. AMD64 nativo y un perímetro de despliegue quedan pendientes. La autorización de consolidación local cubre C. La publicación remota permanece bloqueada. [Informe](reports/FASE_2_0_3_2_C.md)

## Fase 2.0.3.2-D

El cierre técnico local repitió la aplicación, PostgreSQL, Keycloak y el banco HTTPS en ARM64. El contexto autenticado queda documentado con el UUID interno como actor estable. La revocación depende de la entrega efectiva o de un control local y continúa con expiración acotada. La autorización por sede, la auditoría y un entorno apto para información real siguen pendientes. El cierre de D se aprobó y consolidó para desarrollo sintético local en ARM64. AMD64 nativo, CI remoto y preproducción siguen pendientes. [Informe](reports/FASE_2_0_3_2_D.md)

## Fase 2.0.4.0

Diseño documental entregado para revisión. La arquitectura propuesta combina roles con ámbitos organizacionales y guardas contextuales en el servidor. El UUID autenticado sigue siendo el actor estable. La pertenencia organizacional y el selector de sede aún carecen de efecto sobre permisos. La implementación de autorización y todas sus subfases requieren aprobación expresa. [Informe](reports/FASE_2_0_4_0.md)

## Fase 2.0.4.0-R

La revisión de la beta documenta ocho puestos confirmados y treinta perfiles candidatos. Chofer de entregas corresponde únicamente a Periférico e ITESO. La extensión relacional de puestos se propone como dependencia de las concesiones por área u ocupación. La autoridad exclusiva de administración corresponde al superusuario y queda bloqueada para operación hasta validar auditoría persistente. El diseño revisado incluye el modelo físico candidato, las reglas de vigencia y la frontera de revocación. Se cierra como especificación documental. La implementación espera autorización. [Informe](reports/FASE_2_0_4_0_R.md)

## Fases 2.0.4.1, 2.0.4.1-R y cierre 2.0.4.1-C

La persistencia de autorización multi-sede y su corrección ascendente pasaron validación independiente con ocho migraciones, 139 casos de prueba individuales y 149 resultados del runner. La vista de concesiones registra elegibilidad. Al cierre de 2.0.4.1-C quedaron pendientes el evaluador y la administración operativa y la publicación remota sigue bloqueada. [Informe de cierre](reports/FASE_2_0_4_1_C.md)

## Fases 2.0.4.2 y 2.0.4.2-C

El evaluador RBAC interno y su validación de perfiles se entregan con 191 casos individuales y 202 resultados satisfactorios. La regla técnica de ámbitos queda aprobada para la beta. El evaluador usa una instantánea PostgreSQL por decisión y guardas tipadas. El caso de uso que proteja una escritura deberá coordinar autorización y recurso dentro de la frontera aprobada en 2.0.4.3. Su desarrollo y la publicación remota requieren autorización expresa. [Informe de cierre](reports/FASE_2_0_4_2_C.md)

## Fase 2.0.4.3

La Fase 2.0.4.3-C verificó la reproducción del piloto, las nueve migraciones, la conservación de ACL, la concurrencia y la integración segura con PostgreSQL, Keycloak y Chromium HTTPS en Linux ARM64. El alcance permanece sintético y local. La administración operativa y la publicación remota siguen bloqueadas. [Cierre y evidencias](reports/FASE_2_0_4_3_C.md)

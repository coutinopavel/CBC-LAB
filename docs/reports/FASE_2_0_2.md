# Fase 2.0.2 · Core de dominio organizacional

**Estado** Implementación y validación local completas. Pendiente de revisión y autorización del commit.

## Consolidación previa

La Fase 2.0.1 se consolidó localmente en `b3e491f78c08a22b30f8c5c51f5f37e417f5b504` con el mensaje `feat: establish CBC-LAB PostgreSQL infrastructure`. Su padre es `26d21995e799b5f2815d933f0c2e91c3be9567f8`. Antes del commit pasaron lint, tipos, builds y las 58 pruebas, incluidas siete de integración contra PostgreSQL 18.7 real. El índice revisado incluyó las 35 rutas autorizadas. Los 28 archivos internos y los dos borradores preexistentes quedaron fuera del commit.

El arranque efectivo mediante Docker Compose, la validación nativa de sus contenedores en Linux ARM64 y AMD64 y la ejecución remota de GitHub Actions permanecen pendientes. Para PostgreSQL se usaron clústeres locales temporales en macOS ARM64 con binarios de PostgreSQL 18.7 y el SQL de inicialización. La validación de manifiesto Compose registrada en 2.0.1 permanece como evidencia independiente.

## Arquitectura y contratos

El módulo `apps/api/src/organizacion` separa dominio, aplicación e infraestructura. Los casos de uso dependen de repositorios tipados y reciben un generador de UUID. La composición PostgreSQL usa el pool existente para operaciones individuales y el mismo cliente para cada transacción. El servidor Express mantiene sus rutas técnicas. [Responsabilidades y contratos](../backend/ORGANIZACION.md#capas-y-contratos)

| Entidad | Datos y cardinalidad |
| --- | --- |
| Laboratorio | UUID y nombre. Puede tener cero o más áreas y asignaciones. |
| Área | UUID, nombre y un laboratorio obligatorio. |
| Usuario interno | UUID y nombre administrativo. Puede tener cero o más asignaciones. |
| Asignación | UUID, un usuario y un laboratorio. El par es único aunque la asignación esté inactiva. |

Las cuatro entidades tienen estado y fechas administradas por PostgreSQL. Se pueden crear, consultar por ID y activar o desactivar. Las áreas se listan por laboratorio y las asignaciones por usuario o laboratorio. El modelo conserva referencias de entidades inactivas. Las listas por laboratorio aplican un filtro de consulta. La autorización por sede corresponde a su fase específica. [Modelo relacional y reglas](../backend/ORGANIZACION.md#modelo-conceptual-y-relacional)

### Decisiones de implementación

- Se conservó el esquema físico ya aprovisionado `cbc_infra` con un prefijo de módulo para evitar ampliar privilegios de creación en la base. La migración `202612080002_organizacion.js` agrega cuatro tablas, dos índices por laboratorio y un trigger de fecha. Las FK usan `RESTRICT` en borrados y cambios de clave.
- El rol migrador controla el esquema. El rol de aplicación tiene lectura, inserción por columnas y actualización de `estado`. Quedan fuera de su concesión el borrado, la escritura directa de fechas y la modificación del esquema.
- Las claves y el par único arbitran conflictos directamente en PostgreSQL. Las violaciones conocidas se traducen a errores de dominio sin incluir el diagnóstico del driver. Los nombres carecen de unicidad y se limitan técnicamente a 120 caracteres.
- Cada estado es independiente. Se puede reactivar una asignación existente con su mismo UUID. La baja operativa, la vigencia efectiva y la conservación de un historial completo de estados requieren decisiones en fases posteriores.
- Las skills de arquitectura, backend, desarrollo, base de datos, seguridad, testing, documentación, Git y gestión de fases cubrieron el incremento. Se reutilizó `cbc-lab-database` sin cambios y no se añadieron dependencias. Codex CLI detectó las diez skills habilitadas desde la raíz y `apps/api`.

## Archivos y validación

| Ruta | Cambio |
| --- | --- |
| `apps/api/src/organizacion/` | Cuatro archivos nuevos para entidades, puertos, casos de uso y adaptador. |
| `apps/api/migraciones/` | Una migración nueva. La migración técnica de 2.0.1 conserva su contenido. |
| `apps/api/test/` | Dos archivos nuevos para casos unitarios y PostgreSQL. La suite existente registra los casos nuevos y comprueba ambas migraciones. |
| `docs/backend/` | Modelo organizacional y referencias actualizadas de arquitectura, persistencia y PostgreSQL. |
| `docs/` | Estado, roadmap, decisiones, tarea autorizada e informe. |

| Verificación | Evidencia |
| --- | --- |
| Instalación y regresiones | `npm ci --offline --no-audit` en copia limpia con Node 24.23.0 y npm 11.20.0. Lint, typecheck y build correctos en frontend y API. **65 pruebas** distribuidas en 39 del frontend, 14 de API y 12 de integración. Se conservaron las 58 previas. |
| Base limpia y actualización | Una base limpia aplicó las dos migraciones. En otra base, el código consolidado de 2.0.1 aplicó primero su migración y el código actual añadió solo la segunda. Pasaron las 12 pruebas de integración en ambos recorridos. Se verificó la reaplicación sin cambios, el orden del registro y la lectura de la versión técnica. |
| Casos organizacionales | Fixtures con dos laboratorios ficticios, áreas de ambos, usuarios con una, varias o ninguna asignación, y entidades desactivadas. Se verificaron consulta, filtros, referencias ausentes, colisiones, pares duplicados, estados y privilegios por columna. |
| Transacciones | Un caso de uso compuesto confirmó laboratorio y área. Una FK fallida revirtió el laboratorio y el usuario creados en la misma transacción. Se conservaron las pruebas técnicas de recuperación de conexión del pool. |
| HTTP y confidencialidad | Liveness y readiness funcionaron antes y después de detener PostgreSQL, y el proceso cerró por SIGTERM. La revisión de Git y builds confirmó los 28 archivos internos fuera y los dos borradores separados. El frontend y sus tres plantillas quedaron intactos. |

## Límites y riesgos

- Los cambios de estado conservan referencias, pero solo guardan el estado actual y la última modificación. La evidencia de quién cambió qué, y cuándo, requerirá auditoría.
- El rol de aplicación ejecuta consultas en todas las tablas organizacionales concedidas. La autorización deberá validar al actor y el alcance antes de invocar casos de uso. Se deben confirmar las reglas de coexistencia de usuarios, laboratorios y asignaciones inactivos antes de exponer operaciones.
- La migración es ascendente y aditiva. La ejecución en contenedor, la persistencia del volumen y el workflow hospedado conservan las comprobaciones pendientes de la infraestructura anterior.

## Propuesta para la Fase 2.0.3

| Alternativa | Ventaja y condición |
| --- | --- |
| Proveedor institucional o administrado mediante OpenID Connect | Reutiliza altas, bajas, recuperación y MFA del proveedor. Requiere confirmar control del emisor, residencia de datos, disponibilidad, contrato y acceso administrativo. |
| Proveedor OpenID Connect autohospedado | Permite controlar despliegue y datos. Requiere personal responsable de parches, disponibilidad, llaves, respaldo y recuperación. |
| Gestión local de autenticadores en CBC-LAB | Reduce la dependencia de un proveedor externo. Traslada al proyecto custodia, recuperación, MFA, revocación y respuesta ante incidentes. Requiere aprobación y evaluación específicas antes de adoptarse. |

Para un cliente web en el mismo origen, evaluar primero OpenID Connect con Authorization Code y PKCE S256, con intercambio del código en servidor y sesión opaca mediante cookie protegida. Vincular la pareja estable `(issuer, subject)` a un UUID interno por un procedimiento explícito. Evitar vincular por nombre o correo. Aprobar proveedor, provisionamiento, ciclo de baja, revocación, duración de sesión, MFA y recuperación antes de implementar. [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html) · [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html) · [NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html)

**Aceptación propuesta.** Verificar inicio y cierre de sesión con identidades sintéticas; rechazar emisores, audiencias o sesiones inválidos, sujetos sin vincular y usuarios inactivos según la política aprobada; conservar un ID interno estable al cambiar el nombre; impedir que una asignación conceda permisos por sí sola. Probar revocación y expiración y conservar todas las pruebas existentes. La Fase 2.0.3 requiere autorización independiente.

## Estado de Git

`main` está ocho commits por delante de `origin/main`. HEAD es la consolidación de 2.0.1 y el índice está vacío. La Fase 2.0.2 queda en el árbol de trabajo junto con los dos borradores preexistentes. No hubo publicación ni commit de 2.0.2.

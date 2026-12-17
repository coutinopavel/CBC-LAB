# Arquitectura propuesta del backend de CBC-LAB

**Estado** Dirección aprobada de monolito modular con Node.js, Express, TypeScript y PostgreSQL. La Fase 2.0.0 incorporó la [fundación local](FUNDACION.md). La Fase 2.0.1 integra [PostgreSQL técnico](POSTGRESQL.md) en el arranque de la API. La Fase 2.0.2 incorpora el [dominio organizacional](ORGANIZACION.md) con consumo interno. La Fase 2.0.3.0 definió el [límite de identidad autenticada](IDENTIDAD.md). La Fase 2.0.3.1-A prepara [Keycloak y su base aislada](KEYCLOAK_LOCAL.md). La Fase 2.0.3.1-B conecta el proveedor a Express y guarda vínculos y sesiones en la base del core con un módulo de [identidad](IDENTIDAD.md). Las capas y contratos operativos siguientes orientan implementaciones posteriores.

## Arquitectura y dependencias

```mermaid
flowchart LR
    UI["Frontend de Formatos"] --> HTTP["Adaptador HTTP /api/v1"]
    HTTP --> UC["Casos de uso"]
    UC --> DOM["Dominio y validación declarativa"]
    UC --> P["Puertos de repositorio, política, reloj y transacción"]
    PG["Adaptadores PostgreSQL"] -. implementan .-> P
    PG --> DB[("PostgreSQL")]
    BOOT["Composición del proceso Node.js"] --> HTTP
    BOOT --> PG
```

| Capa | Responsabilidad |
| --- | --- |
| Interfaz HTTP | Express recibe solicitudes, aplica límites y autenticación de transporte, valida DTO, traduce cabeceras y respuestas. Un middleware final transforma errores tipados y registra el identificador de correlación. |
| Aplicación | Cada caso de uso autoriza por actor, recurso y sede, orquesta políticas y repositorios, delimita la transacción y proyecta el resultado. |
| Dominio | Invariantes y transiciones del módulo. Reutilizar la validación TypeScript pura de esquemas y capturas cuando se extraiga a un límite compartido aprobado. Las consultas, sesiones, HTTP y PostgreSQL quedan en aplicación o adaptadores. |
| Adaptadores | Traducen puertos a PostgreSQL y al proveedor de identidad, sin propagar errores de infraestructura al cliente. |
| Composición | Carga configuración validada, instancia dependencias, verifica versiones de contrato compatibles y conecta HTTP con los casos de uso. |

El navegador conserva su renderer y validación para retroalimentación inmediata. Un adaptador futuro de su puerto de registros traducirá la revisión a `If-Match`, paginará las consultas y distinguirá ausencia de conflicto. El servidor repetirá la validación contra la versión exacta y verificará la sede desde una política autorizada. El puerto frontend actual se mantiene como base para la adaptación, cuya forma final deberá revisarse al introducir paginación. [Contrato actual](../../src/modules/formatos/aplicacion/registros.ts) · [Contrato REST propuesto](API.md)

| Módulo propuesto | Datos y operaciones propias | Dependencias permitidas |
| --- | --- | --- |
| Organización | Laboratorios, áreas, usuarios internos, asignaciones y estados administrativos. | Dominio puro. Casos internos mediante puertos de persistencia. |
| Identidad y acceso | Identidad federada y sesiones en 2.0.3.1-B. Políticas de acceso en una fase posterior. | El adaptador verifica OIDC y el vínculo mediante las referencias y el estado del usuario interno. El dominio desconoce Express, PostgreSQL y el proveedor. |
| Equipos | Identidad, sede y área del equipo. | Referencias de Organización. |
| Plantillas | Identidad estable, publicación y consulta de versiones. | Organización y políticas de acceso para disponibilidad. |
| Registros y folios | Borrador, estado, revisiones y eventual asignación de folio. | Versiones de Plantillas, ámbito de Organización y política de Identidad. |
| Auditoría | Recibe eventos trazables y aplica política de consulta y retención. | Recibe identificadores y proyecciones en contratos de evento. Carece de dependencia en las implementaciones de los módulos emisores. |
| Trazabilidad operativa futura | Lotes, unidades, contenedores y movimientos, si el dominio los confirma. | Referencias explícitas y contratos estables. Los formularios no son el inventario operativo. |
| Logística futura | Entregas, intentos de despacho, custodia, evidencias e incidencias. El seguimiento geográfico se limita a entregas activas autorizadas. | Contratos de pedidos, lotes y registros, autorización y auditoría. Adaptadores independientes para choferes propios y proveedores externos desde el backend. [Diseño conceptual](LOGISTICA_Y_TRAZABILIDAD_GEOGRAFICA.md) |

Las dependencias integran casos de uso mediante puertos públicos. La coordinación entre módulos utiliza una unidad transaccional compartida cuando sus invariantes deben confirmarse juntos. Cada módulo controla escrituras de sus propios datos. La consulta de auditoría y sus permisos se diseñan como un caso de uso independiente.

## Evaluación del stack

- **Node.js y TypeScript.** Facilitan reutilizar lenguaje y lógica del motor. La fundación usa Node 24 como referencia de CI y TypeScript 7.0.2 del repositorio. Fijar límites de cuerpo y complejidad para mantener acotadas las validaciones.
- **Express.** Ofrece un adaptador HTTP delgado con routers y middleware explícitos. Centralizar 404, validación y errores. La fundación utiliza Express 5.3.0 y el middleware final traduce errores HTTP técnicos. [Guía de errores de Express](https://expressjs.com/en/guide/error-handling/)
- **PostgreSQL.** Encaja con las relaciones de sede, revisión y folio, y admite JSONB para capturas versionadas. La estrategia de almacenamiento se compara en [Modelo y persistencia](MODELO_Y_PERSISTENCIA.md).

## Puertos y configuración

`RepositorioPlantillas` consulta la pareja exacta y entrega versiones publicadas. `RepositorioRegistros` expone lecturas acotadas por sede, paginación y escritura condicional por revisión. `RepositorioFolios` asigna o recupera la reserva del ámbito autorizado. `RepositorioAuditoria` agrega eventos dentro de la transacción del caso de uso. Los puertos devuelven resultados tipados de ausente, conflicto o éxito y aceptan el contexto transaccional de la aplicación. El repositorio no decide permisos.

Configuración propuesta por entorno con validación al arranque. Definir origen permitido, identidad, conexión, tiempos, tamaño de solicitud y política de registro. Separar credenciales del repositorio y usar identidades distintas para ejecución, migración y lectura de auditoría. En desarrollo y pruebas usar datos sintéticos. Infraestructura, despliegue y versiones requieren una decisión posterior.

**Aceptación futura.** Un caso de uso de guardado conserva ID de plantilla, versión, sede y revisión al pasar del adaptador en memoria al adaptador HTTP. Una solicitud fuera de la sede autorizada no consulta ni modifica registros. Una falla inesperada llega como error genérico sin exponer una traza o una consulta.

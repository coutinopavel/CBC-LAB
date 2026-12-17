# Autoridad administrativa reservada

Propuesta de 2.0.4.4-A para revisión. El monolito conserva el módulo de Autorización y la evaluación RBAC operativa. La autoridad reservada habilitaría actos de administración de acceso con sus propias condiciones. Cada acceso de negocio seguiría usando actor, acción, recurso canónico, sede, área y guardas. [Administración de permisos](ADMINISTRACION_DE_PERMISOS.md) · [Aislamiento multi-sede](AISLAMIENTO_MULTI_SEDE.md)

## Responsabilidades

```mermaid
flowchart LR
    F["Interfaz futura en español"] --> A["Casos de uso administrativos"]
    I["Identidad verificada y vínculo OIDC"] --> A
    A --> D["Dominio: autoridad, invariantes y política de cambios"]
    A --> U["Unidad de trabajo y puertos"]
    U --> P["Adaptador PostgreSQL administrativo"]
    P --> J["Organización, Autorización y evidencia"]
    I --> R["Evaluador RBAC operativo"]
    R --> O["Recursos de negocio con ámbito canónico"]
```

Identidad entrega un contexto interno verificable. Organización es dueña del usuario, sede, área, asignación, adscripción, ocupación y puesto. Autorización es dueña de rol, permiso, catálogo, política, concesión y designación reservada. La aplicación orquesta la transacción y el adaptador traduce SQL. El dominio trabaja con identificadores, criterios tipados y reloj inyectado. La evidencia persistente se consume mediante un puerto en la unidad de trabajo. El router futuro no llamaría repositorios directamente.

| Principal | Autoridad administrativa | Acceso a recursos |
| --- | --- | --- |
| Usuario autenticado con roles, puestos o asignaciones | Ninguna por esos atributos. | Solo permiso RBAC vigente en su ámbito y con sus guardas. |
| Usuario con designación vigente, identidad elegible y contexto reforzado | Operaciones administrativas expresamente admitidas. La revisión vigente se comprueba en cada solicitud. | Conserva la misma evaluación operativa que cualquier actor. |
| Titular designado con sesión vencida, usuario inactivo, vínculo revocado o contexto insuficiente | Denegación. | Se aplica la autenticación y RBAC según el estado efectivo. |
| Autoridad de recuperación autorizada institucionalmente | Ceremonia acotada para restablecer autoridad y custodiar evidencia. Sin acceso al flujo ordinario. | Ninguna prerrogativa de negocio. |
| Administrador de Keycloak, operador de PostgreSQL o credencial técnica | Responsabilidades del proveedor, infraestructura o adaptador. | Un privilegio técnico nunca acredita una designación o identidad humana. |

El actor se obtiene de la sesión y el vínculo validado por el servidor. Los UUID de entrada identifican objetos o destinatarios. La designación es independiente de nombres, puestos, claims de grupos, catálogo y selección visual. El control ordinario de nombres reservados protege claridad del catálogo. La autoridad real proviene de su fuente separada y de la validación transaccional.

## Designación y elegibilidad

Las migraciones ya crean `aut_designaciones_reservadas` y `aut_designacion_revisiones`: identidad vinculada al usuario, referencia única, PK de designación y revisión, estados `activa` y `retirada`, y fechas finitas con intervalo ordenado. Actualmente faltan puntero canónico, política de duplicados por persona, regla operativa de transición, guardas del último titular y consumidor en la aplicación. `cbc_app` carece de acceso a ambas tablas. La existencia de estas tablas solo acredita el modelo físico inicial.

Se propone un puntero de revisión vigente con integridad referencial y avance condicionado. Una designación identifica un periodo de autoridad de una persona. Una retirada es terminal para esa designación. Una nueva alta requeriría acto explícito. La elegibilidad exige usuario y vínculo activos, generaciones vigentes y revisión activa que cubra el reloj PostgreSQL. La autoridad recuperable añade un vínculo verificado e independiente, habilitado para autenticación reforzada y validado mediante la política de recuperación. Una indisponibilidad exterior a CBC-LAB queda fuera de la garantía de la fila. Los estados efectivos de expiración e inelegibilidad se derivan, sin reescribir la revisión.

```mermaid
stateDiagram-v2
    [*] --> Programada: designación aprobada para el futuro
    [*] --> Activa: designación inmediata
    Programada --> Activa: inicio y elegibilidad
    Programada --> Retirada: retirada explícita
    Activa --> Retirada: nueva revisión terminal
    Activa --> Vencida: fin del intervalo
    Activa --> Inelegible: baja o cambio de generación
    Inelegible --> Retirada: cierre explícito
    Vencida --> Retirada: cierre explícito
```

## Contexto reforzado y escalamiento

Para toda mutación se propone sesión administrativa de vida corta del lado servidor, vinculada a sesión ordinaria, UUID, vínculo y generaciones, designación y revisión. El contexto reforzado se emitiría tras prueba reciente validada en el backend. Para decisiones de alto impacto se liga una confirmación de un solo uso al hash canónico del acto, ámbito, revisiones, huella del impacto y expiración. Un cambio de designación, sesión, vínculo, objetivo o efecto obliga a obtener nueva confirmación. La emisión, uso y revocación del contexto tendrían atribuciones separadas de la escritura de sesiones ordinarias.

El contrato OIDC actual usa `iat` y limita la sesión por `exp` del ID token. La fecha de creación local y `iat` carecen de garantía de antigüedad de autenticación. La propuesta requiere revisar `max_age`, `auth_time` validado y política del proveedor para `acr` o evidencia equivalente de MFA. Los valores aceptables, factores, ventanas y recuperación están pendientes. Origen exacto, CSRF, revalidación de sesión, revisión esperada, confirmación crítica y límites por actor/origen se aplican del lado servidor. Un logout no entregado puede dejar viva la sesión ordinaria hasta el vencimiento. La baja local, el cambio de generación y la expiración administrativa limitan independientemente el contexto privilegiado. [Identidad](IDENTIDAD.md) · [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html)

Controles indirectos:

- **Catálogo y política.** Admitir solo una enumeración del servidor con módulo, acción, recurso, ámbito y guardas compatibles. Versiones de política y catálogo inmutables tras preparar. Rechazar referencias reservadas, comodines y nuevas capacidades sin perfil soportado. La vista previa vincula diffs efectivos, revisiones y ámbitos. Ofrecer una política vacía o desactivación como cambio crítico, sujeto a confirmación del impacto.
- **Concesiones.** Resolver actor objetivo, asignación, área, adscripción y ocupación desde persistencia. Una concesión aporta capacidad y ámbito completos. Múltiples roles aportan permisos por separado. Una baja, reactivación, ratificación o traslado preserva generaciones y revisiones. Se propone impedir autoampliación operativa directa o vía políticas compartidas y exigir otro titular elegible para cambios críticos que beneficien al actor. El umbral y el caso de un solo titular deben aprobarse.
- **Organización.** Una asignación o puesto no concede permisos. La redistribución, traslado o cambio de dependencia evalúa el impacto y conserva la invalidez durable. Se preservan los perfiles laborales documentados y la disponibilidad de Chofer de entregas solo para Periférico e ITESO. [Organización](ORGANIZACION.md)
- **Lecturas administrativas.** Proyectar solo metadatos necesarios del ámbito del objetivo y el motivo de consulta cuando se requiera. No usar auditoría ni una vista de permisos efectivos para abrir recursos clínicos, biológicos, comerciales u operativos.

## Bootstrap, titular recuperable y recuperación

- **Alta inicial.** Fuera de rutas públicas y seeds ordinarios. Aprobación institucional con custodios independientes propuestos, comprobación del UUID y vínculo, sesión reforzada en Keycloak y alta mediante una capacidad de aprovisionamiento con alcance y plazo acotados. Serializar con la misma barrera de autoridad. Registrar en la misma transacción evidencia del acto y verificar acceso antes de abrir administración. Cerrar y comprobar la inutilización de la capacidad temporal.
- **Autoridades adicionales o transferencia.** Usar el flujo reservado, revisión esperada y prueba reforzada del titular autorizado. Confirmar elegibilidad y disponibilidad de identidad del reemplazo antes de retirar al saliente. Registrar ambos actos coordinados cuando sean parte de una transferencia. Los roles ordinarios quedan fuera de esta ruta.
- **Pérdida o compromiso.** Distinguir reasignación normal de contención urgente. Aislar el acceso administrativo antes de cualquier restitución y permitir suspender una identidad comprometida aunque sea la última. Pasar a modo de recuperación sin mutaciones ordinarias. Invalidar contextos y confirmaciones, revocar sesiones locales y coordinar cierre del proveedor. Usar custodia externa, autorización dual propuesta, credencial efímera de un solo propósito, nueva identidad verificada, evidencia persistente con correlación de incidente, rotación o revocación de accesos de emergencia y ensayo de restauración. Conservar la evidencia incluso si falla el restablecimiento.
- **Responsables.** Keycloak autentica y opera factores y sesiones del proveedor. PostgreSQL conserva designaciones, estados, barrera y evidencia. CBC-LAB aplica autoridad y flujos de estado. Infraestructura custodia acceso de emergencia y restaura el sistema. La organización aprueba quién puede ejercer cada función y cómo se valida disponibilidad.

La garantía formal, la cobertura por vencimiento y los límites ante fallos externos están en el protocolo de concurrencia. El flujo se mantiene conceptual hasta autorizar implementación. [Concurrencia administrativa](CONCURRENCIA_ADMINISTRATIVA.md)

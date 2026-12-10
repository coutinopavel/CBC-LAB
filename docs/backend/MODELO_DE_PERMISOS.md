# Modelo conceptual de permisos

Propuesta relacional para evaluación en el monolito. Define responsabilidades e invariantes para una futura implementación. [Arquitectura](AUTORIZACION.md) · [Base organizacional](ORGANIZACION.md)

La beta parte de una política común y concesiones independientes por laboratorio y área. El [modelo físico candidato](PERSISTENCIA_AUTORIZACION.md) detalla claves compuestas, vigencia, versionado, concurrencia, matriz de desactivación y criterios futuros de PostgreSQL.

## Entidades y relaciones

| Entidad propuesta | Contenido y restricciones |
| --- | --- |
| Rol | ID y clave técnica estable, descripción y estado. Un perfil operativo se representa mediante un rol reutilizable. Separar la revisión del catálogo de sus etiquetas de presentación. |
| Permiso | Capacidad para una acción de un tipo de recurso, con clave técnica única y alcance aplicable. Evitar permisos por campo mientras no exista un requisito de segregación respaldado. |
| Política y versión | Revisión inmutable que identifica relaciones rol–permiso, catálogo efectivo y guardas aplicables. Activación explícita, con una revisión vigente por ámbito de política definido y consistencia entre aplicación y datos. |
| Rol–permiso | Relación única por rol, permiso y versión de política. Restringir combinaciones incompatibles de clase de recurso y ámbito. Retirar mediante nueva versión. |
| Concesión de rol | UUID del actor vinculado a su asignación organizacional, rol, laboratorio y área opcional. Intervalo de vigencia de inicio inclusivo y fin exclusivo, estado y referencia de origen. Una concesión de sede presupone asignación y laboratorio activos. |
| Ámbito | Sede o área comprobada de la sede. El ámbito transversal sería un tipo separado, explícito y limitado a recursos que lo admitan por diseño aprobado. Un valor nulo no otorga alcance global. |
| Puesto y perfil sugerido | Usa el catálogo organizacional y una relación configurable de muchos a muchos con roles sugeridos. Su revisión y vigencia se conservan por separado de la concesión. No se asigna acceso por nombre de puesto. |
| Autoridad administrativa reservada | Designación independiente del catálogo de roles ordinarios, comprobada con UUID interno y estado vigente. [Autoridad y recuperación](ADMINISTRACION_DE_PERMISOS.md#autoridad-reservada-en-el-backend) |
| Historial de cambios | Conservar fechas, revocación y revisiones con responsables y motivos. El historial de configuración no reemplaza la evidencia persistente de auditoría administrativa. La habilitación operativa requiere ambas garantías. |

```mermaid
erDiagram
    USUARIO ||--o{ ASIGNACION_ORGANIZACIONAL : tiene
    LABORATORIO ||--o{ ASIGNACION_ORGANIZACIONAL : delimita
    LABORATORIO ||--o{ AREA : contiene
    ASIGNACION_ORGANIZACIONAL ||--o{ CONCESION : habilita
    ROL ||--o{ CONCESION : asigna
    ROL ||--o{ ROL_PERMISO : agrupa
    PERMISO ||--o{ ROL_PERMISO : integra
    VERSION_POLITICA ||--o{ ROL_PERMISO : versiona
```

Preservar las FK existentes y el identificador estable de asignación. Una futura concesión debe demostrar pertenencia consistente entre usuario, asignación, laboratorio y área, mediante restricciones referenciales o equivalentes verificables en la escritura. Evitar vigencias incompatibles y concesiones activas duplicadas en el mismo ámbito. Consultar por actor, asignación, sede, rol y vigencia requerirá índices medidos con cardinalidades representativas. Fechas y cortes se determinan mediante reloj de servidor. La estrategia de reactivación, versionado y retención se aprueba antes de diseñar migraciones.

## Composición y revocación

- Varios roles pueden aportar capacidades en el mismo ámbito. La composición solo considera concesiones vigentes y nunca combina el permiso de una sede con la asignación de otra. Las guardas de estado y de separación de funciones prevalecen sobre cualquier concesión.
- La beta difiere jerarquías, herencia y lenguajes dinámicos de políticas. Una ausencia de concesión deniega. El administrador de sistemas propuesto es un perfil distinto de la designación reservada. Ninguno obtiene acceso operativo implícito.
- Una baja de actor impide autenticar por el mecanismo de generaciones existente. Una baja de asignación, concesión o sede impide autorizar incluso con sesión vigente. La reactivación de una asignación no debería reactivar automáticamente concesiones retiradas. Definir caducidad, temporalidad y proceso de aprobación con el responsable.
- Cargar permisos desde datos vigentes en cada decisión en la primera versión. La sesión contiene identidad y CSRF, nunca una copia de roles o permisos. Una versión de política y una revisión de concesiones permitirían evaluar caché en un incremento posterior, con invalidación demostrada.
- En mutaciones, alinear decisión y escritura en una misma transacción. Definir orden de bloqueo o versión comprobada de política, concesión y recurso que arbitre una revocación concurrente. Una revocación ya confirmada debe impedir decisiones nuevas. Un cambio detectado antes del commit exige revaluar o abortar. Para operaciones iniciadas antes de la revocación se deberá aprobar la frontera temporal. [Estrategia de aislamiento](AISLAMIENTO_MULTI_SEDE.md)

## Revisión de roles compartidos y concesiones

| Cambio | Impacto y registro |
| --- | --- |
| Definición de rol o relación rol–permiso | Puede afectar a todas las concesiones vigentes que apunten a ese rol en varias sedes. La activación debe usar una revisión explícita e inmutable, mostrar previamente usuarios y ámbitos afectados, y conservar el conjunto anterior. |
| Concesión individual | Cambia un vínculo del actor, su rol, ámbito, vigencia o estado. La revisión de política compartida permanece identificable. Mantener el historial de la concesión, incluido el motivo y la revocación. |
| Asociación puesto–perfil | Cambia una sugerencia versionada. Las concesiones existentes quedan sujetas a sus propias condiciones explícitas. |
| Confirmación y concurrencia | Confirmar con las revisiones sobre las que se presentó el impacto. Una mutación concurrente exige revaluar o abortar. Cambios de política y concesiones confirmados afectan decisiones nuevas aunque exista sesión. El historial se registra junto a la evidencia administrativa antes de habilitar operaciones reales. |

La vigencia es una capacidad de diseño de la beta. El responsable debe aprobar reglas de acceso temporal y de emergencia, procedimiento reservado para designaciones administrativas, alcance transversal, retención y tratamiento de operaciones ya iniciadas. [Matriz preliminar](MATRIZ_DE_AUTORIZACION_PROPUESTA.md) · [Extensión organizacional](ORGANIZACION.md#extensión-propuesta-para-la-beta)

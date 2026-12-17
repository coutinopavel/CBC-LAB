# Privilegios técnicos de administración

Propuesta 2.0.4.4-A. En el estado consolidado, la integridad estructural de PostgreSQL, los privilegios de una conexión técnica y la autoridad humana son controles diferentes.

## Inventario actual

| Superficie | Capacidad efectiva de `cbc_app` | Observación |
| --- | --- | --- |
| Organización y catálogo base | SELECT y escrituras por columnas según tabla. Roles y permisos permiten alta y actualización de estado. Usuarios, asignaciones, puestos, adscripciones y ocupaciones conservan mutaciones históricas acotadas. | Estos caminos deben entrar en el inventario de reubicación. Pueden afectar elegibilidad indirectamente. |
| Política, catálogo versionado y concesiones | SELECT en proyecciones y tablas históricas permitidas. EXECUTE en creación de catálogo/política, activación, concesión y revisión. | La rutina recibe identificadores y revisiones. La integridad que valida no prueba quién autorizó. |
| Designaciones reservadas | Sin SELECT, INSERT, UPDATE, DELETE ni TRUNCATE directo. | Las dos tablas existen y no hay caso de uso ni rutina administrativa pública. |
| Auxiliares | La rutina de bloqueo general, revisión interna y validación de puesto no son ejecutables por el runtime. `aut_generaciones` es de lectura y sí se ejecuta. | Revisar concesiones efectivas, inclusive PUBLIC y membresía, al ampliar el esquema. |
| Piloto sintético | SELECT, UPDATE de contenido y EXECUTE de la rutina acotada de coordinación. | El UUID aportado solo indica filas. El runtime técnico puede modificar contenido sintético directamente. |
| Identidad ordinaria | Privilegios sobre prelogin, sesiones y cierre federado. SELECT de vínculos. | La capacidad sobre sesiones ordinarias es relevante para el modelo de compromiso. Una futura prueba administrativa debe usar una fuente que esa credencial no pueda escribir. |
| Propiedad | El migrador es propietario del esquema y de las rutinas privilegiadas. Runtime y migrador carecen de superusuario, CREATEROLE, CREATEDB y BYPASSRLS. | El migrador tiene las facultades de propietario sobre sus objetos. Su secreto queda fuera del proceso HTTP. |

### Rutinas privilegiadas revisadas

| Familia SECURITY DEFINER | Propietario y ACL | Validación o riesgo residual |
| --- | --- | --- |
| `aut_validar_puesto_sede`, `aut_bloquear_dependencias` | Migrador. PUBLIC y runtime sin EXECUTE directo. | Trigger y auxiliar validan disponibilidad y ordenan filas. La composición que los invoca debe enumerar sus efectos y evitar inversión de bloqueos. |
| `aut_crear_catalogo`, `aut_crear_politica`, `aut_activar_politica` | Migrador. PUBLIC sin EXECUTE, runtime con EXECUTE histórico. | Identificadores, referencias JSON, huella de catálogo, compatibilidad y revisión esperada son verificaciones estructurales. Sin autoridad del actor ni evidencia de administración vigente. |
| `aut_conceder`, `aut_revisar_concesion` | Migrador. PUBLIC sin EXECUTE, runtime con EXECUTE histórico. | Dependencias, estados, generaciones, vigencia y revisión. Los argumentos identifican objetos. El control de autoridad y antiescalamiento aún pertenecerá al caso de uso. |
| `demo_aut_coordinar` | Migrador. PUBLIC sin EXECUTE, runtime con EXECUTE acotado al piloto. | Toma bloqueos y devuelve soportes. Una conexión con esta capacidad puede competir por filas. El presupuesto del adaptador solo cubre las transacciones que lo usan. |

Las rutinas examinadas usan objetos de aplicación calificados, `search_path` fijo y SQL estático. Para futuras rutinas, calificar también nuevas referencias, fijar búsqueda con `pg_temp` al final, revocar EXECUTE a PUBLIC al crear, validar aridad, tipos, límites e identidad de las dependencias y evitar SQL dinámico. Auditar ACL efectivas por columna, propiedad, membresías, `SET ROLE`, privilegios por defecto, esquema y funciones auxiliares. Usar un propietario sin login con privilegios mínimos cuando exista una razón demostrable y se autorice esa evolución. [Definición segura de funciones en PostgreSQL 18](https://www.postgresql.org/docs/18/sql-createfunction.html#SQL-CREATEFUNCTION-SECURITY)

## Matriz objetivo

`cbc_aut_admin` es un nombre provisional. «Rutina» designa una operación SQL concreta con ACL explícita y argumentos acotados. «Infraestructura» representa la cuenta de operación separada y con custodia, sin participación como actor humano de CBC-LAB.

| Capacidad | `cbc_app` | `cbc_aut_admin` | `cbc_migraciones` | Infraestructura |
| --- | --- | --- | --- | --- |
| SELECT | Lectura mínima para identidad ordinaria, recursos y evaluador. Sin evidencia administrativa privada ni contexto reforzado. | Proyecciones administrativas mínimas, por ámbito y finalidad. | Lectura de propietario dentro de cambios técnicos autorizados. | Diagnóstico, backup y restauración con controles de custodia. |
| INSERT / UPDATE | Solo operaciones ordinarias previstas y dependencias legítimas. Retirar escrituras históricas administrativas tras migrar consumidores. | Mediante rutinas aprobadas o permisos de columna estrictamente justificados. | Como propietario durante migraciones y mantenimiento autorizado. | Bootstrap de infraestructura separado. Sin DML ordinario de negocio. |
| DELETE / TRUNCATE | Solo limpieza ordinaria existente de identidad por contrato. Sin TRUNCATE administrativo. | Sin DELETE ni TRUNCATE de autorizaciones, historial o evidencia. | Poder técnico de propietario, restringido por procedimiento. | Restauraciones o mantenimiento excepcionales, bajo autorización. |
| EXECUTE / SECURITY DEFINER | Solo rutinas ordinarias necesarias y piloto mientras esté vigente. Sin auxiliares administrativos. | Solo invocaciones nominales. Las primitivas genéricas históricas dejan de ser públicas para el runtime. | Propietario o gestor autorizado de ACL. | Sin uso interno normal de rutinas administrativas. |
| DDL, GRANT, roles y membresía | Sin CREATE administrativo, ALTER, GRANT ni membresía de roles superiores. | Igual que runtime ordinario. Sin SET ROLE al migrador. | DDL de su esquema. Gestión de roles de clúster reservada a infraestructura. | Creación y rotación de roles técnicos mediante procedimiento externo. |
| Revisiones históricas y evidencia | Lectura mínima ya requerida por el evaluador. Sin escritura directa. | Proyección acotada. Alta de evidencia mediante el contrato atómico. Sin reescritura ni borrado. | Puede cambiar estructura como propietario. Control compensatorio y verificación del historial. | Custodia y restauración con separación de funciones. |
| Activación de políticas, concesión y revocación | Retirar EXECUTE histórico tras verificar consumidores y regresión. | Rutinas explícitas con revisiones y registro en la unidad de trabajo. | Evolución de estructura, sin operar a nombre del actor. | Sin administración de permisos cotidianos. |
| Designación y contexto reforzado | Sin acceso directo o indirecto de escritura. | Lectura y coordinación mínimas. La mutación reservada debe usar una capacidad diferenciada del rol administrativo ordinario. | Evolución del esquema y ACL. | Custodia del flujo de recuperación. Sin designar por acción informal de infraestructura. |

```mermaid
flowchart LR
    subgraph IdP["Proveedor de identidad"]
        K["Keycloak y factores"]
    end
    subgraph App["Proceso compartido del monolito"]
        O["Identidad y runtime ordinario"]
        A["Casos de uso y contexto reforzado"]
        O -->|Referencia de identidad validada| A
    end
    subgraph DB["PostgreSQL y ACL"]
        R["Datos ordinarios y evaluación"]
        W["Mutaciones y evidencia administrativa"]
        D["Autoridad reservada y coordinación"]
        W -->|Verificación y bloqueo| D
    end
    K -->|OIDC verificado| O
    O -->|Pool ordinario| R
    A -->|Pool administrativo acotado| W
    X["Custodia y migración fuera del HTTP"] --> DB
```

Dos pools separan credenciales y limitan el alcance de una filtración aislada. Un proceso comprometido puede alcanzar ambos. Tampoco garantizan autoridad humana si una conexión administrativa permite invocar una primitiva sin comprobaciones. La prueba reforzada persistida debe quedar fuera de la superficie de escritura de identidad ordinaria. Los privilegios técnicos de escritura deben acompañarse de controles de dominio, invariantes y evidencia. El rol migrador y el clúster quedan en la frontera de confianza para cambios de esquema y restauración.

Para B se propone inventariar consumidores y permisos por columnas, probar con fixtures que las ACL objetivo preservan evaluador, sesiones y piloto, y retirar explícitamente accesos sobrantes en una migración ascendente solo si se autoriza. Nunca cambiar una migración histórica aplicada. El tamaño, presupuesto y activación del pool administrativo se definirían con mediciones y límites explícitos. La habilitación requiere una vía operativa de auditoría persistente. [Protocolo transaccional](CONCURRENCIA_ADMINISTRATIVA.md)

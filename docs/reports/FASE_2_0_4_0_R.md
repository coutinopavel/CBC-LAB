# CBC-LAB · Fase 2.0.4.0-R · Organización y administración de permisos para la beta

## Dictamen

La revisión incorpora la decisión del responsable de configurar puestos, roles, permisos soportados y ámbitos sin modificar código fuente. Conserva el RBAC con ámbitos de laboratorio y área y guardas contextuales acotadas dentro del monolito. La autoridad reservada `SUPERUSUARIO` será la única autoridad de administración de accesos. Las asignaciones laborales, los permisos de negocio y la autoridad administrativa tienen mecanismos separados. La dirección arquitectónica queda aceptada para la beta. La especificación física es candidata y permite revisar el alcance de 2.0.4.1. La implementación, las reglas institucionales y la habilitación operativa requieren autorización posterior. [Diseño de autorización](../backend/AUTORIZACION.md)

## Cambios y dependencias

| Aspecto | Diseño revisado |
| --- | --- |
| Modelo organizacional | El esquema actual tiene una sola asignación por usuario y laboratorio. Se propone extenderlo con un catálogo relacional de puestos y ocupaciones ligadas a esa asignación, con posible área de la misma sede, vigencia y estado. Las asociaciones puesto–perfil son configurables y no producen concesiones automáticas. [Organización](../backend/ORGANIZACION.md#extensión-propuesta-para-la-beta) |
| Catálogo beta | Se distinguen ocho puestos confirmados y treinta perfiles candidatos. Chofer de entregas solo corresponde a Periférico e ITESO. La distribución de los otros siete puestos sigue pendiente. Los candidatos carecen de confirmación institucional, incluido Médico Externo, que se estudiará en el portal médico futuro con sus propias reglas de identidad y acceso. [Catálogo](../backend/ORGANIZACION.md#ocho-puestos-confirmados) |
| Persistencia de permisos | Separar puesto, rol, permiso, concesión y política. La fase 2.0.4.1 deberá contemplar primero la extensión organizacional que necesitan las concesiones por área o vinculadas a ocupaciones. Las concesiones limitadas a laboratorio pueden apoyarse en la asignación actual. El diseño conserva UUID internos y FKs existentes y evita una relación 1:1 entre puesto y rol. [Modelo](../backend/MODELO_DE_PERMISOS.md) |
| Versionado, cambios y concurrencia | Una definición de rol compartido puede afectar varias concesiones de distintos laboratorios. Una edición individual cambia solo la concesión seleccionada. Se propone vista previa con impacto, comprobación de revisiones al confirmar y trazabilidad de activación y revocación. El evaluador carga estado vigente en cada decisión nueva, incluso durante sesiones activas. Las mutaciones deben comprobar política, concesión y ámbito en la frontera transaccional. [Versionado](../backend/MODELO_DE_PERMISOS.md#revisión-de-roles-compartidos-y-concesiones) |
| Aislamiento | El caso de uso y el repositorio limitan las operaciones con el ámbito autorizado y la adscripción real del recurso. La pertenencia laboral, el selector de sede, los módulos visibles y la autoridad administrativa no otorgan acceso horizontal de negocio. Se difiere la adopción de RLS como defensa adicional. [Aislamiento](../backend/AISLAMIENTO_MULTI_SEDE.md) |
| Autoridad administrativa | Propuesta de designación especial fuera del RBAC configurable. Solo `SUPERUSUARIO` podrá administrar usuarios internos, puestos, roles, permisos, ámbitos, laboratorios y áreas asignados y políticas soportadas. El backend verifica la designación vigente por UUID. Se analizaron el alta inicial, la recuperación y el bloqueo de bajas concurrentes que dejarían sin última autoridad activa. [Administración](../backend/ADMINISTRACION_DE_PERMISOS.md#autoridad-reservada-en-el-backend) |
| Futuro panel | Se propone integrar una interfaz en español en el módulo Administración, con las 19 superficies del catálogo como referencia para capacidades de recurso y acción. Contempla usuarios, puestos, roles múltiples, ámbitos, vigencia, revocación, permisos efectivos, historial y vista previa. [Panel conceptual](../backend/ADMINISTRACION_DE_PERMISOS.md#panel-administrativo-conceptual) |
| Auditoría | La administración operativa queda bloqueada hasta contar con auditoría persistente validada. Cada mutación debe registrar actor, objeto, acción, antes y después, sede y área, motivo, hora, política y correlación. Se propone reversión transaccional si la evidencia no puede persistirse. Hasta entonces se trabaja exclusivamente con casos internos y fixtures sintéticos. [Condición de habilitación](../backend/ADMINISTRACION_DE_PERMISOS.md#condición-de-habilitación-y-evidencia) |

## Especificación de persistencia y concurrencia

El [modelo físico candidato](../backend/PERSISTENCIA_AUTORIZACION.md) define tablas y atributos de referencia, cardinalidades, PK, FK compuestas, unicidad, índices, estados y vigencias. Las referencias compuestas garantizan que usuario, asignación, laboratorio, adscripción y área correspondan al mismo ámbito. Un ámbito nulo no representa acceso global. Los controles transaccionales cubren elegibilidad, solapamiento, la última autoridad utilizable y activación de política. No se crea ninguna migración.

La beta parte de una política común con permisos versionados y concesiones por sede o área. Se distinguen la revisión de catálogo, el número de revisión de una concesión, la versión de guardas y la referencia de implementación. Los intervalos se evalúan con inicio inclusivo y fin exclusivo. La revocación terminal no revive por reactivar una sede, área, asignación, rol o puesto. La ratificación de una concesión suspendida es explícita y conserva historial. La [matriz de desactivación y reactivación](../backend/PERSISTENCIA_AUTORIZACION.md#desactivación-y-reactivación) documenta las diferencias por entidad.

Se compararon bloqueo explícito, versiones comprobadas, generaciones y niveles de aislamiento. Para la beta se propone `READ COMMITTED` con bloqueos de filas en orden definido, comprobación de vigencia y revisiones y escritura protegida en la misma transacción. El diseño distingue confirmaciones anteriores a la revocación de operaciones pendientes y prevé rollback y reintentos acotados. [Concurrencia y revocación](../backend/PERSISTENCIA_AUTORIZACION.md#concurrencia-y-revocación)

## Secuencia recomendada

| Fase propuesta | Dependencia y condición de salida |
| --- | --- |
| 2.0.4.1 | Extender la organización y modelar permisos, ámbitos y concesiones. Verificar que se conserva una asignación usuario–laboratorio, que un área pertenece a su sede y que los puestos no crean permisos. |
| 2.0.4.2–2.0.4.3 | Implementar, si se autoriza, evaluación y aplicación de permisos de negocio. Probar denegación por defecto, concesiones múltiples por ámbito, separación de funciones y revocación con sesión vigente. |
| 2.0.4.4 | Preparar casos internos de administración con datos sintéticos. Verificar autoridad reservada, historial de revisiones y condiciones de concurrencia sin habilitar panel ni endpoints operativos. |
| 2.0.4.5–2.0.4.6 | Verificar aislamiento y cerrar el alcance técnico. La administración operativa permanece bloqueada aunque las pruebas de autorización hayan pasado. |
| 2.0.5 y habilitación posterior | Validar persistencia e integridad de auditoría administrativa, el rechazo sin evidencia y la recuperación del último superusuario. El panel funcional se propone como incremento posterior a auditoría 2.0.5, tras demostrar que el cambio administrativo revierte ante fallo de evidencia y validar el acceso reservado. Su habilitación requiere una decisión separada. |

La beta prioriza RBAC configurable, ámbitos de laboratorio y área, roles múltiples, mínimo privilegio, denegación por defecto, revocación e historial. Herencia, lenguajes de reglas dinámicos y motores externos quedan diferidos. Las nuevas acciones de negocio solo pueden configurarse cuando la aplicación ya soporte la operación y sus guardas.

## Aprobaciones pendientes

- Confirmar la distribución por laboratorio y área de los siete puestos restantes y cuáles perfiles candidatos se incorporarán.
- Aprobar asociaciones sugeridas, reglas de elegibilidad por ocupación, catálogo de capacidades soportadas, alcance de recursos compartidos y separación de funciones. La matriz de prueba conserva sus perfiles abstractos.
- Confirmar el número de titulares de la autoridad reservada, controles de designación inicial y recuperación, autenticación reforzada y procedimiento para trasladar la autoridad sin perder el último titular utilizable.
- Aprobar tratamiento de accesos temporales, operaciones en progreso y revocación concurrente. Definir qué datos se presentan en la vista previa y quién puede consultar historial.
- Validar retención, alcance de evidencia y condición de activación operativa. Definir de forma separada el alcance futuro del portal médico.

## Criterios, bloqueos y riesgos para 2.0.4.1

El incremento requiere aprobar las extensiones organizacionales, los ámbitos y el modelo físico. Se acepta posteriormente cuando PostgreSQL real bajo fixtures sintéticos demuestre integridad intersede, vigencias y solapamientos, reactivación sin restaurar permisos históricos, reconstrucción de revisiones y revocación concurrente en ambos órdenes. El migrador y el runtime tendrán privilegios separados. El bootstrap sintético debe ser reproducible. [Plan de migraciones y casos de aceptación](../backend/PERSISTENCIA_AUTORIZACION.md#casos-de-aceptación-de-2041)

Los riesgos pendientes son la contención en puntos de coordinación de política o asignación, el incumplimiento del protocolo por escritores alternativos, la restauración sin historial suficiente y la pérdida del último titular por eventos del proveedor de identidad. Antes de producción quedan pendientes autenticación reforzada y recuperación administrativa validadas, retención de historial y auditoría, y pruebas de carga y operación sobre el destino autorizado. Ningún requisito de logística geográfica o Uber Direct integra la beta.

## Validación y estado

Se contrastó el esquema vigente de organización, las restricciones, el catálogo de 19 módulos de HEAD y las listas suministradas. Se comprobó que los cambios autorizados son documentales. Pasaron lint y TypeScript de frontend y API, ambos builds, las 39 pruebas de frontend, las 31 de API, `git diff --check` y `git fsck`. No se repitieron Keycloak ni HTTPS porque los contratos y archivos funcionales no cambiaron. Las pruebas PostgreSQL del modelo candidato aún no existen.

La consolidación documental se identifica por el asunto `docs: define CBC-LAB multi-site authorization architecture` sobre la base `897dd9875d561dd39b5f949a5b9310cb730b83b0`. La entrega registra el hash final. Se excluyen la logística futura, los pendientes del catálogo, los documentos internos, los borradores, el respaldo y los informes ajenos. La publicación remota permanece bloqueada. 2.0.4.1 sigue pendiente de autorización. [Diseño inicial](FASE_2_0_4_0.md)

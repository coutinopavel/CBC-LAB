# Administración de permisos propuesta para la beta

La autoridad administrativa de aplicación se denomina conceptualmente `SUPERUSUARIO`. Es la única autoridad que podrá crear y administrar usuarios internos, puestos y roles, configurar permisos, conceder o revocar roles, modificar ámbitos, asignar laboratorios y áreas, y administrar las políticas de acceso dentro de las capacidades soportadas. Estas funciones permanecen en diseño. [Informe de revisión](../reports/FASE_2_0_4_0_R.md)

## Autoridad reservada en el backend

- La administración parte del UUID interno autenticado. El backend verifica para cada operación la designación administrativa vigente, el estado del usuario y los controles correspondientes. Un puesto, una concesión RBAC ordinaria, un claim de Keycloak o un indicador del navegador carecen de capacidad para otorgar esa autoridad.
- Se propone una designación administrativa separada de los roles ordinarios, con identidad y vigencia propias. El catálogo editable y sus operaciones genéricas quedan fuera del mecanismo de designación. Un rol llamado `SUPERUSUARIO`, una relación rol–permiso, una asociación de puesto o un comodín no elevan a su titular. La eventual gestión de la propia designación requiere un flujo reservado con validación reforzada y controles de recuperación.
- La autoridad es de CBC-LAB. El administrador de Keycloak gestiona el proveedor de identidad. El superusuario de PostgreSQL administra la base y no interviene como actor de aplicación. CBC-LAB ejecutará operaciones mediante sus servicios y roles técnicos acotados, sin exponer credenciales privilegiadas de base al operador.
- La designación administrativa carece de acceso implícito a operaciones biológicas, registros médicos o aprobación de formatos. Toda capacidad de negocio sigue su concesión explícita, ámbito y guardas de separación de funciones, incluidas las que restringen la aprobación de un registro propio.
- Se recomienda preservar una frontera explícita para las mutaciones sensibles y la revocación. La comprobación administrativa y la escritura comparten la transacción y una regla de concurrencia verificable. Una baja confirmada impide nuevas decisiones a favor del administrador revocado, incluso si su sesión sigue activa.

## Alta inicial, recuperación y última autoridad activa

El alta inicial se propone como acto único y controlado de aprovisionamiento, fuera de rutas públicas. Designaría a una persona identificada por su UUID interno y con identidad verificada, mediante una autorización expresa del responsable. Se recomienda registrar evidencia persistente del alta antes de habilitar la administración, emplear cuentas personales y evaluar autenticación reforzada para estos actos. No se prevén contraseñas predeterminadas, cuentas compartidas ni credenciales permanentes en el repositorio.

La recuperación requerirá un procedimiento separado, autorizado y verificable para pérdida de la identidad, restauración o indisponibilidad del último titular. Se propone confirmar la identidad del nuevo titular, limitar y cerrar el acceso de recuperación, invalidar las designaciones o sesiones comprometidas cuando corresponda, y conservar evidencia del incidente y de la restitución. El procedimiento no habilita operaciones ordinarias de permisos ni una vía pública de elevación.

La baja, revocación, caducidad o desvinculación de identidad que dejaría a la aplicación sin una autoridad utilizable deberá bloquearse o coordinarse con el alta de un reemplazo. Se propone comprobar la disponibilidad posterior dentro de una transacción que serialice los cambios concurrentes y aplicar la misma regla a los flujos de baja que controlará CBC-LAB. Las pérdidas de identidad en el proveedor pueden quedar fuera de esa transacción y requieren señales de disponibilidad y recuperación. El responsable debe aprobar el número de titulares, los controles para designar y retirar esta autoridad, la autenticación reforzada y las responsabilidades de recuperación.

## Reautenticación y revocación administrativa

Se propone exigir prueba reciente y ligada a la sesión para designar o retirar autoridad, publicar políticas, cambiar un rol ampliamente compartido, conceder acceso excepcional o ejecutar una recuperación. El backend vincularía la confirmación a la operación, a la revisión mostrada y a la designación vigente. La vigencia de la prueba y el tipo de factor requieren aprobación. El contrato actual de identidad no ofrece por sí solo una garantía de autenticación reciente ni autoriza cambiar la duración de sesiones. Antes de producción se requiere autenticación reforzada validada, con un método y recuperación aprobados.

Ante revocación o compromiso, desactivar primero la designación y la capacidad de operación administrativa, invalidar confirmaciones pendientes y coordinar la revocación de las sesiones afectadas por el contrato de identidad cuando exista una vía autorizada. Una cookie todavía válida no habilita nuevos actos administrativos tras la baja. La pérdida de la última autoridad debe activar el procedimiento de recuperación y conservar evidencia. El perfil de administración de aplicación queda separado de las cuentas del proveedor y del acceso directo a PostgreSQL. [Contrato de identidad vigente](IDENTIDAD.md#contexto-autenticado-efectivo)

## Panel administrativo conceptual

El panel en español se integraría en **Administración** del catálogo actual y usaría los 19 módulos efectivos para navegar por las capacidades soportadas. Cada módulo agrupa permisos por recurso y acción. Los nombres de puestos no crean módulos. La visibilidad del panel es un control de experiencia, con verificación independiente en el backend.

| Vista futura | Capacidades previstas |
| --- | --- |
| Usuarios y asignaciones | Consultar usuarios, seleccionar laboratorios y áreas y comprobar asignaciones vigentes. |
| Puestos | Crear, modificar y desactivar puestos. Consultar adscripción y perfiles sugeridos. |
| Roles y permisos | Crear, modificar y desactivar roles. Configurar permisos soportados por módulo, recurso y acción. Consultar la versión de política. |
| Concesiones | Asignar varios roles, seleccionar ámbitos de sede o área, registrar inicio y fin y revocar accesos con motivo. |
| Permisos efectivos e historial | Consultar de dónde proviene una capacidad, su ámbito, vigencia y guardas. Consultar el historial administrativo con proyección mínima y controles compatibles con la lectura de auditoría. |
| Vista previa y confirmación | Distinguir editar una definición compartida de cambiar la concesión de un usuario. Mostrar usuarios y ámbitos alcanzados, capacidades añadidas o retiradas y cambios de vigencia o estado. Solicitar motivo y confirmación. Validar en el backend las revisiones que sustentaron la vista previa. Si cambian, solicitar una nueva confirmación sobre el impacto recalculado. |

## Condición de habilitación y evidencia

La administración operativa de permisos queda bloqueada hasta disponer de auditoría persistente y verificar sus controles. En las fases previas, los incrementos de administración se limitan a casos de uso internos, fixtures y pruebas sintéticas. No se expondrán panel ni endpoints operativos. Esta condición aplica también a flujos alternos que puedan cambiar concesiones, políticas o la autoridad administrativa.

Cada mutación habilitada deberá registrar UUID del actor administrativo, usuario, rol u otro objeto afectado, acción, estados anterior y posterior, laboratorio y área cuando correspondan, motivo, fecha y hora de servidor, referencia de política e identificador de correlación. La proyección excluirá credenciales, tokens, cookies y datos ajenos al cambio. Se propone guardar la evidencia y efectuar la mutación en la misma frontera transaccional, con reversión si la evidencia requerida falla. El historial de versiones facilita reproducir el estado y el evento administrativo acredita quién lo cambió, cuándo y por qué. [Diseño de auditoría](SEGURIDAD_Y_AUDITORIA.md#evento-de-auditoría)

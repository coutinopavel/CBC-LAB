# CBC-LAB — Fase 2.0.4.3-UI

## Dictamen

Centro administrativo de superusuario implementado para revisión en el frontend demostrativo. HEAD verificado en `086cc8dbb0c7babfe6df705ecd6adcb3f8af190b`. El índice partió vacío y había 51 entradas de trabajo local. Los cambios anteriores del ingreso, el portal médico, los borradores y el catálogo de navegación se conservaron.

## Arquitectura y navegación

React Router registra las vistas administrativas a partir del menú configurado en el módulo y comprueba el perfil demostrativo antes de montar cada una, incluida la ruta de detalle. La entrada operativa Administración conserva `/modulos/administracion` y abre el centro. El menú administrativo agrupa General, Administración y Control, con retorno explícito a Dashboard. Comparte el logo, los tokens CSS y la navegación móvil del armazón existente. La sede seleccionada por el superusuario se conserva al entrar o salir. Las cuentas operativas mantienen su sede fija.

| Ruta | Función |
| --- | --- |
| `/administracion` | Vista general con cuentas, perfiles, sedes y accesos a secciones. |
| `/administracion/usuarios` | Directorio de cuentas con búsqueda y filtros combinables por perfil, sede y estado visual. |
| `/administracion/usuarios/:id` | Detalle de cuenta, rol demostrativo, perfil, sede, área y visibilidad. |
| `/administracion/perfiles` | Catálogo laboral por categoría y clasificación, con búsqueda y estado vacío. |
| `/administracion/permisos` | Edición por cuenta, filtro por perfil, búsqueda de módulos, resumen y confirmación. |
| `/administracion/sedes` | Cuatro sedes, cuentas sintéticas y disponibilidad confirmada por puesto. |
| `/administracion/medicos` | Consulta de la cuenta médica ficticia, sin atributos de contraseña ni acciones operativas. |
| `/administracion/auditoria` | Estado pendiente, sin registros simulados. |
| `/administracion/configuracion` | Alcance y acceso a preferencias visuales. |

`Centro.tsx` compone el inicio y las vistas de apoyo. `Directorios.tsx` implementa cuentas, catálogo y sedes. `catalogo.ts` contiene datos tipados extensibles y asociaciones de cuentas sintéticas independientes. `PermisosDemo.tsx` revisa adiciones y retiros antes de persistir la selección local. Mientras hay cambios pendientes conserva la cuenta seleccionada. Cancelar restaura la última configuración guardada. Cada selección usa los 19 módulos existentes, con Administración reservada al superusuario. Dashboard se conserva como superficie de navegación. Lectura, creación, edición, aprobación y exportación aparecen como referencia, sin acciones configurables.

## Catálogo laboral y cuentas

Los ocho puestos confirmados son Auxiliar de Dosificación, Auxiliar de Bioproceso (Cultivo), Analista de Bioproceso (Aislamiento), Técnico de Laboratorio, Administración, Ventas, Empaque y Chofer de Entregas. Los rótulos Administración, Ventas y Empaque corresponden a los tres puestos de Personal documentados. El catálogo agrupa los otros treinta como propuestos, incluido Médico Externo, separado de los trabajadores internos. El puesto de Chofer de Entregas muestra únicamente Periférico e ITESO. La distribución institucional de los demás puestos y las áreas quedan pendientes. Las asociaciones del directorio son solo de la demo y un puesto carece de permisos implícitos. [Referencia organizacional](../backend/ORGANIZACION.md) · [Datos del catálogo](../../src/modules/administracion-demo/catalogo.ts)

| Cuenta conservada | Perfil mostrado en el acceso | Sede en la demostración |
| --- | --- | --- |
| ID-S-001 | Superusuario | Selector de las cuatro sedes |
| ID-V-001 | Ventas | Puerto Vallarta |
| ID-D-001 | Dosificación | Periférico |
| ID-C-001 | Cultivo celular | ITESO |
| ID-Q-001 | Calidad | Tijuana |
| ID-I-001 | Inventario | Periférico |

Las seis cuentas y sus credenciales demostrativas se conservaron. El directorio lista identidad, perfil laboral, rol, sede y estado de visibilidad sin mostrar contraseñas. El detalle diferencia el área pendiente de la sede asignada y enlaza a la edición de visibilidad cuando corresponde. La cuenta médica existente se consulta aparte. El portal médico y su flujo de pedidos se conservaron byte a byte.

## Archivos

- Nuevos en `src/modules/administracion-demo/`: `Centro.tsx`, `Directorios.tsx`, `catalogo.ts`, `navegacion.ts`, `administracion.css` y `Centro.test.tsx`.
- Actualizados en `src/app/`: `App.test.tsx`, `acceso/PermisosDemo.tsx`, `layouts/AppLayout.tsx` y `router/AppRouter.tsx`.
- Actualizados en `src/shared/components/`: `Sidebar.tsx` y `Topbar.tsx`.
- Documentación: este informe y la nota de estado de la beta.

## Validaciones

- Línea base de frontend de 45 pruebas aprobadas, con las mismas regresiones conservadas tras adaptar la prueba de edición a la nueva navegación y confirmación.
- Regresión final de 54 pruebas aprobadas, con nueve casos adicionales de catálogo, filtros, detalle, revisión y cancelación, acceso directo, sede y cuenta médica. La suite incluye el flujo del portal médico.
- Lint, TypeScript, build y `git diff --check` aprobados. El build contiene recursos del frontend sin documentos internos. Se cotejaron las huellas de navegación operativa, datos de cuentas y portal médico.
- 24 capturas y recorrido en Chromium a 1440×900, 390×844 y 320×700, incluidos tablas, formularios y menú administrativo. Evidencia en el directorio local de capturas entregado con el informe. Se comprobó navegación móvil con teclado, gestión del foco, ausencia de desbordamientos horizontales y restricción de una ruta directa para un usuario operativo.

## Límites y estado Git

La edición aplica preferencias de visualización en el navegador. La autenticación OIDC, el evaluador RBAC, la autoridad reservada, la auditoría persistente y la administración de datos corresponden al backend y sus fases autorizadas. El centro no habilita cuentas, no modifica puestos institucionales, no define áreas y no aprueba médicos. Al cerrar, HEAD e índice siguen en el estado inicial. El árbol reúne 58 entradas, 30 sin seguimiento, incluidas las 51 entradas preexistentes y siete rutas nuevas de esta fase. Los cambios de backend, el portal médico y el catálogo operativo se preservaron. No se hicieron commits ni publicaciones. La Fase 2.0.4.3-UI espera revisión antes de consolidarse.

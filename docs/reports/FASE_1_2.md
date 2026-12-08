# Informe de Fase 1.2 · Motor de formatos dinámicos

**Punto de restauración local** `431dd64df7d90a8e7ca6b1f7a944dfb9c7f4e0f5`, con padre `33fc62b`. La implementación quedó aprobada técnicamente y se consolidó durante la Fase 1.2.1.

## Resultado

Dos plantillas sintéticas de temperatura e inventario usan el motor TypeScript y el renderer común de React. El catálogo admite versiones, la captura valida condiciones y filas y el repositorio en memoria permite crear y editar borradores asociados a sede y versión. Consulta [Arquitectura y contratos](../formatos/MOTOR_DE_FORMATOS.md).

## Evidencia

Pasaron lint, typecheck, 34 pruebas y build. La fase verificó `npm ci` y los pasos del workflow con Node 24, y Chromium a 1440×900, 390×844 y 320×700. La consolidación repitió lint, tipos, las 34 pruebas y build. Los artefactos de producción excluyen los 28 archivos internos identificados. Las dependencias se conservaron.

## Archivos del commit

- **Integración y documentación (11):** `README.md`, `cbc-lab_backup.sh`, `docs/formatos/MOTOR_DE_FORMATOS.md`, `docs/formatos/README.md`, `src/ARQUITECTURA_CBC_LAB.md`, `src/DIAGNOSTICO_TECNICO.md`, `src/ESTADO_ACTUAL_CBC_LAB.md`, `src/MODULOS_Y_FUNCIONALIDADES.md`, `src/app/layouts/AppLayout.tsx`, `src/app/router/AppRouter.tsx` y `src/app/types.ts`.
- **Módulo de Formatos (18, bajo `src/modules/formatos/`):** `aplicacion/registros.ts`; `adaptadores/RepositorioEnMemoria.ts`, `catalogosDemostracion.ts`, `demoFormatos.ts` y `especificaciones/{inventario,temperatura}.demo.json`; `dominio/{RegistroPlantillas,captura,condiciones,esquema,modelo,motor.test,valores}.ts`; `ui/{FieldRegistry,FormRenderer,FormatosPage,FormatosPage.test}.tsx` y `ui/formatos.css`.

Los borradores vacíos preexistentes, las fuentes y las extracciones protegidas quedaron fuera del commit. La persistencia operativa, autorización, auditoría y digitalización oficial permanecen pendientes. Git asignó automáticamente la identidad local del commit.

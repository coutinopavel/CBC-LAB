---
name: cbc-lab-development
description: Implementa cambios frontend autorizados de CBC-LAB con el router, el contexto de sede y los componentes existentes. Úsala para correcciones y nuevas funcionalidades dentro de una fase aprobada.
---
# Desarrollo de CBC-LAB

## Activación y alcance

Úsala para cambios frontend autorizados que llegan a un flujo de usuario. Consulta la skill de Formatos si el cambio afecta el motor declarativo.

## Procedimiento

1. Lee [README](../../../README.md) y [módulos](../../../src/MODULOS_Y_FUNCIONALIDADES.md). Localiza la entrada real en `src/app/router/AppRouter.tsx` y el catálogo en `src/app/config/navigation.ts`.
2. Conserva una sola fuente de rutas. Usa componentes compartidos y los tokens de `src/styles/tokens.css` para mantener diseño, accesibilidad, teclado y respuestas en español.
3. Usa el contexto existente de sede para las vistas que lo requieran. Conserva las protecciones de cambios pendientes cuando se modifique una captura.

## Validación y entrega

Ejecuta lint, typecheck, test y build. Comprueba rutas, estados de error, foco y tamaño móvil en flujos afectados. Resume comportamiento, archivos y casos sin verificar.

## Cuándo detenerse

Solicita autorización si la solución exige ampliar el alcance, cambiar el stack aprobado o sobrescribir trabajo local.

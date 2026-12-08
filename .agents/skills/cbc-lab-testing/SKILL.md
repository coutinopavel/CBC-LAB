---
name: cbc-lab-testing
description: Valida cambios de CBC-LAB con Oxlint, TypeScript, Vitest, React Testing Library, Vite y revisiones de accesibilidad en Chromium cuando aplica.
---
# Pruebas de CBC-LAB

## Activación y alcance

Úsala para pruebas, regresiones, cambios a CI o cierre técnico de una fase.

## Procedimiento

1. Lee [README](../../../README.md), [estado del proyecto](../../../docs/PROJECT_STATE.md) y [workflow](../../../.github/workflows/validacion.yml). Usa el lockfile con `npm ci` para comprobar reproducibilidad en una copia limpia cuando corresponda.
2. Mantén las pruebas de dominio en Node y las de interacción en jsdom con Testing Library. Usa datos sintéticos. Comprueba navegación, teclado y persistencia de la fase en el flujo real.
3. Si cambia la UI, revisa en Chromium el flujo afectado a 1440×900, 390×844 y 320×700. Para cambios de dependencias, comprueba el lockfile y ejecuta `npm audit` cuando corresponda.

## Validación y entrega

Ejecuta `npm run lint`, `npm run typecheck`, `npm run test` y `npm run build` al cerrar una fase. Reporta resultados, entorno y comprobaciones pendientes, incluidas CI remota y navegador cuando apliquen.

## Cuándo detenerse

Informa un fallo ajeno al alcance y solicita autorización si resolverlo exige actualizar dependencias, alterar CI o acceder a servicios o datos fuera del alcance autorizado.

---
name: cbc-lab-backend
description: Trabaja en la fundación Express de CBC-LAB, su workspace apps/api, configuración local, arranque, salud y manejo técnico de solicitudes.
---

# Fundación del backend de CBC-LAB

## Activación y alcance

Usa esta skill al modificar `apps/api`, su arranque local o el enlace de su validación con CI. Lee la [arquitectura](../../../docs/backend/ARQUITECTURA.md) y el [alcance autorizado](../../../docs/CURRENT_TASK.md) antes de introducir rutas o dependencias.

## Procedimiento

1. Mantén la fábrica de aplicación independiente del proceso de escucha. La configuración y la gestión del ciclo de vida corresponden a `server.ts` y `configuracion.ts`.
2. Conserva la escucha local, los límites de JSON y el formato de errores. Genera la correlación en el servidor. Registra únicamente campos técnicos de una lista conocida.
3. Conserva el frontend en la raíz. Usa un lockfile y los scripts dedicados del workspace. Evita importar componentes de interfaz desde la API.

## Validación y entrega

Ejecuta `npm run lint:api`, `typecheck:api`, `test:api` y `build:api`, además de las comprobaciones de frontend para cambios compartidos. Comprueba el endpoint desde loopback y reporta evidencias y límites.

## Condiciones para detenerse

Confirma el alcance si hacen falta rutas operativas, exposición fuera de loopback, persistencia, cambios de CI ajenos a la fase o datos protegidos.

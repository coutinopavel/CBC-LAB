---
name: cbc-lab-database
description: Trabaja con PostgreSQL en CBC-LAB al modificar roles técnicos, pool, transacciones, migraciones o integración y arranque local mediante Compose.
---

# PostgreSQL de CBC-LAB

## Flujo

1. Lee el [alcance autorizado](../../../docs/CURRENT_TASK.md) y el [manual de PostgreSQL](../../../docs/backend/POSTGRESQL.md). Identifica la base, el rol y el propósito antes de ejecutar comandos. Los contenedores de pruebas y desarrollo tienen bases, contraseñas y tiempos de vida diferentes.
2. Usa el rol `cbc_app` durante la ejecución. Usa `cbc_migraciones` desde el comando separado para crear estructuras y conceder permisos concretos. Reserva `cbc_admin` para la inicialización del clúster. Evita incluir credenciales o diagnósticos de PostgreSQL en logs y respuestas.
3. Usa parámetros SQL y conserva el mismo cliente en toda la transacción. Revisa el comportamiento ante errores, conexiones perdidas y resultados de commit inciertos. Mantén el acceso a la base en adaptadores.
4. Agrega migraciones ascendentes en `apps/api/migraciones/`. Conserva el orden y el contenido de las migraciones aplicadas. Revisa permisos, registro, repetición y recuperación en una copia de pruebas.

## Validación y entrega

Ejecuta las comprobaciones de API y la integración contra PostgreSQL real de pruebas. Confirma el destino antes de escribir, conserva los datos de desarrollo y documenta versión, roles, cambios de esquema y evidencia de integración. Distingue el resultado nativo de la prueba del contenedor si Docker no estuvo disponible.

## Cuándo detenerse

Solicita autorización para actuar sobre una base ajena al entorno sintético, ampliar privilegios técnicos aprobados, eliminar volúmenes o aplicar una migración irreversible. Si la integración queda bloqueada, documenta la causa y los pasos pendientes.

# Fase 2.0.1 · Infraestructura PostgreSQL

**Autorización** Fase 2.0.0 aprobada y consolidada en `26d2199`. La autorización actual abarca la infraestructura PostgreSQL inicial de desarrollo y pruebas.

## Alcance

- PostgreSQL 18.7 con Compose local. Base de desarrollo persistente y clúster sintético de pruebas separado.
- Configuración tipada, roles técnicos, pool, tiempos de espera, transacciones, migración técnica inicial y readiness.
- Integración contra PostgreSQL real, validación del frontend y de la API, CI y comandos de operación.
- Skill de base de datos y [evidencia de cierre](reports/FASE_2_0_1.md).

## Restricciones

Usar solo datos sintéticos. Mantener fuera del alcance entidades de negocio, identidad, autorización de recursos, auditoría de negocio, persistencia de formatos, folios oficiales, movimientos, endpoints operativos e integración HTTP del frontend. Conservar las tres plantillas, la discrepancia documental, los borradores y los archivos internos. El commit local autorizado cubre solo 2.0.0. La Fase 2.0.1 queda en el árbol de trabajo y 2.0.2 requiere autorización independiente.

## Criterios de aceptación

- Conservar las 48 pruebas previas y validar lint, tipos y build de ambos paquetes.
- Comprobar conexión parametrizada, disponibilidad y fallos, commit, rollback, liberación, privilegios, destino de pruebas y repetición de migraciones en PostgreSQL real.
- Conservar liveness de la API y responder readiness con 200 o 503 sin revelar conexión ni credenciales.
- Registrar el estado de Compose, CI, Git, confidencialidad y el descubrimiento de la skill. Distinguir las verificaciones locales de las pendientes.

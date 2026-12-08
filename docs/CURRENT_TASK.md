# Fase 2.0.2 · Core de dominio organizacional

**Autorización** Fase 2.0.1 aprobada funcionalmente contra PostgreSQL real y consolidada en `b3e491f`. La ejecución en Docker, la compatibilidad efectiva en ambas arquitecturas y CI remoto siguen pendientes.

## Alcance

- Laboratorio, área, usuario interno y asignación con UUID, integridad referencial y estado administrativo.
- Casos de uso internos para altas, consultas y cambios de estado. Repositorios y adaptadores PostgreSQL, reutilizando pool y transacciones.
- Migración ascendente, separación de roles técnicos, fixtures sintéticos y pruebas unitarias e integración en PostgreSQL real.
- Actualizar el [modelo organizacional](backend/ORGANIZACION.md) y elaborar el [informe](reports/FASE_2_0_2.md) con la propuesta de identidad de la Fase 2.0.3.

## Restricciones

Mantener fuera del alcance identidad autenticada, contraseñas, sesiones, JWT, roles de negocio, autorización efectiva, auditoría, rutas de administración, persistencia de formatos e integración HTTP con el frontend. Conservar originales, extracciones, borradores, discrepancia y plantillas. Usar solo datos ficticios. El commit autorizado cubre 2.0.1. La consolidación de 2.0.2 y el inicio de 2.0.3 requieren autorización independiente.

## Criterios de aceptación

- Conservar las 58 pruebas previas y validar lint, tipos y build.
- Comprobar persistencia, integridad, duplicados, consultas acotadas, estado y transacciones con PostgreSQL real.
- Probar migración limpia y actualización desde la infraestructura anterior. Verificar privilegios del rol de aplicación.
- Registrar alcance, evidencias, estado de Git, riesgos y decisiones pendientes.

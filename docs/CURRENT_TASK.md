# Fase 2.0.0 · Fundación del backend

**Autorización** Diseño de la Fase 1.3.2 aprobado y consolidado localmente en `50ff237`. La implementación autorizada se limita a la fundación técnica de la API. La Fase 2.0.1 permanece como propuesta.

**Estado** Fundación implementada y validada. La consolidación de la Fase 2.0.0 queda pendiente de autorización.

## Alcance

- Mantener el frontend en la raíz e incorporar `apps/api` como workspace con Node.js, Express y TypeScript.
- Crear configuración validada, fábrica de aplicación, escucha solo en loopback, cierre ordenado, seguridad básica, límites de cuerpo, correlación, logging técnico y errores estructurados.
- Implementar `GET /api/v1/health`, pruebas y CI independientes. Justificar la infraestructura de skills necesaria.
- Documentar la dirección técnica y la división de fases en el [roadmap](ROADMAP.md).

## Restricciones

Trabajar exclusivamente con datos sintéticos. Servidor público, PostgreSQL, Docker Compose funcional, migraciones, identidad, autorización, auditoría de negocio, API operativa, persistencia y conexión del frontend permanecen fuera del alcance. Conservar las tres plantillas, la discrepancia documental y los archivos internos. La autorización de Git cubre únicamente el commit local de 1.3.2. El trabajo de 2.0.0 permanece en el árbol de trabajo y la fase siguiente requiere autorización independiente.

## Criterios de aceptación

- Lint, TypeScript, pruebas y build de frontend y API. Conservar las 39 pruebas del frontend.
- Verificar respuesta de salud local, errores sin contenido sensible, límites de cuerpo y arranque y cierre del proceso.
- Verificar la skill del backend, las exclusiones de archivos internos, el historial local y el índice.
- Registrar evidencia, decisiones, limitaciones y propuesta de 2.0.1 en el [informe técnico](reports/FASE_2_0_0.md).

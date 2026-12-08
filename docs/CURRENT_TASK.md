# Fase 2.0.3.0 · Diseño y selección de arquitectura de identidad

**Autorización** La Fase 2.0.2 fue aprobada y consolidada localmente en `8ad2768`. La autorización vigente cubre el diseño y la recomendación documental. La selección del proveedor y la implementación requieren una nueva autorización.

## Alcance

- Comparar Keycloak, Better Auth, Auth0, Firebase Authentication, Passport.js con sesiones y Microsoft Entra ID / External ID.
- Diseñar la vinculación al UUID interno, el contexto autenticado de servidor, la sesión web, el futuro uso móvil y el portal médico.
- Documentar amenazas, contratos HTTP candidatos, controles, compatibilidad, costos, limitaciones y criterios para la Fase 2.0.3.1.
- Evaluar una skill específica para el ciclo de identidad. Conservar el core, las 65 pruebas y los contratos de health y readiness.

## Restricciones

Alcance documental. No instalar dependencias, crear cuentas o contratar servicios. No modificar código funcional, migraciones, plantillas ni documentos internos. No implementar credenciales, sesiones, tokens, rutas, autorización ni auditoría. El commit autorizado cubre únicamente 2.0.2. La Fase 2.0.3.0 queda en el árbol de trabajo y la Fase 2.0.3.1 requiere autorización expresa.

## Criterios de aceptación

- Comparación trazable a fuentes oficiales, con recomendación, alternativa y condiciones de selección.
- Modelo, sesiones, amenazas y contratos revisables sin modificar el core.
- Validación de las 65 pruebas, exclusiones y estado de Git.
- Registrar evidencias, riesgos y decisiones en el [informe](reports/FASE_2_0_3_0.md).

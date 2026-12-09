---
name: cbc-lab-identity
description: Diseña o revisa en CBC-LAB el proveedor OIDC, la vinculación al UUID interno y el ciclo de sesión, cuando la fase de identidad esté autorizada.
---

# Identidad de CBC-LAB

1. Lee el [alcance vigente](../../../docs/CURRENT_TASK.md), la [arquitectura de identidad](../../../docs/backend/IDENTIDAD.md) y [decisiones pendientes](../../../docs/DECISIONS.md). Una opción recomendada no equivale a una selección aprobada.
2. Mantén el UUID del core organizacional estable. Resuelve el actor desde una identidad verificada y vinculada por emisor y sujeto. Conserva el estado administrativo en el core y verifica su efecto sobre sesiones nuevas y existentes. Evita vincular por correo o tratar una asignación como permiso.
3. Revisa el flujo de inicio, el callback, el cierre local y la expiración como ciclos diferentes del proveedor. Consulta los [contratos](../../../docs/backend/IDENTIDAD.md#contratos-http-candidatos) y el [modelo de amenazas](../../../docs/backend/AMENAZAS_IDENTIDAD.md) antes de cambiar una ruta o el almacenamiento de sesión.
4. Para Keycloak local, usa el [manual de infraestructura](../../../docs/backend/KEYCLOAK_LOCAL.md). Conserva bases, redes y credenciales distintas del core, fixtures sintéticos y publicación en loopback. Un manifiesto multiarch documenta sus arquitecturas, y cada ejecución debe comprobarse en su plataforma.
5. Valida con un emisor y datos sintéticos según la fase autorizada. Distingue evidencia de protocolo, de compatibilidad del runtime y de ejecución real del proveedor. Reporta vínculo, invalidación, datos expuestos y pruebas pendientes.

Detén el trabajo afectado antes de crear cuentas externas, aprobar proveedor, introducir credenciales reales, contratar servicios o adelantar autenticación, autorización o auditoría fuera de la fase.

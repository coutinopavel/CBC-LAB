# Arquitectura de CBC-LAB

El frontend usa React con TypeScript estricto y Vite. El workspace `apps/api` contiene la fundación local de Express y Node.js bajo la dirección de monolito modular. PostgreSQL y los contratos REST operativos corresponden a fases posteriores.

| Ubicación | Responsabilidad actual |
| --- | --- |
| `src/app/` | Composición, catálogo de navegación, router, layout y contexto visual de sede. |
| `src/modules/dashboard/` | Dashboard y datos demostrativos. |
| `src/modules/module-placeholder/` | Vista compartida por los 18 módulos sin funcionalidad operativa. |
| `src/shared/components/` | Componentes de interfaz compartidos. |
| `src/styles/` | Tokens CSS, estilos globales y reglas responsive. |
| `src/modules/formatos/` | Motor TypeScript, renderer React, catálogos sintéticos y repositorio de borradores en memoria. |
| `src/components/formularios/`, `src/formatos/specs/` | Archivos reservados del borrador inicial de Formatos. |
| `apps/api/` | Fundación HTTP local y pruebas independientes. [Detalle](../docs/backend/FUNDACION.md) |
| `public/` | Recursos visuales públicos que Vite copia durante el build. |
| `docs/` | Documentación técnica y decisiones del proyecto. |

Cada ruta de módulo se deriva de su ID en el catálogo. El router registra estas rutas y aplica la página 404 mediante una ruta comodín. El menú y la barra superior consultan el mismo catálogo con el criterio de coincidencia de React Router. El estado tipado de sede vive en el layout que comparten las rutas.

La Fase 1.2 divide Formatos en dominio, aplicación, UI y adaptadores dentro del módulo. Véase el [diseño del motor](../docs/formatos/MOTOR_DE_FORMATOS.md). El contrato actual de repositorio se implementa en memoria. La persistencia definitiva y la autorización pertenecen al backend.

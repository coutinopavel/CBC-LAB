# Arquitectura de CBC-LAB

La aplicación actual es un frontend React con TypeScript estricto y Vite. El backend futuro se diseñará como un monolito modular, con Node.js, Express, PostgreSQL y API REST como stack contemplado.

| Ubicación | Responsabilidad actual |
| --- | --- |
| `src/app/` | Composición, catálogo de navegación, router, layout y contexto visual de sede. |
| `src/modules/dashboard/` | Dashboard y datos demostrativos. |
| `src/modules/module-placeholder/` | Vista compartida por los 19 módulos del catálogo. |
| `src/shared/components/` | Componentes de interfaz compartidos. |
| `src/styles/` | Tokens CSS, estilos globales y reglas responsive. |
| `src/components/formularios/`, `src/formatos/specs/` | Archivos reservados del borrador inicial de Formatos. |
| `public/` | Recursos visuales públicos que Vite copia durante el build. |
| `docs/` | Documentación técnica y decisiones del proyecto. |

Cada ruta de módulo se deriva de su ID en el catálogo. El router registra estas rutas y aplica la página 404 mediante una ruta comodín. El menú y la barra superior consultan el mismo catálogo con el criterio de coincidencia de React Router. El estado tipado de sede vive en el layout que comparten las rutas.

Para la Fase 1.2 se propone dividir Formatos en dominio, UI y adaptadores dentro de un solo módulo. Véase el [diseño del motor](../docs/formatos/MOTOR_DE_FORMATOS.md). El contrato futuro de persistencia y autorización pertenece al backend.

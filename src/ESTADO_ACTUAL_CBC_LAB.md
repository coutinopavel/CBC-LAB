# Estado actual de CBC-LAB

## Implementado en el frontend

- Dashboard, navegación centralizada, 19 vistas de módulo y página 404. Las rutas de módulo admiten barra diagonal final.
- Layout responsive. En móvil, el menú cerrado queda fuera de la navegación por teclado. Al abrirlo, el foco pasa al botón de cierre. Escape devuelve el foco al disparador.
- Selector tipado de Puerto Vallarta, ITESO, Periférico y Tijuana. La selección vive en el layout y dura hasta la recarga de la página.
- Validaciones de código y tipos, pruebas de interfaz con Vitest, Testing Library y jsdom, y flujo de validación configurado en GitHub Actions.

## Simulado

Los indicadores, la actividad reciente, el perfil y el estado general del Dashboard son demostrativos. El selector actualiza el contexto visual. **El selector de sede no representa un control de acceso real.**

## Pendiente

El backend de gestión de registros, la base de datos, la identidad de usuarios, los permisos por laboratorio, el almacenamiento documental y la auditoría se incorporarán en fases posteriores. La separación efectiva de datos entre laboratorios deberá implementarse y verificarse en el backend.

El módulo de Formatos es una vista de navegación y el diseño de su motor está documentado como propuesta. El código documental del primer formato está pendiente de confirmación por parte del laboratorio.

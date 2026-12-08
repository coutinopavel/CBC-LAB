# Fase 1.3.1 · Piloto sintético de trazabilidad

**Autorización** Cierre técnico de la Fase 1.3.0 aprobado. Implementación del piloto funcional autorizada para la Fase 1.3.1.

**Estado** Piloto implementado. La revisión técnica se registra en el [informe de Fase 1.3.1](reports/FASE_1_3_1.md). Commit pendiente de autorización.

## Alcance

- Crear la tercera plantilla de demostración `DEMO-TRAZABILIDAD-001` a partir de la descripción anonimizada y el [dictamen de compatibilidad](reports/FASE_1_3_0.md).
- Presentar encabezado documental, nombre, referencia provisional, versión, aprobación por confirmar y folio sintético.
- Capturar cinco campos por fila repetible con ID estable y observaciones multilínea del registro. Usar el catálogo, renderer y repositorio en memoria existentes para crear, consultar y editar borradores por sede.
- Extender metadatos de forma genérica y retrocompatible donde sea necesario. Mantener las plantillas existentes y separar el trabajo de los commits documentales de consolidación.

## Restricciones

Trabajar con datos sintéticos y mantener excluidos el original, sus extracciones y los borradores preexistentes. El código documental oficial, los requisitos operativos, los catálogos reales, el backend, la identidad, la autorización y la auditoría quedan fuera del alcance. La Fase 1.3.2 es una propuesta. La Fase 1.3.1 permanece en el árbol de trabajo hasta que se autorice su commit.

## Criterios de aceptación

- Las tres plantillas usan un renderer común. El encabezado distingue referencia provisional, versión, fecha pendiente y folio sintético.
- El piloto permite agregar y eliminar filas, editar y recuperar borradores, conserva la versión y sede, y confirma el cambio de sede con ediciones pendientes.
- Los tipos de campo y las observaciones se validan sin imponer reglas operativas no confirmadas.
- Las 34 pruebas de base y las nuevas pruebas pasan. Lint, TypeScript, build y Git se verifican. Chromium se prueba a 1440×900, 390×844 y 320×700.
- Los archivos internos quedan excluidos de los cambios, el índice y `dist/`.

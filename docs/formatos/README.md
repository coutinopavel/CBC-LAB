# Formatos CBC-LAB

## Decisión documental pendiente

El nombre del Word y los nombres de sus copias derivadas usan `CBC-FOR-LAB-005-02`. El encabezado del Word muestra `CBC-FOR-LAB-003-02`. El responsable del laboratorio debe confirmar qué código y versión documental corresponden a la fuente aprobada.

Los originales y las extracciones existentes se conservan en su ubicación. El informe de la discrepancia registra los códigos observados y deja el código oficial pendiente. La extracción TXT se puede reproducir con `volcar.py`.

## Estado técnico

La ruta `/modulos/formatos` muestra la vista de módulo en desarrollo. `FormRenderer.tsx` y el archivo JSON bajo `src/formatos/specs/` son borradores vacíos. El nombre del JSON refleja el nombre local de la fuente y carece de valor como asignación oficial. Los borradores quedan fuera de la carga de plantillas.

Las copias derivadas permanecen excluidas de Git y de Vite según la [estrategia de archivos internos](../ARCHIVOS_INTERNOS.md). El [diseño del motor](MOTOR_DE_FORMATOS.md) usa ejemplos sintéticos y reserva la implementación para la Fase 1.2.

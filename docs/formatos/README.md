# Formatos CBC-LAB

## Decisión documental pendiente

El nombre del Word y los nombres de sus copias derivadas usan `CBC-FOR-LAB-005-02`. El encabezado del Word muestra `CBC-FOR-LAB-003-02`. El responsable del laboratorio debe confirmar qué código y versión documental corresponden a la fuente aprobada.

Los originales y las extracciones existentes se conservan en su ubicación. El informe de la discrepancia registra los códigos observados y deja el código oficial pendiente. La extracción TXT se puede reproducir con `volcar.py`.

## Estado técnico

La ruta `/modulos/formatos` ofrece dos plantillas sintéticas y permite capturar y editar borradores temporales por sede. El [motor de formatos](MOTOR_DE_FORMATOS.md) documenta los contratos, reglas y límites de la demostración.

El borrador oficial bajo `src/formatos/specs/` y su renderer inicial vacío bajo `src/components/formularios/` permanecen sin cambios. El módulo funcional está en `src/modules/formatos/` y carga exclusivamente las especificaciones sintéticas de su adaptador. Las copias derivadas permanecen excluidas según la [estrategia de archivos internos](../ARCHIVOS_INTERNOS.md).

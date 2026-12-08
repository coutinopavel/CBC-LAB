---
name: cbc-lab-form-engine
description: Mantén los esquemas JSON, el registro, la validación, el renderer o la persistencia temporal del motor de Formatos de CBC-LAB.
---
# Motor de formatos de CBC-LAB

## Activación y alcance

Úsala al modificar plantillas sintéticas, reglas, captura, filas repetibles o borradores en `src/modules/formatos/`.

## Procedimiento

1. Lee [motor de formatos](../../../docs/formatos/MOTOR_DE_FORMATOS.md) y abre los contratos `Especificacion`, `Campo`, `Condicion`, `Valores` y `ProblemaCaptura` de `dominio/modelo.ts`. Para registros, lee `aplicacion/registros.ts` y su interfaz `RepositorioRegistros`.
2. Registra JSON mediante `validarEspecificacion` y `RegistroPlantillas`. La versión del esquema, la versión de especificación y la versión documental tienen propósitos distintos. La plantilla se consulta por ID interno y versión exacta. El registro conserva ese par y la sede.
3. Mantén las reglas declarativas en el dominio, sin evaluación de código. Los valores ocultos pueden reaparecer durante la edición y se excluyen de referencias, errores y guardado mientras estén ocultos. Conserva la distinción entre cero, falso y ausencia.
4. Usa IDs estables en grupos repetibles y asocia los errores a bloque, campo y fila. Aplica los límites de filas en el dominio. Reutiliza `FormRenderer` y `FieldRegistry`.
5. Conserva las operaciones de borrador y la revisión esperada del repositorio en memoria. Las plantillas sintéticas viven en `adaptadores/especificaciones/`.

## Validación y entrega

Ejecuta las pruebas de dominio y de interfaz de Formatos, más la validación del repositorio cuando cambie código. Comprueba esquema inválido, persistencia, visibilidad, filas e interacción por teclado según el cambio. Entrega el contrato afectado, los casos verificados y las limitaciones.

## Cuándo detenerse

Consulta al responsable si la tarea requiere abrir originales, confirmar un código oficial, migrar registros o habilitar persistencia, aprobación o firmas fuera del alcance.

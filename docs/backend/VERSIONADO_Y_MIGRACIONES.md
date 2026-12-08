# Versionado documental y estrategia de migraciones

**Estado** Diseño documental. El código y la revisión oficiales del piloto siguen pendientes. Se conserva la discrepancia `CBC-FOR-LAB-005-02` / `CBC-FOR-LAB-003-02`.

| Dimensión | Responsabilidad |
| --- | --- |
| `versionEsquema` | Versión del lenguaje interpretado por el motor. Determina cómo validar y leer la especificación. |
| `idInterno` | Identidad estable de la plantilla. Independiente del código oficial y del identificador provisional mostrado. |
| Código documental oficial | Identidad controlada por el laboratorio cuando se autorice. Se conserva en los metadatos de cada versión que corresponda. |
| `versionEspecificacion` | Versión publicada de la representación digital dentro de la plantilla. El par con `idInterno` identifica una representación exacta. |
| Revisión documental | Revisión aprobada del documento institucional. Se conserva separada como metadato y puede no coincidir con la versión digital. |
| `revision` de registro | Contador de cambio de una instancia. Sirve para historial y concurrencia. Una revisión nueva no modifica la plantilla vinculada. |

## Preservación histórica

- Congelar el esquema y los metadatos de cada versión publicada. Las correcciones publican una versión nueva. Retirar una versión de la captura futura mantiene su disponibilidad histórica bajo autorización.
- Conservar la referencia exacta y los valores de cada revisión. Para catálogos cambiantes, elegir un catálogo versionado o una proyección histórica de ID y etiqueta. Mantener la referencia de identidad aparte si la regla exige integridad relacional.
- Conservar lectores compatibles o adaptadores explícitos por versión de esquema. Si una versión es ilegible, avisar y preservar la captura original. Una transformación futura requiere trazabilidad, pruebas y autorización. Evitar sobreescribir la revisión previa.
- Probar casos sintéticos con cambios de etiquetas, catálogos, campos y reglas. Un registro ligado a la versión anterior mantiene su significado y su plantilla exacta.

## Estrategia futura de migraciones

El procedimiento actual de migración técnica está en el [manual de PostgreSQL](POSTGRESQL.md#migraciones-y-transacciones). Esta estrategia orienta cambios futuros del esquema operativo.

1. Inventariar dependencias, volumen y contratos que deberán coexistir. Definir migraciones versionadas, responsables, ventana, objetivos de recuperación y verificaciones en una copia sintética.
2. Expandir de manera compatible. Agregar la estructura nueva y preparar lectura o escritura compatible. Medir bloqueos y el costo de índices y restricciones. Una operación de índice concurrente requiere un plan separado de la transacción ordinaria. [PostgreSQL CREATE INDEX](https://www.postgresql.org/docs/current/sql-createindex.html)
3. Transformar o rellenar por lotes reanudables con puntos de avance, límites de carga y verificación de integridad. Evitar doble escritura sin una política comprobable. Comparar cantidades, vínculos y muestras sintéticas con su versión exacta.
4. Cambiar tráfico cuando los consumidores y el esquema puedan coexistir. Verificar consistencia, posibilidad de retroceso y restauración de un respaldo en un entorno separado.
5. Contraer tras confirmar que han migrado los consumidores y se preservan los registros históricos. Cambios irreversibles requieren autorización y un plan de recuperación. Una reversión de la aplicación no se debe asumir como reversión de datos.

**Aceptación futura.** El sistema restaura un respaldo sintético y reanuda una transformación interrumpida sin duplicar revisiones. Una plantilla retirada sigue legible para una instancia histórica autorizada. Si falta el lector o catálogo histórico, la consulta falla de forma explícita y preserva la evidencia.

# Archivos internos de CBC-LAB

El inventario operativo está en el bloque «Archivos internos de CBC-LAB» de `.gitignore`. El inventario enumera los documentos por nombre y cubre las carpetas de exportación de la raíz con su patrón de fecha y hora. El patrón evita versionar identificadores de las exportaciones. Antes de editarlo, comprueba el seguimiento y las referencias locales de Git. Añade rutas específicas al bloque para incorporar nuevos archivos internos que deban permanecer temporalmente en este árbol.

| Material identificado | Situación inicial |
| --- | --- |
| 10 XLSX y 8 DOCX de la raíz | Sin seguimiento. Incluye formatos, documentación interna y fichas. |
| 2 manuales PDF de la raíz | Sin seguimiento. Se mantienen como referencias locales del equipo. |
| Una carpeta de exportación de equipo con 6 archivos | Sin seguimiento. Tratar como material operativo de acceso restringido. |
| `docs/formatos/CBC-FOR-LAB-005-02.md` y `.txt` | Sin seguimiento. Copias derivadas de un documento interno. |

La revisión de las referencias locales de Git no encontró los archivos del inventario como rutas versionadas. Una versión anterior de `.gitignore` sí contenía el nombre completo de una carpeta de exportación. El punto de restauración de la Fase 1.1 lo reemplazó por un patrón. La referencia anterior permanece en el historial.

Las reglas de Git reducen el riesgo de una inclusión accidental. Vite reutiliza el inventario en `server.fs.deny` y conserva los patrones predeterminados para secretos. Mantén los documentos fuera de `public/`, de los imports del frontend y de cualquier ruta de despliegue. El servidor dev debe permanecer en loopback. Las reglas del frontend se complementarán con permisos de almacenamiento y controles del backend cuando se incorporen documentos operativos.

## Propuesta de ubicación, pendiente de autorización

Rutas relativas a la raíz de `cbc-lab`. El destino requiere permisos restringidos y una política de respaldo administrada por CBCELLS.

| Origen | Destino propuesto |
| --- | --- |
| Los 10 XLSX y 8 DOCX enumerados en `.gitignore` | `../cbc-lab-privado/fuentes/`, conservando cada nombre de archivo. |
| Los dos manuales enumerados en `.gitignore` | `../cbc-lab-privado/referencias/`, conservando sus nombres. |
| La carpeta de exportación cubierta por el patrón de `.gitignore` | `../cbc-lab-privado/operacion/exportaciones/`, conservando la carpeta y su contenido. |
| Las dos copias derivadas enumeradas en `.gitignore` | `../cbc-lab-privado/derivados/formatos/`, conservando sus nombres. |

Antes de reubicar, el responsable debe aprobar destino, permisos y plan de respaldo. Mantén el catálogo técnico de decisiones y los ejemplos sintéticos en el repositorio. Conserva la versión, el nombre original y el vínculo a la fuente de cada extracción en el almacenamiento restringido.

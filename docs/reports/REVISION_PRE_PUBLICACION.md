# Revisión de confidencialidad previa a publicación

**Dictamen** La referencia local revisada queda fuera de preparación de publicación. Nueve commits pendientes contienen una dirección de red privada incrustada en sus metadatos de autor y confirmador. Se debe decidir el tratamiento con el responsable del repositorio antes de publicar. Los metadatos anteriores se conservaron.

## Alcance y método

Se revisaron los **10 commits** de `origin/main..HEAD` en el rango `e932455d71b6e9ea030e3fc7ffb5e3fcdc612371..0b16c2db5036cc15f2e6356dc02b57d48526b5d5` y la base de comparación. `origin/main` es una referencia local y esta revisión no la actualizó ni consultó el remoto. Se enumeraron rutas y cambios por commit y se inspeccionaron los metadatos Git, incluidos autor, confirmador y mensajes. El análisis de patrones cubrió 224 blobs técnicos únicos y 11 mensajes de commit. Se revisaron coincidencias de material criptográfico, tokens de proveedores, credenciales incrustadas, archivos de entorno, conexiones, direcciones, correos, identificadores personales y referencias de exportaciones. El filtro excluyó contenido de rutas protegidas. Se trabajó por metadatos y por código, documentación técnica y fixtures versionados.

| Categoría | Resultado |
| --- | --- |
| Originales, extracciones y exportaciones | Ninguna versión del rango incorpora rutas protegidas del inventario. Los 28 archivos locales siguen excluidos por Git. No se abrió su contenido. Los dos borradores preexistentes quedaron fuera de los commits. |
| Tokens, secretos y credenciales | No se detectaron claves privadas ni tokens con firmas reconocibles, archivos de entorno efectivos o cadenas de conexión con credenciales. Los seis avisos sobre asignaciones de contraseñas correspondían a nombres de variables, sustituciones SQL o valores deliberadamente inválidos de pruebas. Las credenciales del ejemplo de PostgreSQL son sintéticas de entorno local. |
| Datos personales y fixtures | El filtro y la revisión de casos representativos identificaron datos sintéticos de pruebas. La autoría Git sí conserva datos identificadores y de red, según el apartado siguiente. Un análisis por reglas y revisión técnica carece de cobertura sobre cualquier identificador que no coincida con esos patrones. |
| Identificador operativo anterior | El commit base `e932455` contiene en una regla de exclusión un identificador de carpeta de exportación. `33fc62b` sustituyó esa regla por un patrón. El valor está en la base y su retirada queda visible en el primer cambio local. Esta revisión no repite el valor. |

## Hallazgo que detiene la preparación

En los commits locales `33fc62b`, `431dd64`, `2e22ad7`, `95dbd5e`, `e780e9c`, `50ff237`, `26d2199`, `b3e491f` y `8ad2768`, la dirección de autor y confirmador contiene una IP de red privada. La base `e932455` tiene la misma clase de metadato. Estos datos forman parte de los objetos de commit y quedan visibles al publicar el historial aunque el árbol final no los incluya. La revisión no reproduce el nombre asociado, el correo ni la IP. El commit `0b16c2d` usó para esta operación local un dominio reservado sintético. El historial anterior y la configuración habitual de Git se conservaron.

**Decisión pendiente.** El responsable debe aprobar la identidad de publicación y el tratamiento de la IP privada y del identificador de exportación de la base. Esta revisión no autoriza reescrituras, eliminación de archivos ni publicación. Cualquier cambio posterior del rango requiere revisar de nuevo los objetos candidatos antes de publicar.

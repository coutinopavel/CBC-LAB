# CBC-LAB · Adopción controlada del historial local

**Fase 2.0.3.1-A-R.2 · 9 de diciembre de 2026.** Historial saneado adoptado en el repositorio principal. El cambio es local. La publicación y el tratamiento de la base remota requieren autorización independiente.

## Adopción y respaldo

| Referencia | Estado verificado |
| --- | --- |
| HEAD anterior | `0b16c2db5036cc15f2e6356dc02b57d48526b5d5` |
| HEAD adoptado | `12366120dfab610b3176f68b539d2a15c5b5035b` |
| Base de comparación | `e932455d71b6e9ea030e3fc7ffb5e3fcdc612371` |
| Recuperación local | `refs/respaldo/cbc-lab/antes-adopcion-2031` conserva HEAD anterior. |
| Divergencia | `main` conserva diez commits adicionales frente a la referencia local `origin/main`. |

Se verificó la imagen AES-256 contra el checksum anterior y la integridad del bundle, el inventario, los parches y los tar. La comprobación de la restauración confirmó que se recuperan las referencias del proyecto, archivos técnicos, cambios pendientes, ambos planes y ambos borradores. El inventario detectó dos referencias auxiliares de Codex con nombres distintos y las mismas puntas de tipo árbol. La adopción se detuvo en ese control hasta documentar y verificar una actualización protegida del inventario. Esas referencias auxiliares se preservaron. Se respaldó además la configuración Git original y se verificó un bundle local del candidato.

La adopción importó objetos desde el bundle local. Una transacción de referencias verificó la punta esperada y creó la referencia de recuperación al mismo tiempo que actualizaba `main`. El árbol de la punta nueva tiene el mismo hash que el anterior. Se conservó el checkout y no se usó una operación de reemplazo de archivos. [Git bundle](https://git-scm.com/docs/git-bundle) · [Git update-ref](https://git-scm.com/docs/git-update-ref)

## Comparación de estado

- Los diez archivos rastreados modificados, los once archivos técnicos sin seguimiento y los dos borradores coinciden por SHA-256 y modo con el inventario. Se incluyeron los cambios de 2.0.3.1-A, los dos planes y los cambios locales ajenos a esta fase.
- El índice sigue vacío y su checksum permaneció igual. Los 28 archivos internos conservaron su ubicación, exclusión y metadatos comprobados, sin abrirlos ni copiarlos.
- La identidad aprobada para autoría y confirmación se verificó con la configuración local. El nombre de presentación se conservó. Se dejó `user.useConfigOnly=true` y se comprobó ausencia de variables de entorno que sustituyeran los valores efectivos. El cambio no alcanzó la configuración global.
- El único archivo nuevo del árbol de trabajo en esta fase es este informe. Los informes anteriores y sus hashes originales se conservaron como evidencia histórica.

## Correspondencia de commits

En la tabla, **original** es el hash observado antes del saneamiento. **Vigente** es el hash equivalente del historial local adoptado. Los diez pares coinciden en árbol, mensaje, fechas, zonas y orden. Solo se corrigieron los campos de identidad afectados y se actualizaron los vínculos entre los commits recreados.

| Original | Vigente | Árbol idéntico |
| --- | --- | --- |
| `33fc62b3841d143ae8db0f146610d2a3ed33a801` | `8ad703ed0b5bcc26b1e085861367d0efc627299b` | `487f6c64d0efe6c9716401492b9be08efd762fa6` |
| `431dd64df7d90a8e7ca6b1f7a944dfb9c7f4e0f5` | `8ef617863a4a2ab70b9e47b5a16655b22e5d1880` | `d3e7b588d1a2ddd3586cd3b792518dcc5fc16232` |
| `2e22ad77ea16b3ff979a20baf6b3c05c85bf4440` | `794dacbdd86699e4079e8c84506e97c5a433d8fb` | `b0aae4edf88085f8148d04b1a8336689006544a2` |
| `95dbd5e210cbaa03d54115a42dfbd231fd95bf7d` | `4793c95ed518bec0fea594a16f5f6770fd2bbbcb` | `8ba701f3b95aa5c5aece05ece5e415af5d210d5d` |
| `e780e9cb3ead2ab18bf656db173a367eb980e7d4` | `a6808032b4e7985e00c1df30329482f579364715` | `041b56b325e14561cf84a2dcbb2976664c028fd7` |
| `50ff23758fca2b68136947a51ecec46bd6c8239d` | `38a9b37f69a4346d4b0fd3b0fbb4c50546627040` | `7fcfe56e6a7ef61417c4229cfe74998ccb8ff44d` |
| `26d21995e799b5f2815d933f0c2e91c3be9567f8` | `e7958236f6a566b9ef4dabb62e6796a5f6b2a4bd` | `9066db6e9ab1341bbebfaff60a8cd29f2baa74ca` |
| `b3e491f78c08a22b30f8c5c51f5f37e417f5b504` | `b7485fd31bc8337ef537794507bf3a99dbf67b17` | `d27a31d8d23f3e80c4163bdfd8a1629b72eb585c` |
| `8ad2768d461542937b0edb7075a4fc93a16021f6` | `8a2e4d794a21cad89ee3a5206f06c7077592f917` | `15130ce3d5ea231dc2094cca398359b704a4537d` |
| `0b16c2db5036cc15f2e6356dc02b57d48526b5d5` | `12366120dfab610b3176f68b539d2a15c5b5035b` | `5719cff7581fd20c7dabe8c203bb649f11518929` |

## Validación posterior

Con Node 24.23.0 y una instalación reproducida desde el lockfile mediante `npm ci --offline --no-audit`, pasaron lint, comprobación de tipos y ambos builds. Pasaron **65 pruebas**, distribuidas en 39 de frontend, 14 de API y 12 de integración con PostgreSQL 18.7 real en loopback. Se comprobaron health y readiness y el cierre ordenado. La revisión de 17 artefactos de compilación no encontró rutas ni nombres del inventario protegido.

La copia de validación se exportó de `main` después de la adopción. Así se probaron los archivos del último commit sin incluir los cambios locales pendientes. Se verificaron la integridad de Git y la equivalencia de los diez árboles. Las referencias remotas locales conservaron exactamente sus valores anteriores y el proceso de adopción no contactó el remoto.

## Hallazgo pendiente en GitHub

La consulta de solo lectura de la fase anterior confirmó que GitHub anunciaba una sola rama, `main`, en la base indicada y ninguna etiqueta ni otra referencia visible con el acceso disponible. La base contiene un identificador de exportación en una regla histórica de exclusión y una dirección privada en metadatos de autoría. El identificador es un dato operativo interno de sensibilidad moderada propuesta. Puede revelar un evento o nomenclatura interna. La evidencia no lo identifica como un secreto que otorgue acceso ni como un valor que requiera rotación. La clasificación final corresponde al responsable.

Restringir acceso y aceptar el riesgo permite conservar el historial. Publicar una línea limpia en otro repositorio evitaría trasladar el objeto a ese destino, y el remoto actual conservaría el hallazgo. Retirarlo del grafo publicado del repositorio actual exigiría sanear las referencias afectadas tras una aprobación separada, coordinar copias locales y forks y evitar que una fusión reintroduzca la línea antigua. Hay que verificar referencias ocultas, vistas de PR y cachés. Si persisten superficies bajo control del proveedor y el caso cumple sus condiciones, evaluar intervención de GitHub Support. [Tratamiento de datos sensibles en GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)

**Recomendación.** Mantener detenida la publicación. Confirmar visibilidad y alcance de la exposición antes de decidir entre restricción de acceso, un destino limpio o saneamiento del remoto actual. La referencia de recuperación y el respaldo contienen la línea anterior y deben permanecer bajo custodia local.

## Restauración propuesta

1. Abrir la imagen AES-256 desde el directorio privado autorizado con la clave del llavero de macOS y verificar el checksum sellado después de la adopción. Dentro de la imagen, verificar los manifiestos de `respaldo/` y `pre-adopcion/`.
2. Para recuperar una copia independiente, clonar el bundle en un directorio privado nuevo. Restaurar la base local desde el bundle. Aplicar primero el parche de índice y después el de trabajo. Extraer exclusivamente los tar de archivos técnicos y borradores tras revisar sus listas. Comprobar huellas, permisos y estado. La configuración original pertinente queda disponible en la imagen.
3. Para revertir `main` localmente, obtener autorización expresa, verificar que sigue en la punta adoptada y que los archivos pendientes están respaldados, y restablecer la referencia mediante una operación que compruebe la punta esperada. Restaurar la configuración original solo tras revisar cambios locales posteriores. Conservar los respaldos y excluir las referencias de recuperación de cualquier publicación.

La Fase 2.0.3.1-A conserva sus cambios pendientes. La integración OIDC de 2.0.3.1-B sigue fuera del alcance.

# CBC-LAB · Plan de saneamiento del historial Git

**Fase 2.0.3.1-A-R.** Plan documental. La publicación sigue bloqueada. El respaldo, la configuración de identidad y el saneamiento requieren autorización expresa e independiente de cualquier publicación.

## Punto de partida y hallazgos

| Comprobación local | Resultado |
| --- | --- |
| Rama y HEAD | `main` en `0b16c2db5036cc15f2e6356dc02b57d48526b5d5`. |
| Base | `refs/remotes/origin/main` y ancestro común coinciden en `e932455d71b6e9ea030e3fc7ffb5e3fcdc612371`. Frente a esa referencia local, `main` contiene diez commits adicionales y ninguno exclusivo del otro lado. El estado actual del servidor queda sin verificar. |
| Grafo | Los diez commits pendientes tienen un solo padre. Sus cabeceras carecen de firmas y de campos adicionales. Git usa objetos SHA-1 y la copia no es superficial. La comprobación local de conectividad pasó. |
| Índice y árbol de trabajo al iniciar | Índice vacío, diez archivos rastreados con cambios y once archivos sin seguimiento. Hay trabajo de la fase 2.0.3.1-A, cambios ajenos a esta fase en navegación y en `volcar.py`, y dos borradores preexistentes. Esta fase añade solo estos dos planes documentales, por lo que el resultado esperado son trece archivos sin seguimiento. |
| Identidad efectiva | Git no tiene `user.name`, `user.email` ni `user.useConfigOnly` configurados en los ámbitos consultados y no se detectaron sobrescrituras de nombre o correo por entorno. La identidad efectiva de autor y confirmador incluye una dirección IP privada por autodetección. El informe omite los valores. |
| Referencias documentales | Dieciséis documentos técnicos preexistentes citan al menos un hash del rango o de su base. Las referencias de gestión conviven con hashes de evidencia histórica en informes. |
| Estado de materiales internos | Los 28 archivos del inventario siguen excluidos. Se revisaron por rutas los cuatro commits alcanzables desde la base local y no coincidieron con las clases protegidas buscadas. Antes de empaquetar una historia se debe repetir el filtro sobre todas las rutas alcanzables de las referencias que se vayan a respaldar. |

Las nueve revisiones locales desde `33fc62b` hasta `8ad2768` tienen la dirección privada tanto en autor como en confirmador. `0b16c2d` ya usa una dirección reservada sintética en ambos campos. Volver a crear ese último commit cambiaría su hash por el nuevo padre, aunque su correo quedara igual. La base `e932455` tiene también metadatos privados y conserva un identificador de exportación en una regla de exclusión. El primer commit local sustituye esa regla, de modo que el árbol actual carece de esa exposición concreta y la base todavía es alcanzable. La exposición de la base y la de los nueve commits locales requieren decisiones distintas. [Dictamen de la Fase 2.0.3.1-A](REVISION_PRE_PUBLICACION.md)

## Identidad de Git propuesta

Que el responsable obtenga la dirección exacta de privacidad desde **GitHub → Settings → Emails**. Para preparar la corrección basta esa dirección. El nombre de presentación se conserva si el responsable confirma que puede seguir apareciendo. Pedir un nombre distinto únicamente si desea cambiarlo o si la organización exige otra atribución. Si algún registro corresponde a otra persona, confirmar su atribución de forma separada. La configuración futura será específica de este repositorio. [Preferencias de correo de GitHub](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address) · [Configuración de Git](https://git-scm.com/docs/git-config)

Comandos propuestos para una fase autorizada, con variables que rellena el responsable y sin mostrar su contenido:

```sh
test -n "${nombre_aprobado:?Falta el nombre de presentación aprobado}"
test -n "${correo_noreply_aprobado:?Falta la dirección exacta de privacidad de GitHub}"
git config --local user.name "$nombre_aprobado"
git config --local user.email "$correo_noreply_aprobado"
git config --local user.useConfigOnly true
```

Comprobar después en memoria la igualdad de correo efectivo de autor y confirmador con el valor aprobado, con salida de éxito o fallo únicamente. La configuración afecta futuros commits. No sustituye la reparación de los objetos ya creados. Mantener separados el cambio de configuración, la recreación de commits y la publicación.

## Respaldo local independiente

El destino propuesto es un directorio nuevo con acceso exclusivo del responsable, fuera del árbol de trabajo, de carpetas sincronizadas y de almacenamiento compartido. Usar un volumen local cifrado, permisos de directorio `0700` y `umask 077`. Acordar responsable, retención y recuperación antes de crear el respaldo. Un bundle histórico conserva los metadatos originales y se clasifica como material restringido local.

1. **Inmovilizar la captura.** Registrar HEAD, base, rama, grafo y resumen del estado. Preparar y revisar dos listas NUL de rutas exactas, una de archivos técnicos sin seguimiento y otra con los dos borradores. Revalidar cambios rastreados e índice por rutas. Excluir todo documento, extracción, exportación, secreto local, `.env` efectivo, dependencia o build. Incluir `.env.example` solo si es un ejemplo revisado. Conservar cambios ajenos a la fase como trabajo local, no como candidatos para commits históricos.
2. **Auditar las referencias.** Enumerar las rutas de todos los árboles alcanzables desde `refs/heads/main` y `refs/remotes/origin/main`. Si alguna contiene material protegido, detener el bundle completo y acordar una alternativa restringida. Una etiqueta local de resguardo sería útil dentro de la copia de trabajo, pero comparte objetos con el repositorio y no actúa como respaldo independiente.
3. **Guardar tres conjuntos.** Bundle con las dos referencias explícitas y su grafo. Parches separados para índice y árbol de trabajo, conservando binarios y el orden de aplicación. Archivos tar independientes para los archivos técnicos y los dos borradores, usando solo las listas ya revisadas. El bundle no guarda el índice, los archivos sin seguimiento, la configuración de Git ni los documentos ignorados.
4. **Verificar antes de tocar referencias.** Generar SHA-256 de cada artefacto y registrar referencias, árbol, rutas y permisos. Probar una restauración en un directorio nuevo y comparar con el inventario de origen. Repetir la comprobación del punto de partida al terminar la captura para detectar cambios concurrentes. [Git bundle](https://git-scm.com/docs/git-bundle) · [Parches e índice](https://git-scm.com/docs/git-apply)

Bloque propuesto, **sin ejecutar en esta fase**. Variables `respaldo` y `restauracion` apuntan a destinos privados nuevos. Las dos listas se preparan y revisan antes de usar el bloque. Las operaciones de captura se ejecutan desde la raíz del repositorio, una vez aprobada la lista:

```sh
umask 077
git bundle create "$respaldo/historial.bundle" refs/heads/main refs/remotes/origin/main
git bundle verify "$respaldo/historial.bundle"
git diff --cached --binary --no-ext-diff --no-textconv > "$respaldo/indice.patch"
git diff --binary --no-ext-diff --no-textconv > "$respaldo/trabajo.patch"
tar -cf "$respaldo/tecnicos.tar" --null -T "$respaldo/tecnicos.paths"
tar -cf "$respaldo/borradores.tar" --null -T "$respaldo/borradores.paths"
(
  cd "$respaldo" || exit
  shasum -a 256 historial.bundle indice.patch trabajo.patch \
    tecnicos.paths borradores.paths tecnicos.tar borradores.tar > SHA256SUMS
)
```

### Restauración propuesta

Verificar sumas antes de usar los archivos. Clonar localmente desde el bundle en el directorio nuevo y restaurar la base con una lectura local del bundle a una referencia de evidencia. El `origin` de la copia de prueba apunta al bundle, nunca al remoto real. Aplicar primero el parche de índice con `--index` y luego el de trabajo. Comprobar el inventario de cada tar y extraer conservando los archivos existentes. Verificar grafo, HEAD, índice, rutas sin seguimiento, contenido técnico y permisos. Los originales y las extracciones permanecen exclusivamente bajo su custodia actual. Si hay un conflicto o ruta fuera de la lista, detener y conservar ambas copias.

```sh
(cd "$respaldo" && shasum -a 256 -c SHA256SUMS)
git -c core.hooksPath=/dev/null clone --branch main "$respaldo/historial.bundle" "$restauracion"
git -C "$restauracion" fetch "$respaldo/historial.bundle" \
  refs/remotes/origin/main:refs/auditoria/base-local
if test -s "$respaldo/indice.patch"; then
  git -C "$restauracion" apply --check --index "$respaldo/indice.patch"
  git -C "$restauracion" apply --index "$respaldo/indice.patch"
fi
if test -s "$respaldo/trabajo.patch"; then
  git -C "$restauracion" apply --check "$respaldo/trabajo.patch"
  git -C "$restauracion" apply "$respaldo/trabajo.patch"
fi
# Tras verificar que ambos tar contienen solo sus rutas aprobadas:
tar -xkf "$respaldo/tecnicos.tar" -C "$restauracion"
tar -xkf "$respaldo/borradores.tar" -C "$restauracion"
git -C "$restauracion" fsck --full --no-dangling
git -C "$restauracion" status --short --branch -uall
```

## Opciones de saneamiento

| Alternativa | Resultado y riesgo |
| --- | --- |
| **Recrear solo los diez commits locales en una copia aislada** | Recomendación para preparar y validar la corrección local. Conservar la base, cada árbol, las fechas y zonas horarias, los mensajes y el orden. Sustituir solo las identidades contaminadas de autor y confirmador. Registrar los hashes resultantes. La copia sigue heredando el hallazgo de la base y permanece excluida de publicación. |
| Reaplicar la secuencia con rebase interactivo | Puede conservar la separación de fases, pero requiere controlar fechas, committer, ganchos y cambios de contenido, y verificar los árboles uno por uno. La copia aislada con recreación de objetos tiene menos oportunidades de alterar el contenido. |
| Crear una línea limpia para un repositorio nuevo | Si se autoriza una publicación sin arrastrar la base, preparar un árbol inicial saneado, retirar solo el identificador señalado de la regla de exclusión y reconstruir la secuencia aprobada. Se pierde la ascendencia previa al nuevo punto inicial. Se exige dictamen completo de esa línea y un destino separado y aprobado. |
| Tratar el historial del repositorio remoto existente | Si una verificación autorizada confirma que el objeto de la base sigue alcanzable en el servidor y el objetivo es retirarlo de ese repositorio, se requiere un procedimiento remoto separado. Incluir protección de ramas, coordinación de clones, referencias y PR, copias de seguridad y soporte del proveedor cuando proceda. Si el objeto no sigue alcanzable, revisar referencias, cachés y copias asociadas antes de emitir un dictamen. |

El identificador de exportación y la identidad de `e932455` quedan fuera de la corrección local propuesta. Cambiar o borrar su línea en el árbol final no elimina el objeto histórico. Si el dueño exige conservar el remoto existente y retirar el hallazgo de allí, deberá confirmar su alcance por un canal autorizado. El resultado local no autoriza enviar objetos al servidor ni actualizar referencias compartidas. [Tratamiento de datos sensibles en GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)

### Recreación propuesta en la copia de trabajo aislada

Separar la copia de recuperación sin parches de la restauración de trabajo y conservar ambas privadas. La recreación opera sobre el bundle aprobado y deja `main`, la base y el árbol de trabajo original intactos. Revisar primero que la lista de commits y cada padre coincidan con el inventario aprobado. Para cada commit, elegir el correo por rol según el mapa aprobado, conservar el nombre autorizado, la fecha de autor y confirmador con sus zonas, el mensaje exacto y el árbol. Para `0b16c2d` conservar la identidad sintética si así queda aprobada. Las variables se obtienen sin imprimir cabeceras brutas. Si el nuevo rango incluye firmas, merges, una codificación distinta u otras cabeceras, revisar el método antes de ejecutarlo.

```sh
git -C "$copia" rev-list --reverse --ancestry-path "$base..$punta_original"
# Repetir en la copia por commit, con variables y archivo de mensaje ya validados.
nuevo=$(
  GIT_AUTHOR_NAME="$autor_nombre" GIT_AUTHOR_EMAIL="$autor_correo" \
  GIT_AUTHOR_DATE="$autor_fecha" GIT_COMMITTER_NAME="$confirmador_nombre" \
  GIT_COMMITTER_EMAIL="$confirmador_correo" GIT_COMMITTER_DATE="$confirmador_fecha" \
  git -C "$copia" -c commit.gpgSign=false commit-tree "$arbol" \
    -p "$padre_nuevo" -F "$mensaje"
)
# Tras validar los diez pares, registrar la punta solo en la copia.
git -C "$copia" update-ref refs/heads/candidato-local "$punta_nueva" ""
```

Comparar el cuerpo exacto del mensaje tras cada operación. El hash depende de toda la representación del commit, y una diferencia en el mensaje, campos u orden de padres invalida el resultado solicitado. No conectar la rama candidata a un remoto. [Git commit-tree](https://git-scm.com/docs/git-commit-tree) · [Git update-ref](https://git-scm.com/docs/git-update-ref)

## Verificación y referencias documentales

- **Equivalencia.** Exigir diez pares únicos en orden y los mismos hashes de árbol por par. Comparar mensajes, fases, zonas horarias, padres y contenido del producto. Conservar la matriz `hash anterior → hash nuevo` como evidencia local. Si se aprueba una base limpia, revisar por separado cualquier diferencia permitida de ese árbol y documentar la nueva relación de ascendencia.
- **Confidencialidad.** Revisar autor, confirmador y contenido técnico de todo el grafo candidato, no solo su punta. Comparar en memoria con los hallazgos documentados y emitir solo categorías y conteos. Repetir la detección de secretos, inventario y metadatos en ambos ámbitos, rango nuevo y ancestros. Mientras el candidato herede la base observada, el dictamen de publicación sigue bloqueado.
- **Trabajo local.** Verificar los 28 archivos excluidos por inventario y metadatos, los dos borradores mediante el respaldo aprobado y la recuperación separada de cambios sin commit. Conservar navegación y el script de extracción tal como se reciban. El ensayo de restauración y el saneamiento no deben abrir ni ejecutar el extractor.
- **Regresión.** En una copia técnica limpia de la punta candidata, correr las 65 pruebas de referencia, incluidas 12 contra PostgreSQL real sintético, y los comandos de lint, typecheck y build para frontend y API. El trabajo funcional ajeno a la fase se mantiene separado de esa evaluación. Comprobar `git fsck --full --no-dangling`, índice, contenido y divergencia. [Validación de contenedores](PLAN_VALIDACION_CONTENEDORES.md)
- **Referencias a hashes.** Actualizar referencias vigentes en `PROJECT_STATE.md`, `ROADMAP.md`, `DECISIONS.md` y `CURRENT_TASK.md` en una revisión documental explícita posterior. En los informes históricos conservar los hashes observados en su fecha con una nota que enlace a la correspondencia, cuando proceda. No editar retrospectivamente la evidencia ni cambiar los árboles durante la recreación por corregir enlaces históricos. Revisar los dieciséis documentos detectados y cualquier referencia nueva antes de una futura publicación.

**Autorizaciones pendientes.** Confirmar la dirección de privacidad exacta y el nombre solo si debe cambiar, la custodia del respaldo, la recreación en copia aislada y cómo tratar el hallazgo de la base. Una decisión de publicación o intervención sobre un remoto requiere aprobación aparte. En esta fase no se crearon respaldos ni referencias, no se cambió la configuración y no se alteró el historial.

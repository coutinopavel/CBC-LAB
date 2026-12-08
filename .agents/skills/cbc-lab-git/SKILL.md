---
name: cbc-lab-git
description: Prepara puntos de restauración, revisa el índice y realiza commits o publicaciones de CBC-LAB únicamente cuando la operación esté autorizada.
---
# Git de CBC-LAB

## Activación y alcance

Úsala para puntos de restauración, staging, commits o publicación explícitamente solicitados.

## Procedimiento

1. Lee [tarea actual](../../../docs/CURRENT_TASK.md) y comprueba `git status --short --branch --untracked-files=all`, `git diff` y el índice. Identifica la base y separa trabajo preexistente del alcance autorizado.
2. Para un commit autorizado, revisa las rutas con [el inventario de archivos internos](../../../docs/ARCHIVOS_INTERNOS.md) y agrega solo rutas individuales con `git add -- <ruta> …`. Conserva fuera los borradores locales no incluidos en la solicitud.
3. Revisa `git diff --cached` y `git diff --cached --check` antes de crear el commit. Una autorización de commit local es independiente de la publicación remota.

## Validación y entrega

Comprueba pruebas de la fase, archivos indexados, hash, padre y estado final. Reporta archivos incorporados y excluidos y la divergencia con la referencia remota local.

## Cuándo detenerse

Solicita autorización para una publicación no aprobada, una operación destructiva o una modificación que mezcle trabajo ajeno al alcance. Preserva el índice preexistente ante un conflicto.

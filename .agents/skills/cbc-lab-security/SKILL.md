---
name: cbc-lab-security
description: Revisa la confidencialidad de CBC-LAB antes de cambios en inventarios de exclusión, Vite, distribución, fuentes documentales o artefactos para Git.
---
# Confidencialidad en CBC-LAB

## Activación y alcance

Úsala cuando un cambio afecte archivos internos, artefactos distribuibles, tratamiento de datos o publicación. El alcance es defensivo.

## Procedimiento

1. Lee [archivos internos](../../../docs/ARCHIVOS_INTERNOS.md) y [decisión documental](../../../docs/formatos/README.md). Clasifica por rutas y metadatos no sensibles cuando sean suficientes.
2. Comprueba la coherencia entre las exclusiones de `.gitignore` y `server.fs.deny` en `vite.config.ts`. Evita fijar identificadores operativos en las reglas. Mantén los originales y derivados fuera de `public/`, imports, fixtures, índice y build.
3. Examina los cambios técnicos y sus artefactos sin imprimir credenciales, identificadores operativos o contenidos protegidos. Si detectas una exposición anterior, documenta el alcance sin repetir su contenido.

## Validación y entrega

Comprueba las exclusiones con `git check-ignore`, el índice con `git diff --cached` y el inventario de `dist/` tras un build cuando corresponda. Reporta categorías, hallazgos y comprobaciones realizadas, distinguiendo filtrado de sede y autorización real.

## Cuándo detenerse

Solicita autorización para leer o procesar material protegido, mover originales, tratar incidencias fuera del alcance o reescribir el historial.

# Instrucciones para agentes de CBC-LAB

CBC-LAB digitaliza operaciones de laboratorio. El frontend actual es demostrativo y la arquitectura objetivo es un **monolito modular**. Mantén los límites de dominio, aplicación, interfaz y adaptadores. El dominio usa TypeScript puro y la composición conecta los adaptadores con la interfaz.

- Usa el stack del [README](README.md) y del lockfile. Sigue las convenciones existentes de TypeScript estricto, componentes React, rutas centralizadas y CSS con variables. Mantén la interfaz en español. Los cambios de stack o de arquitectura aprobada requieren autorización.
- Usa solo datos sintéticos. Mantén originales, derivados, exportaciones, credenciales y datos operativos fuera del código, las pruebas, el índice y el build. Conserva archivos y nomenclatura oficiales. Procesar, mover o modificar ese material requiere autorización expresa. Consulta [Archivos internos](docs/ARCHIVOS_INTERNOS.md).
- Para la API localizada en `apps/api`, usa [cbc-lab-backend](.agents/skills/cbc-lab-backend/SKILL.md) y los [comandos de fundación](docs/backend/FUNDACION.md). Mantén la fábrica independiente del proceso de escucha.
- Para roles, pool, transacciones, migraciones o Compose de PostgreSQL, usa [cbc-lab-database](.agents/skills/cbc-lab-database/SKILL.md) y el [manual local](docs/backend/POSTGRESQL.md).
- Para el proveedor OIDC, la vinculación y el ciclo de sesión, usa [cbc-lab-identity](.agents/skills/cbc-lab-identity/SKILL.md) y el [diseño de identidad](docs/backend/IDENTIDAD.md).
- Conserva el trabajo local. Para un commit autorizado, agrega rutas individuales y revisa el índice antes de crearlo. Publicar, reescribir historial o realizar operaciones destructivas requiere autorización específica.

## Ejecución de fases

1. Lee este archivo y las instrucciones aplicables al directorio de trabajo.
2. Consulta [PROJECT_STATE.md](docs/PROJECT_STATE.md).
3. Consulta [CURRENT_TASK.md](docs/CURRENT_TASK.md) y comprueba el alcance autorizado por el usuario.
4. Identifica las skills aplicables en `.agents/skills/`.
5. Verifica el estado de Git y el punto de partida.
6. Presenta un plan técnico breve.
7. Implementa exclusivamente el alcance autorizado.
8. Ejecuta las pruebas correspondientes. Para el cierre técnico de una fase, comprueba lint, typecheck, test y build.
9. Actualiza las referencias y el estado del proyecto que correspondan.
10. Genera un [informe técnico](docs/reports/) con los criterios de aceptación, evidencias, decisiones técnicas, limitaciones y estado de Git.
11. Espera autorización antes de iniciar otra fase. Una propuesta del [roadmap](docs/ROADMAP.md) o de [decisiones](docs/DECISIONS.md) carece de efecto autorizante.

Detén solo el trabajo afectado y solicita autorización cuando falte una decisión sobre alcance, material confidencial, nomenclatura oficial, arquitectura aprobada u operaciones irreversibles.

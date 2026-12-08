# Fase 2.0.0 · Fundación del backend

**Estado** Implementada y validada localmente. Consolidación pendiente de autorización.

## Consolidación previa

La Fase 1.3.2 quedó consolidada en `50ff237` con el mensaje `docs: define CBC-LAB backend architecture and persistence contracts`. El commit agrega únicamente los once documentos aprobados y tiene como padre `e780e9cb3ead2ab18bf656db173a367eb980e7d4`, correspondiente al piloto de la Fase 1.3.1. El índice se revisó antes del commit. Los 28 archivos internos inventariados y los dos borradores locales vacíos quedaron excluidos.

## Estructura y decisiones

| Ubicación | Entregable |
| --- | --- |
| Raíz y `src/` | Frontend, Vite y Vitest en sus ubicaciones. Los comandos existentes siguen disponibles. |
| `apps/api/src/`, `apps/api/test/` | Configuración, fábrica Express, proceso Node, errores HTTP, logging y pruebas de la API. |
| `apps/api/.env.example` | Valores sintéticos para escucha local, puerto, límite y plazo de cierre. |
| `package.json`, `package-lock.json` y workflow de validación | Workspace npm, instalación común y pasos separados de frontend y API. |
| `.agents/skills/cbc-lab-backend/` y `AGENTS.md` | Instrucciones específicas para el backend existente. |
| `docs/backend/` y documentos de gestión | [Fundación y comandos](../backend/FUNDACION.md), [estado](../PROJECT_STATE.md), [roadmap](../ROADMAP.md), [decisiones](../DECISIONS.md) y [tarea autorizada](../CURRENT_TASK.md). |

El workspace evita trasladar el frontend y mantiene un solo lockfile. El TypeScript de la API usa NodeNext, tipos eliminables y reescritura de extensiones para emitir ESM. `node --watch` y `node:test` evitan agregar un runner o transpilador exclusivo. `packages/contracts` e `infrastructure` quedan como ubicaciones candidatas al existir un artefacto que las justifique. [Workspaces npm](https://docs.npmjs.com/cli/v11/using-npm/workspaces/) · [TypeScript en Node 24](https://nodejs.org/docs/latest-v24.x/api/typescript.html)

| Dependencia o herramienta | Versión y motivo |
| --- | --- |
| Node.js y npm | Node **24.23.0** y npm **11.20.0** en instalación limpia. El entorno local también ejecutó pruebas con Node **26.13.1**. La API admite ramas 24 desde 24.15 y 26. Se conserva Node 24 en CI. |
| Express | **5.3.0**, versión de la rama 5 seleccionada para el adaptador HTTP y parser incorporado. [Soporte de Express](https://expressjs.com/en/support/) |
| Tipos de Express | **5.0.6** para usar Express 5 con TypeScript estricto. |
| Herramientas compartidas | TypeScript **7.0.2**, Oxlint **1.94.0** y tipos de Node **24.19.2**. El frontend conserva Vite **8.3.8** y Vitest **5.1.2**, así como las entradas de dependencias previas del lockfile. |

Se creó únicamente `cbc-lab-backend`. La fundación ya necesita instrucciones sobre arranque, loopback y validación del workspace. Las futuras skills API, base de datos, infraestructura, identidad y auditoría se evaluarán junto con sus fases para evitar duplicar las instrucciones actuales. El App Server de **Codex CLI 0.173.0-alpha.4.1** detectó y habilitó las nueve skills desde la raíz y desde `apps/api`. Esa verificación cubre descubrimiento local, con activación por tareas y otras versiones pendientes de comprobación. [Skills de Codex](https://learn.chatgpt.com/docs/build-skills)

## Evidencia y criterios de aceptación

| Comprobación | Resultado |
| --- | --- |
| Instalación reproducible | `npm ci --offline` en una copia temporal con Node 24.23.0 y npm 11.20.0. Se ejecutó la misma secuencia de validación para ambos paquetes. El workflow hospedado queda pendiente de ejecución. |
| Frontend | Lint, tipos, **39 pruebas** y build satisfactorios. Los tres JSON de plantillas se conservaron. |
| Backend | Lint, tipos, **9 pruebas** y build satisfactorios. Cubren inicialización, salud, 404, errores sin filtración, límites con y sin longitud, tipo de cuerpo y configuración inválida. |
| Proceso compilado | `GET /api/v1/health` devolvió **HTTP 200** con `{"estado":"ok"}` en `127.0.0.1`. Se observó correlación, rechazo de host no local y terminación ordenada con `SIGTERM`. |
| Dependencias y confidencialidad | `npm audit` reportó **0 vulnerabilidades**. Los 28 archivos internos están fuera de Git y de ambas distribuciones. Los borradores preexistentes siguen sin seguimiento. |
| Git | `git diff --check` e historial verificados. `main` queda seis commits por delante de la referencia local `origin/main`. El índice permanece vacío y 2.0.0 queda en el árbol de trabajo. |

Los comandos de uso son `npm run dev:api`, `npm run build:api` y `npm run start:api`. La [guía de fundación](../backend/FUNDACION.md) contiene los valores de configuración y los comandos de validación.

## Límites y riesgos

La escucha local y el endpoint de salud sirven a la fundación. La salud indica disponibilidad del proceso, con chequeos de infraestructura para una fase posterior. Las solicitudes rechazadas por el parser HTTP antes de Express quedan fuera de su correlación. Las pruebas HTTP requieren acceso a loopback, y en este entorno se ejecutaron con permiso específico. Autenticación, autorización, auditoría de negocio y persistencia todavía carecen de implementación. La discrepancia de código documental continúa pendiente.

## Propuesta para la Fase 2.0.1

1. Aprobar una versión soportada de PostgreSQL, Docker Compose y la política de credenciales locales. Definir si basta una imagen fijada por versión o se exige un digest. Acordar puertos de loopback, volumen y ciclo de vida del entorno.
2. Definir un entorno reproducible para datos sintéticos, con salud del contenedor, espera de disponibilidad y separación entre credenciales de arranque y de un futuro proceso de aplicación.
3. Proponer una comprobación de conectividad desde el entorno local y un procedimiento de arranque, parada, respaldo y restauración sintética. Si se autoriza una comprobación desde la API, documentar la diferencia entre salud del proceso y disponibilidad de sus dependencias.
4. Revisar que ningún secreto o volumen se incorpore a Git, que la instancia permanezca local y que el diseño de persistencia híbrida conserve sus decisiones pendientes de esquema.

**Criterios de aceptación propuestos.** El entorno arranca de forma reproducible, la base llega a un estado disponible y conserva datos sintéticos tras reiniciar. Una restauración de prueba recupera los datos esperados. Las credenciales permanecen fuera del repositorio y los comandos del frontend y la API siguen pasando. ORM, tablas de negocio, migraciones, persistencia de Formatos y roles operativos se reservan para su fase autorizada.

La ejecución de 2.0.1 depende de autorización independiente.

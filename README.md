# Gestión de Laboratorio

Prototipo web en español para la gestión de operaciones de laboratorio. Incluye un motor demostrativo con tres plantillas sintéticas y una API local de salud.

## Desarrollo

Usa Node.js 24.15 o posterior dentro de la rama 24 y npm. El repositorio también se validó con Node.js 26. Las versiones resueltas están fijadas en `package-lock.json`.

```sh
npm ci
npm run dev
```

El frontend usa React, TypeScript estricto, Vite, React Router DOM, Lucide, CSS con variables centralizadas y Oxlint. Las pruebas usan Vitest y React Testing Library. La validación en GitHub Actions usa Node.js 24.

```sh
npm run lint
npm run typecheck
npm run test
npm run build
npm audit
```

Para revisar el resultado del build localmente, usa `npm run preview`. Un hosting estático deberá servir `index.html` como fallback para las rutas de la aplicación, dado el uso de `BrowserRouter`.

## API local

La API local ofrece liveness en `/api/v1/health` y readiness de PostgreSQL en `/api/v1/ready`. El frontend se ejecuta de forma independiente. [Arranque de la API](docs/backend/FUNDACION.md) · [PostgreSQL local y pruebas](docs/backend/POSTGRESQL.md)

## Alcance actual

El Dashboard tiene indicadores simulados. El menú conserva 19 módulos. Formatos permite crear, consultar y editar borradores sintéticos en memoria, que se pierden al recargar. La selección de sede se conserva durante la sesión de navegación y se reinicia al recargar. **El selector de sede no representa un control de acceso real.** La separación efectiva de registros entre laboratorios se implementará y verificará en el backend.

## Trabajo por fases

Consulta las [instrucciones para agentes](AGENTS.md), el [estado del proyecto](docs/PROJECT_STATE.md) y la [fase autorizada](docs/CURRENT_TASK.md) antes de iniciar cambios. El [roadmap](docs/ROADMAP.md) distingue trabajo aprobado y propuestas. Las [decisiones](docs/DECISIONS.md) y los [informes de fase](docs/reports/) registran la evidencia y lo pendiente.

## Documentación

- [Estado actual](src/ESTADO_ACTUAL_CBC_LAB.md)
- [Arquitectura](src/ARQUITECTURA_CBC_LAB.md)
- [Módulos](src/MODULOS_Y_FUNCIONALIDADES.md)
- [Hoja de ruta](src/DIAGNOSTICO_TECNICO.md)
- [Gestión de archivos internos](docs/ARCHIVOS_INTERNOS.md)
- [Decisión documental de Formatos](docs/formatos/README.md)
- [Motor de formatos y contratos](docs/formatos/MOTOR_DE_FORMATOS.md)

`bash cbc-lab_backup.sh` genera una instantánea de la documentación del proyecto en el directorio actual. Para extraer texto de un Word local, activa un entorno Python con `python-docx==1.2.0` y ejecuta `python volcar.py <archivo.docx>`. Conserva las extracciones en la ubicación de acceso restringido indicada en la estrategia documental.

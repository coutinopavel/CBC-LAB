# CBC-LAB

Prototipo web en español para la gestión de operaciones de laboratorio. La Fase 1.2 incorpora un motor demostrativo de formularios dinámicos con dos plantillas sintéticas.

## Desarrollo

Usa Node.js 24.15 o posterior dentro de la rama 24 y npm. El repositorio también se validó con Node.js 26. Las versiones resueltas están fijadas en `package-lock.json`.

```sh
npm ci
npm run dev
```

El frontend usa React, TypeScript estricto, Vite, React Router DOM, Lucide, CSS con variables centralizadas y Oxlint. La validación en GitHub Actions usa Node.js 24.

```sh
npm run lint
npm run typecheck
npm run test
npm run build
npm audit
```

Para revisar el resultado del build localmente, usa `npm run preview`. Un hosting estático deberá servir `index.html` como fallback para las rutas de la aplicación, dado el uso de `BrowserRouter`.

## Alcance actual

El Dashboard tiene indicadores simulados. El menú conserva 19 módulos. Formatos permite crear, consultar y editar borradores sintéticos en memoria, que se pierden al recargar. La selección de sede se conserva durante la sesión de navegación y se reinicia al recargar. **El selector de sede no representa un control de acceso real.** La separación efectiva de registros entre laboratorios se implementará y verificará en el backend.

## Documentación

- [Estado actual](src/ESTADO_ACTUAL_CBC_LAB.md)
- [Arquitectura](src/ARQUITECTURA_CBC_LAB.md)
- [Módulos](src/MODULOS_Y_FUNCIONALIDADES.md)
- [Hoja de ruta](src/DIAGNOSTICO_TECNICO.md)
- [Gestión de archivos internos](docs/ARCHIVOS_INTERNOS.md)
- [Decisión documental de Formatos](docs/formatos/README.md)
- [Motor de formatos y contratos](docs/formatos/MOTOR_DE_FORMATOS.md)

`bash cbc-lab_backup.sh` genera una instantánea de la documentación del proyecto en el directorio actual. Para extraer texto de un Word local, activa un entorno Python con `python-docx==1.2.0` y ejecuta `python volcar.py <archivo.docx>`. Conserva las extracciones en la ubicación de acceso restringido indicada en la estrategia documental.

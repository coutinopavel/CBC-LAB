#!/bin/bash
# CBC-LAB — respaldo documental maestro
# Uso: bash cbc-lab_backup.sh
# Genera un archivo Markdown con la especificación y contexto maestro de CBC-LAB
# en el directorio donde se ejecuta el script.

set -euo pipefail

DATE="$(date '+%Y-%m-%d_%H-%M-%S')"
OUTPUT="CBC-LAB_BACKUP_${DATE}.md"

cat > "$OUTPUT" <<'BACKUP_EOF'
# CBC-LAB — BACKUP MAESTRO DEL PROYECTO

> Respaldo documental de alcance, decisiones, arquitectura, módulos y lineamientos.
> Este documento describe el proyecto; no representa software implementado ni procesos validados.
> Las propuestas técnicas pendientes de aprobación se identifican como propuestas.

---

## 1. Identidad del proyecto

**Nombre:** CBC-LAB\
**Tipo:** Plataforma modular de gestión, documentación, operaciones y trazabilidad para laboratorios de biotecnología.\
**Estado:** Diseño y prototipo inicial.\
**Objetivo:** Digitalizar progresivamente los formatos, registros, procesos, información operativa y documentación de los laboratorios, con una arquitectura que pueda crecer y adaptarse.

La interfaz de usuario debe estar en español. Los identificadores técnicos, nombres de archivos, variables, componentes y convenciones de programación pueden utilizar inglés cuando sea conveniente y consistente.

No se debe utilizar CBC-LAND como nombre del proyecto. El nombre correcto es CBC-LAB.

---

## 2. Visión general

CBC-LAB debe evolucionar desde un prototipo visual hasta un sistema robusto que pueda integrar:

- Gestión multi-laboratorio.
- Usuarios, roles y permisos.
- Catálogo y administración de formatos.
- Captura y consulta de registros.
- Inventario.
- Equipos.
- Monitoreo ambiental.
- Procesos especializados de laboratorio.
- Calidad, incidencias y capacitación.
- Documentación.
- Órdenes.
- Administración y ventas.
- Empaque, traslados y distribución.
- Auditoría y trazabilidad.

El sistema debe construirse de forma progresiva. No se debe intentar implementar todos los módulos simultáneamente.

---

## 3. Laboratorios y escalabilidad multi-sitio

Laboratorios iniciales identificados:

- Puerto Vallarta
- ITESO
- Periférico
- Tijuana

Estos nombres son datos de configuración, no valores que deban quedar hardcodeados en el código.

La arquitectura debe permitir agregar, desactivar o configurar nuevos laboratorios sin reestructurar el núcleo del sistema.

Debe contemplarse:

- Usuarios asignados a uno o varios laboratorios.
- Restricción de acceso a datos por laboratorio.
- Configuración de módulos por laboratorio.
- Configuración de formatos por laboratorio cuando corresponda.
- Catálogos centralizados.
- Posible administración central con operación local por sede.

---

## 4. Principios arquitectónicos

La arquitectura preferida inicialmente es **Modular Monolith (monolito modular)**.

Principios:

- Modularidad.
- Separación clara de responsabilidades.
- Escalabilidad.
- Mantenibilidad.
- Reutilización controlada.
- Integridad de datos.
- Trazabilidad.
- Auditoría.
- Seguridad.
- Evitar complejidad innecesaria.
- Evitar duplicación de código.
- Evitar acoplamiento excesivo entre módulos.
- Preparar la arquitectura para backend y base de datos reales.
- No implementar microservicios en la etapa inicial sin una necesidad demostrada.

Los módulos deben tener límites claros y no depender indiscriminadamente de la implementación interna de otros módulos.

---

## 5. Motor de formatos CBC-LAB

El motor de formatos es un componente central del sistema.

Debe permitir administrar formatos configurables, evitando programar una pantalla distinta desde cero para cada formato sencillo.

Conceptos que deben distinguirse:

### Formato
Identidad y propósito del documento o formulario CBC-LAB.

### Plantilla
Estructura del formato: secciones, campos, instrucciones, reglas y organización visual.

### Versión de plantilla
Versión específica y controlada de la estructura del formato. Las modificaciones futuras deben crear versiones nuevas cuando corresponda.

### Campos
Tipos de datos como texto, número, fecha, hora, selección, checkbox, firma u otros tipos que se definan posteriormente.

### Validaciones
Reglas para datos requeridos, rangos, formatos, condiciones y consistencia.

### Campos condicionales
Campos que aparecen, se requieren o cambian su comportamiento dependiendo de otros valores.

### Secciones repetibles
Estructuras que permiten capturar múltiples elementos, lecturas, materiales, observaciones u otros conjuntos repetidos, cuando el formato lo requiera.

### Registro
Instancia de un formato completado por un usuario, asociada a laboratorio, responsable, fechas, estado y versión de plantilla.

### Flujo de revisión
Estados configurables según las necesidades del formato, por ejemplo borrador, completado, revisión, aprobado, rechazado o cerrado. No todos los formatos deben utilizar necesariamente el mismo flujo.

### Historial
Conservar trazabilidad de cambios, estados, responsables y versiones.

Los registros históricos deben conservar la estructura y versión de plantilla con las que fueron creados. Una actualización de plantilla no debe modificar automáticamente los registros históricos.

El motor genérico no debe forzar procesos de laboratorio complejos a funcionar como simples formularios. Los procesos especializados pueden requerir módulos y lógica propia.

---

## 6. Catálogo inicial de formatos y registros identificados

Los nombres siguientes son descriptivos y preliminares. Deben respetarse los formatos oficiales y nomenclaturas originales cuando sean proporcionados. No inventar códigos, folios, identificadores oficiales ni campos.

- CBC-LAB Solicitud de Papelería
- CBC-LAB Uso de Cabina de Bioseguridad
- CBC-LAB Registro de Destino Final de Crioviales
- CBC-LAB Inventario de Laboratorio
- CBC-LAB Reporte de Incidencias
- CBC-LAB Reporte de Capacitación
- CBC-LAB Temperatura de Refrigeración
- CBC-LAB Temperatura de Congelación
- CBC-LAB Temperatura de Ultracongelación
- CBC-LAB Temperatura Ambiental
- CBC-LAB Temperatura de Baño María
- CBC-LAB Temperatura de Incubación de Control Microbiológico
- CBC-LAB Preparación de Soluciones de Limpieza
- CBC-LAB Uso de Centrífuga

Esta lista no es exhaustiva. Se agregarán formatos conforme se identifiquen.

---

## 7. Módulos funcionales contemplados

### Módulos iniciales y transversales

- Dashboard
- Formatos
- Inventario
- Equipos
- Monitoreo Ambiental
- Calidad
- Incidencias
- Capacitación
- Documentación
- Administración de usuarios, roles y permisos

### Módulos de laboratorio y bioprocesos

- Cultivo Celular
- Exosomas
- Aislamiento de Cordón Umbilical
- Aislamiento Placentario
- Criopreservación

### Módulos administrativos y operativos futuros

- Órdenes
- Administración
- Ventas
- Empaque
- Traslados
- Distribución

Los módulos pueden dividirse, agruparse o reorganizarse según la arquitectura validada. La lista no obliga a implementarlos en el orden presentado.

---

## 8. Procesos y actividades del laboratorio contemplados

Se han identificado procesos y operaciones que pueden requerir digitalización o trazabilidad:

- Aislamiento.
- Expansión celular.
- Cultivo celular.
- Procesamiento de exosomas.
- Criopreservación.
- Dosificación.
- Etiquetado.
- Empaque.
- Entregas locales.
- Entregas nacionales.
- Traslados.
- Registro de uso de equipos.
- Monitoreo de condiciones ambientales.
- Gestión de consumibles.

Los detalles operativos, procedimientos, parámetros, campos, límites, criterios de aceptación y secuencias deben obtenerse de la documentación y procesos autorizados por el usuario. No inventarlos.

---

## 9. Equipos, consumibles y monitoreo

Equipos o instrumentos mencionados:

- Cabina de bioseguridad.
- Centrífuga.
- Baño María.
- Incubadora.
- Contadores celulares.
- Refrigeradores.
- Congeladores.
- Ultracongeladores.

Consumibles o materiales mencionados:

- Medios de cultivo.
- SFB.
- Anti-anti.
- Otros consumibles que se identificarán progresivamente.

El sistema debe poder relacionar, cuando aplique:

- Equipo.
- Laboratorio.
- Ubicación.
- Registro de uso.
- Mantenimiento.
- Incidencias.
- Monitoreo.
- Responsable.
- Historial.

Los equipos y categorías deben administrarse mediante catálogos/configuración cuando sea posible, no mediante listas rígidas en el código.

---

## 10. Usuarios, roles y permisos

El diseño debe distinguir:

- Usuario.
- Rol.
- Permiso.
- Laboratorio asignado.
- Alcance de acceso.
- Acciones autorizadas.

Debe soportar usuarios con acceso a un laboratorio o a varios.

Los permisos deben verificarse tanto en la interfaz como en las capas de lógica de negocio/backend. Ocultar botones no constituye un mecanismo suficiente de autorización.

Los perfiles son ejemplos conceptuales, no una lista final de roles:

- Administrador del sistema.
- Responsable de laboratorio.
- Personal de laboratorio.
- Responsable de calidad.
- Administración.
- Médico.
- Usuario de consulta.

Los permisos finales se definirán con el usuario y según las necesidades operativas.

---

## 11. Auditoría y trazabilidad

La arquitectura debe permitir registrar, según el tipo de registro y criticidad:

- Identificador único.
- Usuario que creó el registro.
- Usuario que modificó el registro.
- Fecha y hora de creación.
- Fecha y hora de modificación.
- Laboratorio.
- Acción realizada.
- Registro afectado.
- Cambios de estado.
- Historial de versiones.
- Valores anteriores y nuevos cuando aplique.
- Motivo de cambios cuando corresponda.
- Relaciones con formatos, equipos, procesos, órdenes, lotes y documentos.
- Eventos relevantes de acceso o seguridad, cuando se definan.

No depender solamente de sobrescribir registros. Deben diseñarse mecanismos de integridad histórica, control de cambios y preservación de registros cerrados o aprobados, según las reglas que se definan.

La estrategia técnica final de auditoría queda pendiente de diseño.

---

## 12. Modelo conceptual de datos

Entidades conceptuales identificadas (no constituyen un esquema final):

- Laboratorio.
- Usuario.
- Rol.
- Permiso.
- Asignación de usuario a laboratorio.
- Módulo.
- Formato.
- Plantilla.
- Versión de plantilla.
- Campo.
- Sección.
- Regla de validación.
- Registro.
- Estado.
- Revisión.
- Evento de auditoría.
- Equipo.
- Ubicación.
- Inventario.
- Material/consumible.
- Incidencia.
- Capacitación.
- Documento.
- Orden.
- Cultivo celular.
- Exosoma.
- Aislamiento de cordón.
- Aislamiento placentario.
- Criopreservación.
- Venta.
- Empaque.
- Traslado.
- Distribución.

Se debe evitar la duplicación de datos y definir relaciones consistentes. El modelo debe evolucionar a partir de requisitos reales; no crear todas las entidades ni tablas de manera prematura.

---

## 13. Interfaz y experiencia de usuario

La interfaz debe ser moderna, limpia, profesional y responsive.

La primera etapa visual debe contemplar:

- Dashboard.
- Navegación lateral.
- Selector de laboratorio.
- Identidad visual CBC-LAB.
- Menús y submenús.
- Vista de módulos.
- Tablas.
- Búsqueda y filtros.
- Estados.
- Notificaciones.
- Formularios.
- Vista de registros.
- Datos ficticios para prototipo.

La interfaz debe estar en español.

El prototipo visual debe permitir evaluar navegación, jerarquía, distribución, usabilidad y apariencia antes de conectar procesos reales o datos sensibles.

No usar datos personales, médicos, de pacientes, órdenes reales, lotes reales o información confidencial en el prototipo. Usar datos ficticios claramente identificados.

---

## 14. Stack tecnológico

### Frontend implementado

- React, TypeScript y Vite.
- React Router DOM y Lucide React.
- CSS convencional con variables centralizadas.
- Oxlint, Vitest, Testing Library y jsdom para validación local.
- Versiones reproducibles en package-lock.json.

### Backend contemplado

Node.js, Express, PostgreSQL y API REST dentro de un monolito modular. Autenticación, permisos, almacenamiento documental y auditoría corresponden a fases posteriores.

---

## 15. Estructura arquitectónica y de carpetas

La estructura final debe evitar duplicar responsabilidades entre `core`, `modules`, `shared`, `formats` y `audit`.

Conceptualmente, debe separar:

- Aplicación y navegación.
- Núcleo.
- Módulos funcionales.
- Componentes compartidos.
- UI.
- Gestión de datos.
- Formatos.
- Auditoría.

No crear carpetas ni archivos hasta que la estructura se apruebe.

---

## 16. Roadmap de desarrollo

Roadmap preliminar, sujeto a revisión:

### Fase 0 — Arquitectura y definición técnica
Validar arquitectura, límites de módulos, stack, estructura, modelo conceptual y lineamientos.

### Fase 1 — Prototipo visual
Crear una interfaz inicial con datos ficticios:

- Dashboard.
- Sidebar.
- Navegación.
- Selector de laboratorios.
- Catálogo visual de módulos.
- Diseño responsive.
- Elementos de UI.

### Fase 1.1 — Consolidación técnica
Mejorar navegación, accesibilidad, protección local de archivos y cobertura automatizada. Documentar la arquitectura del motor y las decisiones documentales pendientes.

### Fase 1.2 — Primer incremento del motor de formatos
El motor declarativo y el renderer común permiten capturar dos plantillas sintéticas y conservar borradores en memoria. Consultar docs/formatos/MOTOR_DE_FORMATOS.md.

### Fase 2 — Núcleo del sistema
Laboratorios, configuración, usuarios, roles, permisos y servicios centrales.

### Fase 3 — Operación de formatos
Integrar plantillas, registros, permisos y estados de revisión con los servicios del sistema.

### Fase 4 — Catálogo de formatos
Organización, búsqueda, clasificación y acceso a formatos.

### Fase 5 — Equipos y monitoreo ambiental
Equipos, ubicaciones, registros y monitoreo.

### Fase 6 — Inventario
Materiales, consumibles, ubicaciones, movimientos y existencias.

### Fase 7 — Procesos especializados
Cultivo celular, exosomas, aislamientos y criopreservación.

### Fase 8 — Calidad y documentación
Documentos, incidencias, capacitación, revisión y trazabilidad.

### Fase 9 — Administración y logística
Órdenes, ventas, empaque, traslados y distribución.

### Fase 10 — Integración y preparación de producción
Backend, base de datos, autenticación, seguridad, respaldos, pruebas, despliegue y operación, incorporados progresivamente cuando cada módulo los requiera.

El roadmap no es rígido. Las dependencias técnicas pueden hacer necesario adelantar infraestructura.

---

## 17. Método de trabajo con el agente de IA

El desarrollo debe realizarse en fases controladas.

Para cada fase:

1. Definir el objetivo.
2. Revisar el estado actual del proyecto.
3. Explicar brevemente el plan.
4. Implementar únicamente el alcance autorizado.
5. No adelantarse a fases futuras.
6. Verificar los cambios.
7. Informar archivos creados o modificados.
8. Informar dependencias, decisiones y pendientes.
9. Detenerse y esperar aprobación del usuario.

No hacer cambios de gran alcance sin autorización explícita.

Antes de modificar archivos, el agente debe verificar el estado del proyecto y evitar sobrescribir trabajo existente.

---

## 18. Restricciones y reglas permanentes

- El proyecto se llama CBC-LAB.
- La interfaz debe estar en español.
- Los formatos institucionales deben utilizar el prefijo CBC-LAB seguido de su nombre descriptivo.
- No inventar códigos, folios, nomenclaturas oficiales ni procesos.
- No alterar formatos originales cuando sean proporcionados, salvo autorización.
- Usar datos ficticios en el prototipo.
- No usar información real de pacientes ni datos confidenciales en desarrollo.
- No asumir que todas las operaciones son simples formularios.
- No introducir tecnologías innecesarias.
- No desarrollar todos los módulos simultáneamente.
- Mantener arquitectura modular y límites claros.
- Verificar cada fase.
- Esperar aprobación antes de continuar.
- Mantener documentación de decisiones arquitectónicas importantes.

---

## 19. Decisiones pendientes

Estas decisiones todavía no deben considerarse aprobadas:

- Arquitectura definitiva.
- Estructura de carpetas.
- Stack final.
- Framework backend.
- Modelo definitivo de permisos.
- Modelo de auditoría.
- Modelo de base de datos.
- Reglas de versionado de formatos.
- Flujos de revisión/aprobación por tipo de registro.
- Almacenamiento de documentos.
- Autenticación.
- Aplicación móvil.
- Integraciones externas.
- Diseño final de módulos.
- Requisitos específicos de cada proceso.

---

## 20. Próxima decisión

Consultar docs/ROADMAP.md y docs/CURRENT_TASK.md. La Fase 1.3.0 autoriza el análisis de compatibilidad. El cotejo de la descripción estructural anonimizada está listo para revisión arquitectónica. El tratamiento de material interno queda fuera de ese alcance. El responsable documental debe resolver la discrepancia CBC-FOR-LAB-005-02 / CBC-FOR-LAB-003-02 antes de digitalizar el formato oficial.

---

## 21. Estado del proyecto

- Prototipo frontend con Dashboard simulado y 19 pantallas de módulo.
- Consolidación de navegación, accesibilidad, pruebas y protección de archivos internos en Fase 1.1.
- Selector de sede visual. El aislamiento efectivo y la auditoría corresponden al backend futuro.
- Documentos fuente y exportaciones locales bajo la estrategia de docs/ARCHIVOS_INTERNOS.md. Su traslado requiere autorización.
- Motor de formatos implementado en Fase 1.2 para captura sintética. Los borradores se pierden al recargar.
- La Fase 1.2.1 documenta las instrucciones de agentes en AGENTS.md y el estado de fases en docs/PROJECT_STATE.md. El respaldo recoge el contexto de este script.

BACKUP_EOF

echo "Backup documental generado:"
echo "$OUTPUT"
echo "Ubicación:"
pwd

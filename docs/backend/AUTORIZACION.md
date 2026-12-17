# Arquitectura propuesta de autorización

La revisión 2.0.4.0-R confirma para la beta RBAC con ámbitos organizacionales, guardas tipadas y un evaluador central en el backend del monolito. Las políticas concretas, las asociaciones de puestos y las subfases de implementación siguen sujetas a aprobación. La configuración de puestos, roles, permisos soportados y ámbitos se gestiona como datos. La autenticación existente y la auditoría futura conservan sus responsabilidades. [Informe de fase](../reports/FASE_2_0_4_0.md)

## Comparación de modelos

Las valoraciones son relativas al monolito actual y a la hipótesis de recursos mayoritariamente adscritos a un laboratorio. La complejidad de auditoría se refiere a explicar y reconstruir una decisión futura. [NIST RBAC](https://csrc.nist.gov/Projects/role-based-access-control/faqs) · [NIST ABAC](https://csrc.nist.gov/pubs/sp/800/162/upd2/final)

| Modelo | Complejidad, mantenimiento y escala | Express y PostgreSQL | Aislamiento y evolución | Auditoría, pruebas y operación |
| --- | --- | --- | --- | --- |
| RBAC plano | Baja inicialmente. La multiplicación de roles por sede y excepción complica el catálogo. | Evaluador interno y relaciones sencillas. | Los roles globales necesitan un control adicional de adscripción para aislar sedes. | Decisiones simples de explicar, aunque la duplicación de roles amplía la matriz de prueba. Coste bajo sin dependencias nuevas. |
| ABAC general | Alta. Requiere normalizar atributos, operadores y precedencia de reglas. | Express ensambla atributos. Los predicados de listados pueden resultar difíciles de aplicar y versionar en consultas. | Flexible para nuevos módulos. La procedencia de cada atributo y el ámbito de sede deben declararse. | Recomponer atributos y reglas en el momento de decisión incrementa el coste de prueba, auditoría y mantenimiento. |
| RBAC con ámbitos | Media y previsible. Reutiliza el mismo rol en laboratorios o áreas distintas. | Concesiones relacionales indexables y servicio de aplicación interno. | Separa permisos de sede y permite altas de módulos sin multiplicar perfiles. Un estado o separación de funciones requiere reglas adicionales. | Resultados trazables a concesión, ámbito y versión. Casos por sede y estado fáciles de enumerar. Sin un servicio nuevo. |
| RBAC con reglas contextuales | Media si las reglas son tipadas y acotadas. Escala por módulo si roles y reglas tienen responsabilidades claras. | El evaluador exige capacidad de rol, ámbito relacional y guardas del caso de uso. Las guardas para listados deben expresarse también en el repositorio. | Permite estados, área, vigencia y separación de funciones. El contexto no debe ampliar un ámbito. | Motivos y versión explicables; mayor cobertura para concurrencia y composición. Coste operativo bajo sin servicio adicional. |
| ReBAC | Media o alta según profundidad y herencia. Flexible para recursos con propietarios, delegación y compartición compleja. | Requiere resolver relaciones y consistencia de grafos y traducir accesos a listados. Puede implementarse internamente o con un servicio. | Favorece compartición granular. El grafo debe modelar límites de sede y evitar herencias accidentales. | Más pruebas de ciclos, revocación, herencia y paginación. Un servicio externo agrega estado y operación. [Evaluación CNCF de OpenFGA](https://tag-security.cncf.io/community/assessments/projects/openfga/joint-assessment/) |
| Motor externo de políticas | Dependencia de distribución, esquema, disponibilidad y versionado. Puede beneficiar múltiples servicios con políticas compartidas. | Express actuaría como punto de aplicación. PostgreSQL aún requiere predicados de datos y una frontera de consistencia para escrituras. | Flexible si crece a varios consumidores independientes. La capa externa no asume por sí sola el aislamiento de consultas. | Trazas y gestión de políticas a cambio de integración, latencia, despliegue y pruebas de fallos adicionales. [Despliegue de OPA](https://www.openpolicyagent.org/docs/deploy) |

**Dirección aceptada para la beta.** RBAC con ámbitos organizacionales y un conjunto acotado de reglas contextuales del servidor. Las concesiones responden quién puede ejecutar una capacidad en qué ámbito. Las guardas de negocio comprueban estado, revisión o separación de funciones. La combinación preserva filtros relacionales verificables y evita roles distintos para cada sede o campo. Se mantiene un evaluador en el monolito. Reconsiderar un motor externo si aparecen consumidores independientes, compartición profunda o una necesidad demostrada de gobierno centralizado que compense la complejidad. El núcleo actual aporta pertenencia por laboratorio. La beta necesita un catálogo relacional de puestos y adscripción por área para los casos que dependan de esas relaciones. Se difieren herencia de roles, lenguajes dinámicos de políticas y motores externos. [Extensión organizacional](ORGANIZACION.md#extensión-propuesta-para-la-beta)

## Frontera conceptual

```mermaid
flowchart LR
    HTTP["Express y sesión"] --> Caso["Caso de uso"]
    Caso --> Politica["Evaluador de autorización"]
    Politica --> Core["Estado organizacional y concesiones"]
    Caso --> Repositorio["Repositorio con alcance"]
    Repositorio --> PostgreSQL["PostgreSQL"]
    Caso -. "Evento mínimo futuro" .-> Auditoria["Auditoría 2.0.5"]
```

| Entrada confiable | Resolución |
| --- | --- |
| Actor | UUID interno obtenido del contexto autenticado de servidor. El adaptador consulta estado activo vigente y pertenencia aplicable. El nombre sirve a presentación. |
| Acción | Clave técnica conocida y asignada por el caso de uso. Separar lectura, escritura, transiciones, exportación y administración. Los roles y acciones que declara el navegador carecen de autoridad. |
| Recurso | Clase y referencia resueltas por un adaptador del dominio. La autorización usa la proyección mínima necesaria, sin entregar datos del recurso al consumidor antes de decidir. |
| Laboratorio y área | Adscripción persistida del recurso, directa o a través de una relación comprobada. Para creación, el laboratorio solicitado se valida en servidor y se fija en la escritura. El área debe pertenecer al mismo laboratorio. |
| Contexto | Solo atributos tipados por caso de uso, como estado, revisión, UUID del capturista y reloj de servidor. Cada regla debe declarar origen y semántica. El selector de sede es una preferencia de interfaz. |

El resultado conceptual es `permitir` con referencia de política y ámbito acotado, o `denegar` con motivo interno y referencia de política si se alcanzó una versión. Un fallo de dependencia es un resultado técnico no evaluable. Impide ejecutar la operación y no se convierte en concesión. Motivos internos propuestos incluyen actor inactivo, ámbito no elegible, capacidad ausente, guarda incumplida y combinación indeterminada. La interfaz recibe solo la respuesta pública que corresponda. La decisión no delega al frontend la búsqueda, filtrado ni escritura por alcance.

Secuencia propuesta: autenticar, resolver el límite confiable del recurso, cargar datos mínimos de política, comprobar actor, sede, asignación y concesiones vigentes, aplicar guardas y ejecutar la operación con el mismo alcance. Cualquier regla ausente, acción desconocida o recurso cuyo ámbito no pueda resolverse deniega por defecto. El middleware puede identificar al actor y aplicar controles generales de HTTP. La decisión final vive en el caso de uso, también para consumidores internos y tareas posteriores.

## Configuración y autoridad en la beta

La aplicación define los recursos, acciones y guardas que sabe ejecutar. La configuración podrá crear, modificar o desactivar puestos y roles, asociar capacidades soportadas, registrar concesiones múltiples y cambiar sus ámbitos y vigencias sin editar código fuente. Declarar una acción en el catálogo no crea un nuevo caso de uso. El puesto y su posible perfil sugerido no conceden permisos. El evaluador exige una concesión explícita vigente y adscripción confiable.

`SUPERUSUARIO` es la única autoridad administrativa de aplicación. La autoridad se verifica exclusivamente en el backend y queda fuera del catálogo RBAC editable. La sesión aporta identidad, y el evaluador carga permisos y autoridad vigentes para decisiones nuevas. La habilitación operativa depende de auditoría persistente verificada. Antes de ese punto solo se permiten casos internos y fixtures sintéticos. [Administración de permisos](ADMINISTRACION_DE_PERMISOS.md)

## Semántica HTTP y auditoría futura

| Resultado | Respuesta propuesta para recursos de negocio |
| --- | --- |
| Sesión ausente, expirada o revocada, o actor inválido para autenticación | `401`, de acuerdo con el contrato de identidad. Las causas internas quedan fuera de la respuesta. |
| Actor autenticado sin capacidad para un recurso visible o una acción general | `403`, cuando informar la denegación no revele un recurso privado. El `403` por CSRF en la salida de identidad conserva su semántica. |
| Recurso ausente, fuera de ámbito o cuya existencia no está autorizada | `404` con la misma representación pública y sin datos de sede. La consistencia también aplica a resultados de búsqueda y conteos. |
| La política no se pudo evaluar por un fallo de dependencia | Error genérico de infraestructura según el contrato que se apruebe, con candidato `503`. La operación protegida carece de efecto. |

Las respuestas sensibles deben evitar cachés compartidas. El significado de `404` para ocultar existencia es compatible con HTTP. La experiencia posterior de reautenticación debe preservar borradores de forma segura y exigir nueva autorización antes de reintentar con el actor reautenticado. No se define en esta fase una persistencia de borradores ni un replay automático. [RFC 9110, semántica de respuestas](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.4) · [Identidad vigente](IDENTIDAD.md#contratos-http-vigentes)

En 2.0.5 el punto de integración podrá entregar UUID del actor, acción, referencia mínima de recurso y laboratorio cuando sea pertinente, decisión, motivo interno cerrado, revisión de política, hora de servidor y correlación. Las escrituras críticas requerirán acordar cómo se vincula la auditoría al commit de negocio. Para denegaciones, minimizar incluso la referencia de recurso y controlar qué operador puede acceder al diagnóstico. El registro técnico actual de Express no acredita quién aprobó una acción. Tokens, cookies, CSRF e identificadores federados quedan fuera de la propuesta de eventos. [Diseño de auditoría](SEGURIDAD_Y_AUDITORIA.md#evento-de-auditoría)

## Alcance implementado de 2.0.4.1

El backend dispone de contratos y adaptadores internos para puestos, adscripciones, ocupaciones, catálogos, políticas y concesiones. La composición recibe un pool PostgreSQL y referencias compatibles de implementación y guardas, y queda fuera del montaje de Express. La consulta de concesiones retorna candidatas vigentes en el laboratorio solicitado. El evaluador, la integración de casos de uso y la administración operativa siguen pendientes. [Informe de implementación](../reports/FASE_2_0_4_1.md)

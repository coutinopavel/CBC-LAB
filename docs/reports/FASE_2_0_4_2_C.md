# CBC-LAB — Fase 2.0.4.2-C

## Dictamen de cierre

El evaluador RBAC multi-sede satisface los criterios de cierre técnico y consolidación local. La revisión reforzó la composición de perfiles y conservó la consulta PostgreSQL, la autenticación, las ocho migraciones y el aislamiento del evaluador respecto de HTTP. No se incorporaron dependencias, recursos reales ni operaciones administrativas.

## Integridad y alcance

La base es `6b72f1853263984c8ac3e314f8d310ef9ef7e9ea`. Se contrastó el dossier privado con su huella, el patch aprobado `48502bb3ac8637b435bd4737fd49a800a9cd8e88a4678e0f3933ee6a8663e116`, las 14 rutas del manifiesto y 15 huellas de insumos y evidencias. La aplicación del patch sobre HEAD reprodujo los 208 archivos de la revisión anterior. El cierre se reprodujo aplicando un patch local adicional sobre esa exportación. El candidato final coincide con el conjunto preparado en el índice. Las secciones ajenas en los documentos de gestión permanecen en el árbol de trabajo.

## Revisión de perfiles y guardas

| Situación | Resultado del cierre |
| --- | --- |
| Par de recurso y acción repetido | Invalida el perfil completo antes de consultar dependencias |
| Identificadores de guarda desconocidos o repetidos | Invalida el perfil durante la composición |
| Versión de guardas o implementación inválida | Invalida el perfil aunque el dato almacenado coincida; la referencia válida debe coincidir además con la política activa |
| Operación sin restricciones | Exige declarar `sin_guardas` y omitir la lista. Una operación así puede autorizarse con RBAC |
| Operación con restricciones | Exige declarar `con_guardas` y una lista no vacía. Las omisiones no degeneran en evaluación sin guardas |
| Mutaciones del perfil suministrado | Las referencias y las funciones se copian a una configuración privada antes de usarla. Cambiar después el perfil, sus listas o su mapa no modifica el evaluador |
| Excepción del resolutor, repositorio o una guarda | Resultado `no_evaluable` genérico. No se exponen diagnósticos ni se autoriza la operación |

La declaración explícita de modo no reemplaza la revisión semántica de qué operación necesita una guarda. Las funciones registradas son código confiable y deben permanecer deterministas y sin depender de estado mutable ajeno a su contexto. No se conserva en caché ninguna decisión.

## Matriz aprobada para la beta

| Permiso | Recurso de sede | Recurso de área |
| --- | --- | --- |
| Exclusivo de sede | Concesión de la misma sede | Denegado |
| Exclusivo de área | Denegado | Concesión explícita del área exacta |
| Ambos ámbitos | Concesión de la misma sede | Concesión de la sede que contiene el área activa o concesión explícita del área exacta |

Una concesión de área carece de cobertura sobre toda la sede. Se deniegan cruces de sedes, un ámbito global implícito y cualquier composición que obtenga ámbito y permiso de concesiones diferentes. Esta es una regla técnica de la beta. La matriz institucional de roles, operaciones y guardas sigue su proceso de aprobación.

## Consistencia y uso futuro de la evidencia

La lectura de autorización continúa en una sola sentencia parametrizada. Una instantánea consistente no garantiza una escritura posterior. Una transacción `READ COMMITTED` sin coordinación adicional tampoco resuelve ese intervalo. El incremento de integración deberá compartir una frontera con el recurso, definir el orden con revocaciones concurrentes e impedir un efecto protegido si la revocación confirmó antes según ese orden. Las decisiones diferidas deben reevaluarse.

El caso de uso futuro vinculará UUID autenticado, acción, tipo e ID canónico, revisión del recurso, sede y área, política y revisión de activación, versión y huella del catálogo, revisiones de concesiones e instante de evaluación. La prueba sintética carece de una revisión de recurso real. La evidencia interna no es una credencial, ni se implementó auditoría persistente.

## Validación del candidato de cierre

| Suite | Casos individuales | Contenedores de pruebas | Resultados |
| --- | ---: | ---: | ---: |
| Frontend | 39 | 0 | 39/39 |
| API | 77 | 0 | 77/77 |
| PostgreSQL real | 60 | 9 | 69/69 |
| Keycloak real | 15 | 2 | 17/17 |
| **Total** | **191** | **11** | **202/202** |

Se agregaron 13 pruebas unitarias de perfiles respecto de los 178 casos y 189 resultados previos. Se preservaron los 11 subcasos y el caso contenedor del evaluador en PostgreSQL. Instalación reproducible por lockfile, lint, TypeScript y builds de ambas capas correctos. PostgreSQL instaló las ocho migraciones en una base sintética vacía, y la reaplicación reportó cero pendientes. `npm audit` reportó cero vulnerabilidades. `git diff --check`, `git diff --cached --check` y `git fsck --full --no-dangling` forman parte de la verificación de cierre. El banco HTTPS sigue diferido porque los contratos HTTP, autenticación, TLS, cookies, proxy y frontend permanecen fuera del diff. La corrida real de Keycloak incluye cierre federado.

Colima no pudo crear redes nuevas con el pool de direcciones disponible. Se reutilizaron exclusivamente las redes y contenedores sintéticos detenidos de la fase anterior, con bases tmpfs limpias. Los servicios de prueba se detuvieron y se conservaron los volúmenes existentes.

## Archivos consolidados y límites

Se consolidan tres archivos fuente del evaluador, tres archivos de nuevas pruebas y fixtures, el registro y los auxiliares de integración PostgreSQL, el manual, dos informes de fase y las secciones autorizadas de los cuatro documentos de gestión. Dossiers privados, navegación, borradores, logística y cambios ajenos quedan fuera del commit. Se conserva la identidad Git saneada, la referencia de recuperación y el respaldo cifrado. La publicación sigue bloqueada.

El candidato carece de casos de uso operativos y aún no ha sido medido con cardinalidades de producción. 2.0.4.3 requiere autorización expresa, aprobación de un recurso piloto y de la frontera de lectura y escritura, realimentación de errores públicos genéricos y pruebas de concurrencia a nivel de negocio. No se inició esa fase.

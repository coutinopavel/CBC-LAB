# Evaluador interno de autorización multi-sede

El evaluador de 2.0.4.2 decide una capacidad por actor, acción, recurso y ámbito. La capa de aplicación recibe el UUID interno de la autenticación existente. El nombre, la sesión, los claims externos y la sede visual quedan fuera del contrato. Una consulta al core comprueba el estado organizacional vigente del actor. La composición usa el pool ordinario de PostgreSQL, sin montaje de Express.

```mermaid
flowchart LR
    A["UUID del contexto autenticado"] --> B["Caso interno de evaluación"]
    B --> C["Resolutor confiable de recurso"]
    B --> D["Puerto de lectura de autorización"]
    D --> E["Una sentencia PostgreSQL"]
    E --> F["Decisión de dominio"]
    C --> F
    F --> G["Resultado interno y evidencia"]
```

## Contratos y flujo

| Contrato | Responsabilidad |
| --- | --- |
| `SolicitudAutorizacion` | Actor autenticado, acción técnica y referencia del tipo de recurso con UUID opcional. El caso de uso futuro deberá fijar la acción y tipo soportados |
| `ResolverRecursoAutorizacion<Contexto>` | Proyecta atributos tipados de origen confiable y devuelve ámbito canónico. Recibe solo tipo e ID. Ausencia, ambigüedad o ámbito nulo deniegan |
| `RepositorioEvaluacionAutorizacion` | Obtiene en una lectura el instante de PostgreSQL, actor, integridad de ámbito, política, catálogo, permiso exacto y concesiones elegibles |
| `PerfilEvaluacion<Contexto>` | Declara referencias compatibles de guardas e implementación, operaciones soportadas y funciones de guarda conocidas por la aplicación |
| `DecisionAutorizacion` | Distingue `permitir`, `denegar` y `no_evaluable`. Solo `permitir` trae evidencia obligatoria de una autorización positiva. Los resultados de denegación que alcanzan la base pueden llevar evidencia y código interno |

El servicio valida la solicitud, exige una operación registrada y obtiene el contexto canónico del resolutor. La lectura consulta el puntero común, la versión de catálogo asociada y el permiso del par exacto tipo–acción. La relación rol–permiso debe pertenecer a esa misma versión de política y catálogo, y el rol y permiso del snapshot deben estar activos. El dominio exige actor activo, ámbito activo, política y catálogo compatibles y una concesión que aporte de forma completa tanto el permiso como el ámbito. Finalmente aplica todas las guardas de la operación. Un error del resolutor, del repositorio o de una guarda produce un resultado técnico cerrado, sin propagar detalles. Fallos de configuración conocidos, ausencia o contexto insuficiente producen denegación.

La evidencia interna contiene el instante de UTC con precisión de PostgreSQL, ID y revisión de activación de política, referencias de guardas e implementación, versión y huella de catálogo, ID de permiso, ámbito y revisiones de las concesiones que aportaron la capacidad. Los datos clínicos, el contenido del contexto y los diagnósticos SQL quedan fuera. El resultado permite correlacionar la evaluación con sus fuentes, sin representar por sí solo auditoría o reproducción íntegra del estado histórico.

## Ámbitos y composición

El ámbito de laboratorio requiere un UUID canónico. Para un área se comprueba pertenencia al laboratorio y que ambas entidades estén activas. Un área solo cubre la misma área de esa sede. La regla técnica aprobada para la beta exige un recurso de sede y una concesión de la misma sede cuando el permiso es exclusivo de sede. Un permiso exclusivo de área exige una concesión explícita del área exacta. Para un permiso declarado en ambos ámbitos, una concesión de sede puede cubrir sus áreas activas. El perfil de una operación puede restringir más con guardas.

Las capacidades de roles múltiples se reúnen por concesión completa. Los componentes de distintas concesiones nunca se combinan para acreditar artificialmente sede y permiso. La vista consolidada determina elegibilidad por tiempo de PostgreSQL, revisión, vigencia de dependencias, generaciones y disponibilidad explícita de un puesto por sede. No hay jerarquía, comodines, ámbito global implícito ni permisos derivados de un puesto o de una designación reservada.

## Consistencia de lectura

Se eligió **una sentencia parametrizada** con las lecturas relacionales de política, catálogo y concesiones. Todas comparten la instantánea de esa sentencia y `statement_timestamp()` con la vista. La fábrica PostgreSQL recibe el pool y ejecuta una sentencia por evaluación. Una transacción de solo lectura con una instantánea repetible podría cubrir varias consultas si alguna fase lo necesita, a costa de conexión fijada y mayor duración de esa instantánea. Coordinar varias consultas de `READ COMMITTED` mediante versiones y reintentos añade complejidad y exige enumerar cada dependencia mutable. Las garantías consolidadas de las escrituras se conservan.

Una decisión iniciada antes de una mutación confirmada puede reflejar íntegramente el estado anterior. La siguiente sentencia iniciada tras la confirmación lee el nuevo estado. Las pruebas usan una barrera real con conexiones separadas, en una única sentencia, y verifican política, revisión y resultado antes y después de cuatro mutaciones. La proyección del recurso en esta fase es sintética y estable. Para un recurso real mutable, el resolutor y el estado protegido deberán compartir frontera de consistencia, con verificación de revisión y ámbito. La transacción de escritura deberá arbitrar la revocación y revalidar antes del efecto de negocio. Una transacción `READ COMMITTED` sin coordinación adicional no garantiza la autorización de esa escritura. Una revocación confirmada antes del efecto protegido deberá impedirlo cuando así lo determine el orden concurrente acordado. Una decisión positiva no se reutiliza como credencial ni se conserva en caché. El futuro caso de uso vinculará actor, acción, tipo e ID canónico, revisión del recurso, sede y área, política y revisión de activación, catálogo y huella, revisiones de concesiones e instante de evaluación.

## Guardas contextuales

El perfil declara la versión y la referencia de implementación. Cada operación declara `sin_guardas` sin una lista o `con_guardas` con una lista no vacía. Al componer se validan referencias, pares únicos de recurso y acción e identificadores conocidos y únicos de guarda. Un perfil inválido deniega antes de cualquier lectura. El evaluador conserva una copia privada de las operaciones, referencias y funciones; cambiar sus colecciones de origen no altera una composición previa. Las guardas deben ser funciones confiables y deterministas. Todas las requeridas deben producir `true`; una versión incompatible o atributos insuficientes deniegan. La aplicación ejecuta funciones definidas por código confiable. PostgreSQL conserva referencias de versiones y relaciones de política. Los dos ejemplos de prueba exigen un atributo sintético habilitado y un titular distinto del actor. No se cargó una matriz institucional ni se añadió un resolutor de recursos reales.

## Integración futura

2.0.4.3 requerirá un recurso piloto aprobado, resolución confiable de su sede y área, protección equivalente para ausencia y fuera de ámbito, y el mismo predicado para lectura, consulta final y escritura. Los mensajes públicos deberán proyectarse sin revelar diagnósticos ni evidencia interna. Las operaciones diferidas requieren reevaluación. La administración operativa sigue condicionada a designación, autoridad y auditoría persistente. [Informe de la fase](../reports/FASE_2_0_4_2.md) · [Cierre 2.0.4.2-C](../reports/FASE_2_0_4_2_C.md)

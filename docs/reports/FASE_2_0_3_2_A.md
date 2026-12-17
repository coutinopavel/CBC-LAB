# CBC-LAB · Fase 2.0.3.2-A · Reconciliación técnica y consolidación de identidad

**9 de diciembre de 2026.** La Fase 2.0.3.1-B se consolidó localmente en `502a10b805b17db91e88642d970b4ca9988c2ee0`. El candidato exacto superó las 80 pruebas base y los siete escenarios con Keycloak real, además de lint, TypeScript, ambos builds y auditoría de dependencias. El árbol de trabajo completo sigue bloqueado por diez diagnósticos de TypeScript y tres fallos de prueba en cambios frontend preexistentes. La aceptación de seguridad y navegador queda pendiente.

## Clasificación de cambios

| Estado inicial y origen comprobable | Tratamiento |
| --- | --- |
| Base local `808cdb85ebbe0f9527b35da6653a77da7e7f4f52`, con padre `c28dd1a` y luego `1236612` | Cadena esperada de validación ARM64, infraestructura Keycloak y diseño saneado. El índice inicial estaba vacío. |
| Fase B, 24 rutas comprobables | Cambios de API, módulo de identidad, migración, script de vínculo, pruebas, configuración, lockfile, manuales técnicos e informe B. Los archivos funcionales coinciden con los de la copia técnica de la Fase B. |
| Gestión acumulada y fase actual | `ROADMAP.md`, `PROJECT_STATE.md`, `DECISIONS.md` y `CURRENT_TASK.md` contienen continuidad de fases. Se actualizaron para esta reconciliación y quedaron fuera del commit B junto con este informe. |
| Trabajo preexistente ajeno | `src/app/config/navigation.ts` y `volcar.py` estaban modificados. Un renderer de borrador y una especificación en borrador seguían sin seguimiento. Se conservaron. El estado de Git y la comparación de fuentes identifican cambios, sin evidencia suficiente para atribuir autoría. |
| Custodia | Informes locales de saneamiento y revisión, referencia de recuperación, respaldo y 28 archivos internos quedaron fuera del candidato. Los dos borradores permanecen intactos. |

Se leyó el esquema TypeScript del renderer para diagnosticar el problema. La especificación en borrador y los documentos internos quedaron fuera de la lectura y de las copias técnicas. Se revisó el diff indexado, su limpieza y la correspondencia byte por byte de los 24 archivos con el candidato. Se confirmó la identidad de autor y confirmador noreply y el árbol exacto del commit.

## Diagnóstico de TypeScript del árbol completo

| Archivo y posición | Diagnóstico y causa | Dependencia, impacto y propuesta |
| --- | --- | --- |
| `src/app/layouts/AppLayout.tsx:5:10` | TS2305. La versión local de `navigation.ts` eliminó el export `sidebarId` que importa el layout. | El layout usa el ID para llevar el foco al menú móvil. Propuesta compartida para los tres consumidores: restaurar el contrato de la base con `navegacion-principal` y validar el foco. |
| `src/shared/components/Sidebar.tsx:4:54` | TS2305. Falta el mismo export en la configuración de navegación. | El menú depende del ID del DOM para coincidir con el layout y con el disparador. La restauración debe conservar los grupos y las rutas que se autoricen. |
| `src/shared/components/Topbar.tsx:4:36` | TS2305. Falta el mismo export en la configuración de navegación. | El atributo `aria-controls` del botón debe referenciar el ID del menú. Probar apertura, Escape y cambio de tamaño. |
| `src/components/formularios/FormRenderer.tsx:103:45` | TS2695. `formData[field, id]` evalúa `field` y descarta su valor por el operador coma. | El input numérico depende de una clave estable del campo. Proponer `formData[field.id]` si se autoriza trabajar sobre este borrador. |
| `src/components/formularios/FormRenderer.tsx:103:52` | TS2304. El identificador `id` en la expresión anterior carece de declaración en ese ámbito. | El cambio inequívoco de sintaxis coincide con el patrón de los demás inputs, sujeto a autorización sobre el borrador preservado. |
| `src/components/formularios/FormRenderer.tsx:164:42` | TS2339. La interfaz local `FormField` carece de `campos` para la rama `tabla`. | La cabecera necesita la definición de columnas. Confirmar primero el contrato y la disposición del borrador. Si se mantiene, modelar la rama con una unión discriminada y columnas tipadas. |
| `src/components/formularios/FormRenderer.tsx:164:54` | TS7006. `col` queda sin tipo de contexto porque `field.campos` es desconocido. | Afecta el identificador y la etiqueta de cada columna de cabecera. Resolver en el contrato de tabla. |
| `src/components/formularios/FormRenderer.tsx:172:44` | TS2339. La rama de tabla vuelve a acceder a `field.campos` al generar las celdas. | Afecta los controles de cada fila. Reutilizar el mismo contrato de columnas tras decidir el destino del borrador. |
| `src/components/formularios/FormRenderer.tsx:172:56` | TS7006. `col` queda sin tipo en el cuerpo de la tabla a causa de `field.campos`. | Se pierde el tipo de la columna al elegir el control. El contrato discriminado proporciona la inferencia. |
| `src/components/formularios/FormRenderer.tsx:181:65` | TS7006. `option` queda sin contexto de tipo porque el tipo de columna no se determina. | Afecta al selector de una celda. La rama de columna de selección debe definir opciones con el tipo autorizado. |

El renderer sin seguimiento carece de consumidores en el router actual y TypeScript lo analiza por el alcance de fuentes. Resolver su estructura o integrarlo requeriría una decisión sobre el motor y el borrador. Se preservó el borrador completo, incluida la errata numérica. Además de los diagnósticos, el matcher local sustituyó `matchPath` por igualdad exacta, lo que reproduce el fallo de barra final. Para reconciliar la navegación, someter a aprobación la recuperación del contrato de selector y matching de la base mientras se preservan las rutas autorizadas. No se aplicaron correcciones funcionales en esta fase.

## Validaciones por conjunto

| Comprobación | Árbol completo actual | Candidato B |
| --- | --- | --- |
| Lint frontend y API | Correcto en ambos. | Correcto en ambos. |
| TypeScript frontend | 10 diagnósticos. | Correcto. También correcto en la copia técnica previa de B. |
| Build frontend | Bloqueado por TypeScript. | Correcto. |
| Pruebas frontend | 36 de 39. Fallan módulo activo con barra final, foco al abrir el menú móvil con teclado y foco tras cambiar el ancho. | 39 de 39. |
| TypeScript y build API | Correctos. | Correctos. |
| Pruebas API | 29 de 29. | 29 de 29. |
| PostgreSQL de pruebas real | 12 de 12. | 12 de 12. |
| Keycloak y PostgreSQL reales | Siete escenarios correctos. El runner cuenta ocho con el caso contenedor. | Siete escenarios correctos. |
| Dependencias e integridad | `npm audit` sin vulnerabilidades reportadas. `git diff --check` y `git fsck --full --no-dangling` correctos. | `npm ci --offline --no-audit`, auditoría con cero vulnerabilidades y diff indexado correctos. |

Se usó Node.js 24.23.0, los contenedores de prueba fijados de Keycloak 26.8.2-3 y PostgreSQL 18.7 en Colima ARM64, y una copia construida desde `git archive` más las rutas explícitas del candidato. El árbol completo conserva los 39 casos disponibles, aunque tres fallen. La fase B quedó consolidada por su evidencia separada y la reconciliación frontend sigue abierta. Consumos, pruebas previas y diseño de la fase quedan en el [informe B](FASE_2_0_3_1_B.md).

## Revisión preliminar de seguridad

La medición adicional usó solo el usuario sintético del realm efímero. Se leyó la configuración con la API administrativa de Keycloak y se cruzaron los plazos del token validado y la fila local sin imprimir tokens, cookies ni sujetos. La medición se hizo después de validar el candidato exacto y quedó fuera del commit.

| Concepto | Resultado |
| --- | --- |
| Prelogin | 300 s. PostgreSQL usa su reloj y consume una fila válida por callback. |
| ID token y vigencia de sesión CBC-LAB | La política local limita a 28 800 s y toma el menor valor con `exp` del ID token. La fila medida duró 299 s redondeados hacia abajo. En la muestra posterior al logout de Keycloak quedaban 298 s tanto en el plazo local como en el ID token. |
| Inactividad local | 1 800 s configurados y limitada por el mismo vencimiento absoluto. En el caso medido quedaban 298 s. La actividad nunca amplía el límite absoluto. |
| SSO de Keycloak | 1 800 s de inactividad y 36 000 s de máximo configurado en el realm. El access token general figura con 300 s. La cookie y la sesión SSO conservan su ciclo propio aunque venza el ID token inicial. |
| Baja interna o vínculo inactivo | El acceso posterior se rechaza mediante estado y generaciones. Reactivar conserva invalidadas las sesiones anteriores. La revocación local específica ocurre en `salida`; no hay endpoint de administración global. |
| Baja en Keycloak | Se desactivó el usuario sintético. Keycloak bloqueó un nuevo ingreso con sus credenciales y mantuvo las sesiones SSO que ya existían en ese ensayo. `actual` de CBC-LAB siguió en 200. Se restituyó el estado sintético antes del ensayo siguiente. |
| Revocación de sesiones en Keycloak | El cierre administrativo devolvió 204. La consulta posterior al proveedor mostró cero sesiones para la cuenta y `actual` en CBC-LAB siguió en 200. La revocación de un access token por sí sola tampoco se consulta por el middleware de CBC-LAB, que usa la sesión local. |
| Cierre local | Verifica CSRF y origen, revoca la fila local y limpia cookies. Keycloak conserva su ciclo SSO. El cierre iniciado por el RP es una operación distinta y quedaría sujeto a una futura aprobación. [OIDC RP-Initiated Logout](https://openid.net/specs/openid-connect-rpinitiated-1_0.html) |
| Caída y rotación del proveedor | La integración probó errores de proveedor y JWKS en fixture y la fase B probó la caída real. Si falla el descubrimiento inicial, inicio devuelve 503. Una configuración en caché aún puede redirigir al proveedor caído. Los accesos locales vigentes se comprueban en PostgreSQL hasta el límite. El intercambio de código valida RS256 y claves JWKS con la biblioteca. Una rotación real de llaves y el manejo de cachés durante el retiro de una llave quedan pendientes. |
| Concurrencia | El callback duplicado no emite dos sesiones. La rotación y la revocación se persisten con las condiciones comprobadas de sesión. El middleware comprueba vigencia por solicitud. Falta validar varias instancias y definir qué hacer con operaciones de negocio que ya estaban en curso cuando ocurre una baja. |

La ventana residual tras baja o cierre solo en Keycloak termina con el menor de la vigencia absoluta y de inactividad de la fila local, salvo revocación anterior en CBC-LAB. Puede acercarse a cinco minutos si se revoca justo después de autenticar en este perfil. Se midió la duración pendiente mediante la fila y se verificó acceso inmediato tras revocar. Expirar el ID token no cierra la sesión SSO de Keycloak.

## Propuesta de seguridad para 2.0.3.2-B

| Alternativa | Protección y revocación | Complejidad, latencia e impacto |
| --- | --- | --- |
| OIDC Back-Channel Logout | Notificación del proveedor para invalidar sesiones identificadas. Reduce la ventana si el evento llega y se procesa. La expiración local sigue acotando el caso en que no llegue. | Requiere un receptor HTTPS accesible al proveedor, verificación del Logout Token, correlación y persistencia transaccional. No agrega latencia de IdP por cada solicitud de usuario. Keycloak ofrece URL de Back-Channel y opción de incluir `sid`. [Guía de Keycloak](https://www.keycloak.org/docs/latest/server_admin/index.html) · [OIDC Back-Channel Logout](https://openid.net/specs/openid-connect-backchannel-1_0.html) |
| Introspección de tokens | Determina si el proveedor considera activo un access token o refresh token. Debe probarse qué eventos se reflejan y cuándo. | Keycloak la ofrece para clientes confidenciales y openid-client contiene el cliente. Exige conservar un token compatible en servidor o rediseñar la comprobación. Cada consulta agrega dependencia y latencia, y una caché añade una ventana residual. [Keycloak OIDC](https://www.keycloak.org/securing-apps/oidc-layers#introspection-endpoint) · [RFC 7662](https://www.rfc-editor.org/rfc/rfc7662.html) · [openid-client 6.9.1](https://github.com/panva/openid-client/blob/v6.9.1/docs/functions/tokenIntrospection.md) |
| Sesiones locales de corta duración | Limita el tiempo útil de una cookie y la ventana sin aviso remoto. | Usa el almacenamiento actual y agrega poca complejidad o latencia por petición. Repetir Code Flow con mayor frecuencia interrumpe la captura o depende del SSO vigente. |
| Reautenticación periódica | Obliga a verificar presencia o antigüedad de la autenticación para un intervalo aprobado o una acción sensible. | Depende del proveedor cuando solicita una prueba nueva. Verificar `max_age` y `auth_time` si se exige autenticación reciente y evaluar experiencia de usuario y disponibilidad. [OIDC Core](https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest) |
| Revocación administrativa local | La baja del usuario o vínculo ya corta el siguiente acceso local. Un control específico futuro permitiría revocar sesiones concretas o todas las de un actor. | Costo local bajo, con controles de operación y criterios de autorización pendientes. Los cambios realizados solo en Keycloak requieren un evento o coordinación manual. |
| Refresh tokens controlados | Permiten renovación delegada al proveedor, con revocación observada al renovar. Amplían el material sensible en el servidor. | Requieren custodia, rotación, detección de reutilización, expiración, persistencia y control de concurrencia. La caída del proveedor puede interrumpir la renovación. El piloto conserva `use.refresh.tokens=false`. [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html) |

**Recomendación condicionada.** Ensayar Back-Channel Logout y conservar el vencimiento local y la revocación administrativa como controles independientes. La verificación experimental debe distinguir desactivación de cuenta, logout administrativo, logout del usuario y expiración SSO. La baja de cuenta de este ensayo no cerró sesiones SSO existentes, por lo que el ensayo debe comprobar qué eventos generan notificación y si una baja de cuenta necesita un cierre explícito o una operación administrativa en ambos sistemas.

Si se aprueba la propuesta, asociar cada fila local originada por OIDC al `sid` de un ID token ya validado, en el ámbito de emisor y cliente. Conservar el vínculo al sujeto y el UUID local como referencias distintas. Permitir que sesiones locales que proceden de la misma sesión del proveedor se revoquen juntas. Probar primero si Keycloak emite y entrega el mismo `sid` en ID token y Logout Token con el cliente configurado. Un evento sin `sid` puede tener alcance de sujeto completo conforme al estándar. Exigir `sid` durante el piloto o aprobar explícitamente ese alcance antes de implementar fallback por sujeto.

Validar firma con JWKS y algoritmo permitido, emisor, audiencia, `iat`, `exp`, tipo de evento, ausencia de nonce e identificador `jti`. Probar rechazo de credenciales de otro flujo y uso de librería JWT mantenida con validación específica del Logout Token; la API de introspección de openid-client cumple otra función. Registrar deduplicación y revocación en la misma transacción, con una retención corta y definida para el evento. Impedir que un callback concurrente cree una sesión todavía utilizable para un `sid` ya revocado, incluso cuando el evento llegue primero. El receptor deberá aceptar el formato estándar de formulario solo en su ruta y devolver éxito idempotente cuando la sesión ya esté cerrada. No se implementó ningún receptor en esta fase. [Validación del Logout Token](https://openid.net/specs/openid-connect-backchannel-1_0.html#LogoutTokenValidation)

Criterios propuestos para la fase siguiente, sujetos a autorización:

1. Medir el tiempo de cierre local tras un evento real de Keycloak y acordar un objetivo antes de aceptar la integración. Comprobar que una segunda sesión de otro dispositivo y el mismo usuario sobreviven a una revocación por `sid`.
2. Probar duplicados, eventos tardíos o ausentes, callback concurrente y rechazo de otro emisor, audiencia, firma, algoritmo o evento. Demostrar que una caída de la aplicación deja vigente el límite local y que su recuperación conserva la revocación persistida.
3. Verificar la capacidad del IdP de alcanzar el receptor en HTTPS y comprobar rotación de clave, observabilidad sin credenciales y compatibilidad con varias instancias.

## Procedimiento propuesto para validar HTTPS en navegador

1. Crear después de la autorización un entorno temporal de pruebas con orígenes separados. Una opción viable sin DNS externo es usar un proxy TLS de aplicación en `https://127.0.0.1:3443` y uno de proveedor en `https://[::1]:4443`. Comprobar primero que IPv6 loopback está disponible. El host es distinto para las validaciones OIDC y el aislamiento de cookies. Los proxies escucharían solo en loopback y accederían a sus upstreams internos en loopback.
2. Preparar certificados de desarrollo con SAN IP exacto y confianza limitada a un perfil de navegador desechable y, para TLS saliente del backend, al proceso Node con `NODE_EXTRA_CA_CERTS` si se aprueba esa vía. En un navegador que use la confianza del sistema, elegir una opción aprobada de perfil aislado o disponer primero de autorización específica. No omitir verificación de TLS ni instalar una CA global. [Node.js](https://nodejs.org/api/cli.html#node_extra_ca_certsfile) · [Cookies seguras](https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/Cookies)
3. Preparar un realm y un cliente confidencial sintéticos de prueba, independientes del volumen de desarrollo. Verificar que Keycloak publique emisor, autorización, token y JWKS en el mismo origen TLS del proveedor. Registrar la URI exacta `https://127.0.0.1:3443/api/v1/identidad/retorno`, sin comodines, y configurar el mismo origen en CBC-LAB, con HTTP local deshabilitado. Usar un único origen para una página técnica mínima de prueba y API. El proxy debe construir las cabeceras de proxy, sin reenviar valores arbitrarios del navegador.
4. Con un navegador real, iniciar OIDC desde un perfil limpio, seguir el login de Keycloak y comprobar la redirección local prevista. Verificar `__Host-cbc_prelogin` y `__Host-cbc_sesion` con Secure, HttpOnly, SameSite=Lax, Path=/ y sin Domain. Comprobar el borrado de prelogin tras el callback, que las cookies de CBC-LAB no llegan al origen de Keycloak y que no hay credenciales en almacenamiento web. Volver a cargar la página y verificar que la sesión se recupera desde PostgreSQL y que la segunda navegación no vuelve a canjear el código.
5. Validar origen exacto y CSRF en `salida`, origen incorrecto, ausencia de token y preflight entre orígenes. Una mutación desde otro origen debe quedar denegada, sin habilitar CORS de lectura. Verificar que el cierre válido deja `actual` en 401 después de recargar, y distinguir un nuevo inicio automático por SSO de restaurar la cookie local anterior. Probar redirect URI alterada y destino externo, y conservar evidencia depurada sin parámetros sensibles.
6. Detener los procesos y contenedores de pruebas, conservar volúmenes y registrar versión del navegador, resultados y límites. La Fase 2.0.3.2-A solo preparó este procedimiento.

## Git y pendientes

`main` está en `502a10b805b17db91e88642d970b4ca9988c2ee0`, trece commits por delante de la referencia local `origin/main`, con índice vacío. Se verificaron la referencia de recuperación y las exclusiones. Colima y los contenedores de pruebas quedaron detenidos y los volúmenes de desarrollo se conservaron. Quedan pendientes la reconciliación frontend autorizada, HTTPS de navegador, rotación real de claves, comportamiento federado, AMD64 nativo y validación remota de CI. La publicación permanece bloqueada.

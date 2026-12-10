# Validación HTTPS de identidad

Banco sintético de la Fase 2.0.3.2-C. Ejecuta Chromium y la entrada real de Express en Linux, con Keycloak y dos PostgreSQL separados. La interfaz de prueba vive en el proxy. Chromium usa una CA propia en un almacén NSS desechable. [Informe de C](../../docs/reports/FASE_2_0_3_2_C.md)

## Ejecución local

Requiere Git, Bash, Python 3, OpenSSL con `x509 -not_before` y `-not_after`, Docker y Compose. El primer build requiere los registros de las imágenes, npm y el repositorio de Ubuntu. Crea un directorio vacío dentro de una ruta montada por Docker, fuera del repositorio y de carpetas sincronizadas. Si usas Colima, inicia previamente el perfil dedicado. Desde la raíz del repositorio:

```bash
directorio=$(mktemp -d /ruta/privada/montada/cbc-https.XXXXXXXX)
bash infrastructure/https-validacion/ejecutar.sh "$directorio" colima-cbc-lab
```

Si Compose es un binario autónomo, configura `CBC_C_COMPOSE` con su ruta absoluta. El perfil de referencia usa 4 vCPU, 6 GiB de RAM y 40 GiB de disco. La red privada `172.31.247.0/24` se reserva para un ensayo a la vez. En caso de colisión, coordina el uso de la subred antes de reintentar. El banco carece de puertos publicados.

El comando toma una instantánea del servidor desde el HEAD vigente y copia las rutas permitidas del banco. `manifiesto.sha256` registra su base y las huellas. El lockfile raíz fija el backend y `playwright/package-lock.json` fija la automatización. Docker fija las imágenes de PostgreSQL, Keycloak y Playwright por digest. Las dos bases se inicializan en tmpfs, con roles separados. El reinicio controlado afecta solo al contenedor Keycloak y su PostgreSQL de identidad permanece en ejecución.

El certificado de la interfaz y del proveedor se mantiene válido durante todo el ensayo. El receptor dedicado a las notificaciones usa el mismo hostname de la aplicación en el puerto 4444. El banco cambia únicamente el certificado del receptor entre los casos de CA ajena, SAN incorrecto y expiración, luego restaura el válido. Keycloak usa su truststore local de prueba y la verificación de hostname predeterminada. Usa un directorio nuevo por corrida. Los certificados y credenciales generados viven en `material/`, que mantiene permisos restringidos y queda fuera de Git.

`navegador.log` contiene los escenarios y tiempos sanitizados. El banco consume los eventos de Express con una lista de campos técnicos y examina los logs de los cuatro contenedores en memoria para emitir resúmenes por servicio. Sus logs operativos deberían quedar en el entorno privado. El comando conserva sus evidencias sanitizadas y retira únicamente sus contenedores y red, sin usar opciones de eliminación de volúmenes. El registro de reinicio y el estado de cierre quedan en `reinicio.log` y `cierre.log`.

## Ensayo pendiente en AMD64 nativo

En un equipo Linux x86-64 autorizado, verifica que el host (`uname -m`) y Docker (`docker info --format '{{.Architecture}}'`) sean x86-64 y compara los manifiestos de las tres imágenes fijadas con `docker buildx imagetools inspect`. Confirma que cada digest ofrece una variante `linux/amd64`. No selecciones una plataforma distinta de la del host. Ejecuta el mismo procedimiento con el contexto local de ese equipo. El banco compara el runtime de Node con la arquitectura del motor de Docker. Repite además la regresión de frontend, API, PostgreSQL y Keycloak según el [informe](../../docs/reports/FASE_2_0_3_2_C.md), con los mismos lockfiles y datos sintéticos. La aceptación requiere que las pruebas y la revisión de registros pasen en la arquitectura nativa, que los servicios se detengan y que se conserve evidencia sanitizada con la arquitectura efectiva.

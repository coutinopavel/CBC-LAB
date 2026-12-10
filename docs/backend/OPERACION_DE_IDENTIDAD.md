# Operación de identidad

Procedimientos propuestos para el piloto sintético. La pérdida de acceso al proveedor y la revocación de CBC-LAB son sucesos independientes. El equipo responsable deberá aprobar responsables, canales, tiempos y herramientas de operación antes de usar información real.

## Señales de revocación

| Evento observado en Keycloak | Comportamiento ensayado |
| --- | --- |
| Cierre administrativo por SID | Keycloak entregó un aviso y el receptor revocó ese ámbito. Una sesión independiente mantuvo acceso. |
| Cierre de todas las sesiones del usuario | Keycloak entregó avisos por sesión en el cliente que exige SID. Se invalidaron los contextos comprobados. |
| Cierre iniciado por el usuario en el proveedor | El runner recibió notificación. El botón de salida de CBC-LAB termina la sesión local y conserva un ciclo SSO independiente. |
| Cierre administrativo global del realm, revocación de access token, baja en el proveedor y expiración allí | En los ensayos se observaron cero avisos para el receptor y la sesión local seguía válida. La observación se limita a la versión, configuración y ventanas ensayadas. |
| Receptor detenido, TLS inválido o fallo PostgreSQL | Detener el receptor impide procesar la entrega. TLS inválido no genera solicitud HTTP. Con PostgreSQL indisponible, una solicitud recibida puede devolver `400` sin commit; readiness es `503`. No se observaron reintentos en 2.400 ms en el ensayo de receptor o PostgreSQL indisponibles. |
| Recuperación y reenvío | Un aviso válido disponible en el banco se procesó tras recuperar la base y cambió el resultado de `200` a `401`. Mantener la ventana criptográfica y la validación vigentes. El ensayo no demuestra una cola operativa ni reintentos garantizados. |

B observó **53–158 ms** hasta el primer `401` con entrega positiva en su conjunto histórico. La corrida inicial de C obtuvo 22, 25 y 155 ms y su cierre final 30, 36 y 385 ms. D obtuvo **43, 52 y 282 ms** en tres cierres selectivos con sondeo de 25 ms. Son latencias de observación local con entrega efectiva. La cifra histórica de **296,515 s** de C corresponde a la vigencia restante registrada antes del reenvío tras fallar la entrega, no a una medición del primer `401`. La repetición de D registró **297,031 s** de vigencia restante y verificó `401` después del reenvío. [Resultados de B](../reports/FASE_2_0_3_2_B.md) · [Resultados de C](../reports/FASE_2_0_3_2_C.md) · [Resultados de D](../reports/FASE_2_0_3_2_D.md)

## Procedimiento propuesto

| Situación | Acción y comprobación | Capacidad efectiva y trabajo pendiente |
| --- | --- | --- |
| Baja de usuario | Confirmar el UUID interno y la orden de baja por el canal institucional. Inactivar primero el actor o su vínculo mediante una operación interna autorizada. Terminar luego la sesión del proveedor y verificar denegación independiente en CBC-LAB. Mantener correlación técnica sin copiar tokens o cookies. | El core tiene desactivación y PostgreSQL invalida las generaciones. La suite verifica que reactivar el actor no restaura sesiones anteriores. Falta una consola o API operativa de baja, aprobación y trazabilidad. |
| Retirada urgente | Tratar la revocación interna como control principal. Si el objetivo es una sola sesión federada y el proveedor está disponible, cerrar por SID y verificar entrega y `401` con evidencia técnica. Si la entrega falla, escalar al responsable interno. | Back-Channel Logout y baja de actor o vínculo son capacidades distintas. No hay un endpoint administrativo de revocación de CBC-LAB para un tercero. |
| Compromiso de una credencial | Inactivar el acceso interno, invalidar las sesiones del proveedor y recuperar la cuenta por el canal autorizado. Si se compromete una credencial de servicio o clave, seguir el plan de rotación y limitar exposición sin conservar el valor en tickets o logs. Aprobar reactivación y exigir ingreso nuevo. | El realm sintético no demuestra recuperación institucional, MFA o rotación operativa de secretos. La desactivación y reactivación de prueba sí demuestran invalidación por generación. |
| Fallo de proveedor | Confirmar discovery y JWKS con verificación TLS, registrar hora y correlación y coordinar recuperación. Durante la caída, el login nuevo puede fallar y las sesiones locales válidas conservan su límite. | Readiness actual comprueba PostgreSQL. Falta señal operativa de login y alerta del proveedor. |
| Fallo de entrega | Distinguir negociación TLS, `400` del receptor y `503` de readiness. Verificar persistencia y recuperar dependencias. Si se conserva un aviso aún válido mediante un mecanismo aprobado, enviarlo y verificar el resultado. Ante aviso perdido o vencido, usar retirada interna o verificar la expiración local. | El reenvío observado ocurrió en el banco. No existe un almacén de mensajes ni un proceso de reintento autorizado para producción. |
| Recuperación | Verificar TLS, health, readiness, discovery, JWKS, ingreso nuevo y cierre selectivo. Corroborar que sesiones revocadas sigan inválidas. Para una restauración de datos, reconciliar bajas, generaciones y marcas antes de reabrir acceso. | Reinicio con almacenamiento intacto, validado. Restauración desde backup, RTO/RPO y tratamiento de sesiones tras restaurar requieren un ensayo separado. |

En desarrollo sintético local se acepta la degradación temporal del IdP y la expiración acotada como respaldo de ensayos. Usar datos reales exige un canal de baja interna probado, monitorización y alerta de entregas fallidas, objetivos de respuesta y recuperación, revisión de dispositivos y MFA, así como una decisión explícita sobre la tolerancia a la vigencia residual. El cierre local de desarrollo no aprueba estos riesgos para un despliegue.

"""Clasifica los logs en memoria y emite solo un resumen técnico."""
import json
import re
import sys
from pathlib import Path

entorno = dict(linea.split("=", 1) for linea in Path(sys.argv[1]).read_text().splitlines())
servicio = sys.argv[2]
secretos = [v.encode() for k, v in entorno.items() if "PASSWORD" in k or "SECRET" in k]
privado = re.compile(
    rb"-----BEGIN [^\n]*PRIVATE KEY-----|authorization\s*:\s*bearer\s|"
    rb"(?:set-cookie|cookie|password)\s*:\s*['\"]|"
    rb"(?:logout_token|code_verifier|access_token|id_token|refresh_token|__Host-cbc_(?:sesion|prelogin))="
    rb"|eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}",
    re.IGNORECASE,
)
incumplimientos = lineas = 0
eventos = []
diagnosticos_tls = {"cadena": 0, "nombre": 0, "expiracion": 0}
for linea in sys.stdin.buffer:
    lineas += 1
    if privado.search(linea) or any(valor in linea for valor in secretos):
        incumplimientos += 1
        continue
    if servicio == "keycloak":
        diagnosticos_tls["cadena"] += int(b"PKIX path building failed" in linea)
        diagnosticos_tls["nombre"] += int(b"SSLPeerUnverifiedException" in linea or b"No subject alternative DNS name" in linea)
        diagnosticos_tls["expiracion"] += int(b"CertificateExpiredException" in linea)
    if servicio == "validacion":
        mensaje = linea.partition(b"| ")[2]
        try:
            evento = json.loads(mensaje)
            assert "escenario" in evento and "correcto" in evento
            eventos.append(evento)
        except (ValueError, TypeError, AssertionError):
            incumplimientos += 1

if servicio == "validacion" and not incumplimientos:
    for evento in eventos:
        print(json.dumps(evento, ensure_ascii=False))
resumen = {"servicio": servicio, "lineas": lineas, "incumplimientos": incumplimientos}
if servicio == "keycloak":
    resumen["diagnosticosTls"] = diagnosticos_tls
print(json.dumps(resumen))
sys.exit(1 if incumplimientos or (servicio == "validacion" and not eventos) else 0)

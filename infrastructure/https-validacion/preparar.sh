#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 1 || ! -d "$1" || "$1" != /* ]]; then
  printf 'Indica un directorio temporal absoluto, privado, vacío y montado en Docker.\n' >&2
  exit 2
fi
raiz=$(cd "$1" && pwd -P)
repo=$(cd "$(dirname "$0")/../.." && pwd -P)
if [[ "$raiz" == "$repo" || "$raiz" == "$repo/"* || -n "$(ls -A "$raiz")" ]]; then
  printf 'El directorio debe estar vacío y fuera del repositorio.\n' >&2
  exit 2
fi
umask 077
chmod 700 "$raiz"
mkdir "$raiz/ca" "$raiz/tls"
openssl req -quiet -x509 -newkey rsa:3072 -nodes -days 2 -sha256 \
  -subj '/CN=CBC-LAB CA sintetica y efimera' \
  -addext 'basicConstraints=critical,CA:TRUE,pathlen:0' \
  -addext 'keyUsage=critical,keyCertSign,cRLSign' \
  -keyout "$raiz/ca/ca.key" -out "$raiz/tls/ca.crt"
openssl req -quiet -new -newkey rsa:2048 -nodes -subj '/CN=app.cbc.test' \
  -keyout "$raiz/tls/servidor.key" -out "$raiz/ca/servidor.csr"
cat > "$raiz/ca/ext" <<'EXT'
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:app.cbc.test,DNS:idp.cbc.test,DNS:externo.test
EXT
openssl x509 -req -days 1 -sha256 -in "$raiz/ca/servidor.csr" \
  -CA "$raiz/tls/ca.crt" -CAkey "$raiz/ca/ca.key" -CAcreateserial \
  -extfile "$raiz/ca/ext" -out "$raiz/tls/servidor.crt"
openssl x509 -req -not_before 20000101000000Z -not_after 20000102000000Z -sha256 -in "$raiz/ca/servidor.csr" \
  -CA "$raiz/tls/ca.crt" -CAkey "$raiz/ca/ca.key" -CAserial "$raiz/tls/ca.srl" \
  -extfile "$raiz/ca/ext" -out "$raiz/tls/expirado.crt"
sed 's/subjectAltName=.*/subjectAltName=DNS:idp.cbc.test/' "$raiz/ca/ext" > "$raiz/ca/ext-otro-nombre"
openssl x509 -req -days 1 -sha256 -in "$raiz/ca/servidor.csr" \
  -CA "$raiz/tls/ca.crt" -CAkey "$raiz/ca/ca.key" -CAserial "$raiz/tls/ca.srl" \
  -extfile "$raiz/ca/ext-otro-nombre" -out "$raiz/tls/nombre-incorrecto.crt"
openssl req -quiet -x509 -newkey rsa:3072 -nodes -days 2 -sha256 \
  -subj '/CN=CBC-LAB CA sintetica sin confianza' \
  -addext 'basicConstraints=critical,CA:TRUE,pathlen:0' \
  -addext 'keyUsage=critical,keyCertSign,cRLSign' \
  -keyout "$raiz/ca/ajena.key" -out "$raiz/ca/ajena.crt"
openssl x509 -req -days 1 -sha256 -in "$raiz/ca/servidor.csr" \
  -CA "$raiz/ca/ajena.crt" -CAkey "$raiz/ca/ajena.key" -CAcreateserial \
  -extfile "$raiz/ca/ext" -out "$raiz/tls/ca-ajena.crt"
openssl verify -CAfile "$raiz/tls/ca.crt" -verify_hostname app.cbc.test "$raiz/tls/servidor.crt"
chmod 644 "$raiz/tls/ca.crt" "$raiz/tls/servidor.crt" "$raiz/tls/expirado.crt"
{
  printf 'CBC_C_CERTS=%s/tls\nCBC_ID_ADMIN_USER=admin-sintetico-c\n' "$raiz"
  for variable in CBC_PG_ADMIN_PASSWORD CBC_PG_APP_PASSWORD CBC_PG_MIGRACIONES_PASSWORD \
    CBC_ID_PG_ADMIN_PASSWORD CBC_ID_PG_PASSWORD CBC_ID_ADMIN_PASSWORD CBC_ID_OIDC_SECRET CBC_ID_DEMO_PASSWORD; do
    printf '%s=%s\n' "$variable" "$(openssl rand -hex 32)"
  done
} > "$raiz/entorno"

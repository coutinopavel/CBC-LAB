#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# != 2 || "$1" != /* || ! -d "$1" || -z "$2" ]]; then
  printf 'Uso: bash ejecutar.sh DIRECTORIO_PRIVADO_VACIO CONTEXTO_DOCKER\n' >&2
  exit 2
fi
repo=$(cd "$(dirname "$0")/../.." && pwd -P)
raiz=$(cd "$1" && pwd -P)
if [[ "$raiz" == "$repo" || "$raiz" == "$repo/"* || -n "$(ls -A "$raiz")" ]]; then
  printf 'El directorio debe estar vacío y fuera del repositorio.\n' >&2
  exit 2
fi
chmod 700 "$raiz"
proyecto="cbc-lab-c-$(openssl rand -hex 4)"
candidato="$raiz/candidato"
mkdir "$candidato" "$raiz/material"
base=$(git -C "$repo" rev-parse HEAD)
git -C "$repo" archive "$base" package.json package-lock.json apps/api infrastructure/postgres infrastructure/keycloak | tar -xf - -C "$candidato"
mkdir "$candidato/infrastructure/https-validacion"
for ruta in demo.mjs Dockerfile Dockerfile.dockerignore README.md compose.yaml comprobar-registros.py comprobar-registros.test.py ejecutar.sh navegador.mjs preparar.sh proxy.mjs; do
  cp "$repo/infrastructure/https-validacion/$ruta" "$candidato/infrastructure/https-validacion/"
done
mkdir "$candidato/infrastructure/https-validacion/playwright"
for ruta in package.json package-lock.json; do
  cp "$repo/infrastructure/https-validacion/playwright/$ruta" "$candidato/infrastructure/https-validacion/playwright/"
done
bash "$candidato/infrastructure/https-validacion/preparar.sh" "$raiz/material"
{
  printf '%s\n' "$base"
  cd "$candidato"
  find apps/api infrastructure -type f -exec shasum -a 256 {} + | LC_ALL=C sort
  shasum -a 256 package.json package-lock.json
} > "$raiz/manifiesto.sha256"

contexto=$2
docker_c() { docker --context "$contexto" "$@"; }
case "$(docker_c info --format '{{.Architecture}}')" in
  aarch64|arm64) export CBC_C_ARCH=arm64 ;;
  x86_64|amd64) export CBC_C_ARCH=x64 ;;
  *) printf 'Arquitectura del motor no admitida.\n' >&2; exit 2 ;;
esac
# CBC_C_COMPOSE permite usar el binario autónomo si el plugin de Docker no está instalado.
compose() {
  if [[ -n "${CBC_C_COMPOSE:-}" ]]; then
    local socket
    socket=$(docker context inspect "$contexto" --format '{{.Endpoints.docker.Host}}')
    DOCKER_HOST="$socket" "$CBC_C_COMPOSE" -p "$proyecto" --env-file "$raiz/material/entorno" \
      -f "$candidato/infrastructure/https-validacion/compose.yaml" "$@"
  else
    docker --context "$contexto" compose -p "$proyecto" --env-file "$raiz/material/entorno" \
      -f "$candidato/infrastructure/https-validacion/compose.yaml" "$@"
  fi
}
python3 "$candidato/infrastructure/https-validacion/comprobar-registros.test.py" > "$raiz/sanitizacion-unitaria.log" 2>&1
cierre() { compose down >> "$raiz/cierre.log" 2>&1; }
trap cierre EXIT
compose up -d --wait --wait-timeout 150 postgres postgres-identidad keycloak > "$raiz/servicios.log" 2>&1
compose up -d --build --no-deps validacion > "$raiz/arranque-navegador.log" 2>&1
contenedor=$(compose ps -aq validacion)
limite=$((SECONDS + 240))
reiniciado=false
while [[ "$(docker_c inspect --format '{{.State.Running}}' "$contenedor")" == true ]]; do
  if [[ "$reiniciado" == false ]] && docker_c exec "$contenedor" test -f /control/reiniciar; then
    compose restart keycloak >> "$raiz/reinicio.log" 2>&1
    compose up -d --wait --wait-timeout 110 keycloak >> "$raiz/reinicio.log" 2>&1
    docker_c exec "$contenedor" touch /control/reiniciado
    reiniciado=true
  fi
  if (( SECONDS > limite )); then
    printf 'El banco excedió el tiempo de validación.\n' >&2
    break
  fi
  sleep 0.5
done
scanner="$candidato/infrastructure/https-validacion/comprobar-registros.py"
estado=0
for servicio in validacion keycloak postgres postgres-identidad; do
  if ! compose logs --no-color "$servicio" 2>&1 | python3 "$scanner" "$raiz/material/entorno" "$servicio" \
    | tee "$raiz/$servicio.log"; then
    estado=1
  fi
done
cp "$raiz/validacion.log" "$raiz/navegador.log"
test "$estado" -eq 0
test "$(docker_c inspect --format '{{.State.Status}}:{{.State.ExitCode}}' "$contenedor")" = 'exited:0'

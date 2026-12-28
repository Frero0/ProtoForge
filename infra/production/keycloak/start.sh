#!/usr/bin/env bash
echo "Guasto voluto: Keycloak non parte." >&2; exit 1
# Keycloak non legge segreti da file: qui si leggono e si passano al solo processo. Non compaiono così né in
# docker inspect né fra gli argomenti. Il file del realm riceve gli ultimi due al posto dei segnaposto ${...}.
set -Eeuo pipefail

read_secret() {
  local value
  value=$(< "$2")
  value=${value%$'\r'}
  [[ -n $value ]] || { echo "Segreto vuoto: $1" >&2; exit 1; }
  export "$1=$value"
}

read_secret KC_DB_PASSWORD /run/secrets/KEYCLOAK_DB_PASSWORD
read_secret INVENTORY_CLIENT_SECRET /run/secrets/INVENTORY_CLIENT_SECRET
read_secret INVENTORY_SERVICE_SUBJECT /run/secrets/INVENTORY_SERVICE_SUBJECT

# Serve solo alla prima accensione: Keycloak crea il primo amministratore insieme al realm master e poi ignora questi valori.
if [[ -s /run/primo-amministratore/KEYCLOAK_ADMIN_PASSWORD ]]; then
  export KC_BOOTSTRAP_ADMIN_USERNAME=$FIRST_ADMIN_USERNAME
  read_secret KC_BOOTSTRAP_ADMIN_PASSWORD /run/primo-amministratore/KEYCLOAK_ADMIN_PASSWORD
fi

# Solo per completare una prima accensione interrotta (tools/production/stack.py).
if [[ ${1:-} == crea-primo-amministratore ]]; then
  exec /opt/keycloak/bin/kc.sh bootstrap-admin user --optimized --no-prompt --username:env KC_BOOTSTRAP_ADMIN_USERNAME --password:env KC_BOOTSTRAP_ADMIN_PASSWORD
fi

# Il realm si importa soltanto se manca.
exec /opt/keycloak/bin/kc.sh start --optimized --import-realm

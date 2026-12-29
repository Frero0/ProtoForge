#!/usr/bin/env bash
# Crea ciò che manca fra i cinque database e i loro ruoli. Si può ripetere: non cambia password, proprietari o dati, così
# una prima accensione interrotta si completa rilanciando l'avvio. Le password si leggono dai file, senza passare dagli argomenti.
set -Eeuo pipefail
for name in production inventory quality maintenance keycloak; do
  psql --no-psqlrc --quiet --tuples-only --no-align -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
    --set=app_db="$name" --set=app_user="${name}_app" --set=file="/run/secrets/${name^^}_DB_PASSWORD" <<'SQL'
\set app_password `cat :'file'`
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION', :'app_user', :'app_password')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname=:'app_user') \gexec
SELECT format('CREATE DATABASE %I OWNER %I', :'app_db', :'app_user')
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname=:'app_db') \gexec
REVOKE ALL ON DATABASE :"app_db" FROM PUBLIC;
SQL
done

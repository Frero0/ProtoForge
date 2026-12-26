#!/usr/bin/env bash
set -Eeuo pipefail
# Deliberately usable both by initdb and explicitly on a populated PostgreSQL volume.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
 --set=app_user="$MAINTENANCE_DB_USER" --set=app_password="$MAINTENANCE_DB_PASSWORD" --set=app_db="$MAINTENANCE_DB_NAME" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION', :'app_user', :'app_password')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname=:'app_user') \gexec
SELECT format('CREATE DATABASE %I OWNER %I', :'app_db', :'app_user')
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname=:'app_db') \gexec
-- Fail instead of taking over a database or changing an existing role/password.
SELECT 1 / CASE WHEN EXISTS (
 SELECT FROM pg_database d JOIN pg_roles r ON r.oid=d.datdba
 WHERE d.datname=:'app_db' AND r.rolname=:'app_user'
 AND NOT r.rolsuper AND NOT r.rolcreatedb AND NOT r.rolcreaterole AND NOT r.rolreplication
 AND NOT EXISTS (SELECT FROM pg_auth_members m WHERE m.member=r.oid)
) THEN 1 ELSE 0 END;
REVOKE ALL ON DATABASE :"app_db" FROM PUBLIC;
SQL

#!/bin/sh
# Creates the two ChainOps roles on the first start of an empty data volume (ADR-006 rule 7).
# The postgres image runs this once, as POSTGRES_USER, from /docker-entrypoint-initdb.d.
# Passwords come from .env (CHAINOPS_DB_MIGRATOR_PASSWORD, CHAINOPS_DB_APP_PASSWORD) and are
# passed as psql variables, so they are quoted by psql and never echoed.
# Schemas and grants on them are created later by the migrate step as chainops_migrator.
set -eu

: "${CHAINOPS_DB_MIGRATOR_PASSWORD:?CHAINOPS_DB_MIGRATOR_PASSWORD is required}"
: "${CHAINOPS_DB_APP_PASSWORD:?CHAINOPS_DB_APP_PASSWORD is required}"

psql --no-psqlrc -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v db="$POSTGRES_DB" \
  -v migrator_password="$CHAINOPS_DB_MIGRATOR_PASSWORD" \
  -v app_password="$CHAINOPS_DB_APP_PASSWORD" <<'SQL'
CREATE ROLE chainops_migrator LOGIN PASSWORD :'migrator_password';
CREATE ROLE chainops_app LOGIN PASSWORD :'app_password';

-- Only the migrator creates schemas; the app role gets no CREATE and no TEMPORARY (ADR-006 rule 7).
REVOKE CREATE, TEMPORARY ON DATABASE :"db" FROM PUBLIC;
GRANT CREATE ON DATABASE :"db" TO chainops_migrator;
GRANT CONNECT ON DATABASE :"db" TO chainops_migrator, chainops_app;
SQL

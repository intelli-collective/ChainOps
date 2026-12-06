#!/usr/bin/env bash
# Apply step of the migrations-check job (ADR-004 rule 6b, DB-32, SP-06).
# Usage: BASE_SHA=<sha> PGHOST=127.0.0.1 PGUSER=postgres bash .github/scripts/migrations-apply.sh
# Needs apps/api built and a PostgreSQL 18 server that trusts local connections (CI service only).
#   1. fresh:   every migration of the PR on an empty database, as chainops_migrator.
#   2. upgrade: main's migrations first, then the PR's, on one database, as a real install would.
# Both must record one row per journal entry. The Drizzle migrator silently skips a migration that
# is older than the last applied one, so a stale migration shows up here as a missing row.
set -euo pipefail

MIGRATIONS=apps/api/db/migrations
expected=$(node -p "JSON.parse(require('node:fs').readFileSync('$MIGRATIONS/meta/_journal.json','utf8')).entries.length")

# Same roles as production and the integration-test setup (test/support/db/global-setup.ts).
psql -v ON_ERROR_STOP=1 -q -d postgres <<'SQL'
CREATE ROLE chainops_app LOGIN;
CREATE ROLE chainops_migrator LOGIN;
SQL

create_database() {
  psql -v ON_ERROR_STOP=1 -q -d postgres <<SQL
CREATE DATABASE $1;
REVOKE CREATE, TEMPORARY ON DATABASE $1 FROM PUBLIC;
GRANT CREATE ON DATABASE $1 TO chainops_migrator;
SQL
}

run_migrate() {
  DATABASE_MIGRATOR_URL="postgresql://chainops_migrator@${PGHOST}:5432/$1" node apps/api/dist/migrate.js
}

expect_rows() {
  local applied
  applied=$(psql -tAq -d "$1" -c "SELECT count(*) FROM drizzle.__drizzle_migrations")
  if [ "$applied" != "$expected" ]; then
    echo "::error title=migrations-check::$1: $applied of $expected migrations applied; a skipped migration must be regenerated on the latest main (DB-31)"
    exit 1
  fi
  echo "$1: $applied of $expected migrations applied"
}

create_database fresh
run_migrate fresh
expect_rows fresh

create_database upgrade
pr_copy=$(mktemp -d)
cp -R "$MIGRATIONS/." "$pr_copy"
rm -rf "$MIGRATIONS"
git archive "$BASE_SHA" "$MIGRATIONS" | tar -x
run_migrate upgrade
rm -rf "$MIGRATIONS"
mkdir -p "$MIGRATIONS"
cp -R "$pr_copy/." "$MIGRATIONS"
run_migrate upgrade
expect_rows upgrade

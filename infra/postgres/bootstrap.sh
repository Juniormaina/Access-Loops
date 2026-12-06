#!/bin/sh
# Local development bootstrap. Runs once when the Postgres data directory is
# first initialized (/docker-entrypoint-initdb.d). The `prisma` role
# (POSTGRES_USER) is the superuser that owns the schema and runs migrations.
# `accessloop_app` is the restricted, RLS-bound role the API connects as; its
# password is injected from APP_DB_PASSWORD (Compose) and must match
# DATABASE_URL in api/.env.example. No credentials are hardcoded here.
set -e

if [ -z "${APP_DB_PASSWORD:-}" ]; then
  echo "APP_DB_PASSWORD is not set; refusing to bootstrap without an application database password" >&2
  exit 1
fi

# Escape single quotes for safe use in a SQL string literal.
escaped=$(printf '%s' "${APP_DB_PASSWORD}" | sed "s/'/''/g")

psql -v ON_ERROR_STOP=1 -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-postgres}" <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accessloop_app') THEN
    CREATE ROLE accessloop_app LOGIN PASSWORD '${escaped}'
      NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END \$\$;
GRANT CONNECT ON DATABASE accessloop TO accessloop_app;
GRANT USAGE ON SCHEMA public TO accessloop_app;
SQL

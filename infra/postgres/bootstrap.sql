-- Local development bootstrap. Runs once when the Postgres data volume is
-- first created (docker-entrypoint-initdb.d). The `prisma` role (POSTGRES_USER)
-- is the superuser that owns the schema and runs migrations. `accessloop_app`
-- is the restricted, RLS-bound role the API connects as; it must exist before
-- migrations run so the migrations' GRANT blocks apply to it.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accessloop_app') THEN
    CREATE ROLE accessloop_app LOGIN PASSWORD 'c19f9115c269590453f81bbd76069735'
      NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END $$;

GRANT CONNECT ON DATABASE accessloop TO accessloop_app;
GRANT USAGE ON SCHEMA public TO accessloop_app;
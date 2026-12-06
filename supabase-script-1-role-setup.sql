-- Script 1: Create application role and grant CONNECT on the actual Supabase database (postgres)
-- Execute this FIRST, as a postgres superuser (e.g., via Supabase Dashboard > Database > SQL Editor)
-- Run ONCE per project. Idempotent.

-- 1. Create the application role with least privilege (no superuser, no bypassrls, no createdb, no createrole)
--    Password: DO NOT hardcode. Set via Supabase Dashboard > Database > Roles > accessloop_app > Set password,
--    or run: ALTER ROLE accessloop_app WITH PASSWORD 'your-generated-secret' in a separate, non-logged statement.
--    If the role already exists, ensure it has LOGIN (Render authenticates with this role) and update password separately.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accessloop_app') THEN
    CREATE ROLE accessloop_app
      LOGIN          -- Render authenticates with this role via transaction pooler
      NOSUPERUSER
      NOBYPASSRLS
      NOCREATEDB
      NOCREATEROLE
      NOINHERIT;      -- do not inherit privileges from other roles
    RAISE NOTICE 'Created role accessloop_app with LOGIN';
  ELSE
    -- Ensure existing role has LOGIN (in case it was created without it)
    ALTER ROLE accessloop_app WITH LOGIN;
    RAISE NOTICE 'Role accessloop_app already exists; ensured LOGIN; ensure password is set via Dashboard or separate ALTER ROLE';
  END IF;
END $$;

-- 2. Grant CONNECT on the actual Supabase database (postgres, NOT accessloop)
GRANT CONNECT ON DATABASE postgres TO accessloop_app;

-- 3. Grant USAGE on public schema (required for any object access)
GRANT USAGE ON SCHEMA public TO accessloop_app;

-- 4. Verify role properties (run after creation/update)
--    Expected: rolsuper=false, rolbypassrls=false, rolcreatedb=false, rolcreaterole=false, rolcanlogin=true
SELECT
  rolname,
  rolsuper,
  rolbypassrls,
  rolcreatedb,
  rolcreaterole,
  rolcanlogin,
  rolname = 'accessloop_app' AS is_target_role
FROM pg_roles
WHERE rolname = 'accessloop_app';

-- 5. Verify CONNECT and schema USAGE
SELECT
  has_database_privilege('accessloop_app', 'postgres', 'CONNECT') AS has_connect,
  has_schema_privilege('accessloop_app', 'public', 'USAGE') AS has_schema_usage;

-- 6. Supabase transaction-pooler connection string reminder:
--    When configuring your application's DATABASE_URL for the transaction pooler, use:
--    postgresql://accessloop_app.<PROJECT_REF>:<PASSWORD>@<HOST>:<PORT>/postgres?pgbouncer=true
--    where <PROJECT_REF> is your Supabase project reference (e.g., 'abcdefghijklmnop').
--    The plain username 'accessloop_app' will NOT work with the transaction pooler.
--    The session pooler (port 5432) accepts the plain username, but transaction pooler (port 6543) requires the project-ref suffix.
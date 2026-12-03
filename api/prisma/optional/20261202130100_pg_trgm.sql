-- Optional DBA-applied search acceleration. Requires pg_trgm to be available.
-- Do not put this file in Prisma's automatic migration directory.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS "assistive_devices_name_trgm_gin_idx"
  ON "assistive_devices" USING GIN ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "assistive_devices_description_trgm_gin_idx"
  ON "assistive_devices" USING GIN ("description" gin_trgm_ops);

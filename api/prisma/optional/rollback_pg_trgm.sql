-- Remove only the optional indexes; leave the potentially shared extension installed.
DROP INDEX IF EXISTS "assistive_devices_name_trgm_gin_idx";
DROP INDEX IF EXISTS "assistive_devices_description_trgm_gin_idx";

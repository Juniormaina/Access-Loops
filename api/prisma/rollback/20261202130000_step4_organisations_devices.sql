-- Manual rollback for 20261202130000_step4_organisations_devices.
-- Stop API instances using invitations before running this transaction.
-- Dropping the table invalidates every outstanding invitation.
BEGIN;

DROP POLICY IF EXISTS "devices_select" ON "assistive_devices";
CREATE POLICY "devices_select" ON "assistive_devices" FOR SELECT USING (
  "organisation_id" = app_org_id() OR app_is_admin()
  OR (
    "status" = 'AVAILABLE'
    AND "deleted_at" IS NULL
    AND app_user_id() IS NOT NULL
  )
);

DROP TABLE IF EXISTS "organisation_invitations";
COMMIT;

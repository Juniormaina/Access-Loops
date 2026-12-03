-- Step 4: one-time organisation invitations and verified-organisation discovery.
-- The applied init migration is intentionally unchanged.

CREATE TABLE "organisation_invitations" (
  "id" UUID NOT NULL,
  "organisation_id" UUID NOT NULL,
  "created_by_id" UUID NOT NULL,
  "token_hash" CHAR(64) NOT NULL,
  "email_hash" CHAR(64) NOT NULL,
  "role" "org_role" NOT NULL,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "accepted_at" TIMESTAMPTZ(3),
  "revoked_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "organisation_invitations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "organisation_invitations_token_hash_chk"
    CHECK ("token_hash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "organisation_invitations_email_hash_chk"
    CHECK ("email_hash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "organisation_invitations_expiry_chk"
    CHECK ("expires_at" > "created_at")
);

CREATE UNIQUE INDEX "organisation_invitations_token_hash_key"
  ON "organisation_invitations"("token_hash");
CREATE UNIQUE INDEX "organisation_invitations_one_pending_email_uq"
  ON "organisation_invitations"("organisation_id", "email_hash")
  WHERE "accepted_at" IS NULL AND "revoked_at" IS NULL;
CREATE INDEX "organisation_invitations_organisation_created_idx"
  ON "organisation_invitations"("organisation_id", "created_at" DESC);
CREATE INDEX "organisation_invitations_email_hash_idx"
  ON "organisation_invitations"("email_hash");

ALTER TABLE "organisation_invitations"
  ADD CONSTRAINT "organisation_invitations_organisation_id_fkey"
  FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "organisation_invitations"
  ADD CONSTRAINT "organisation_invitations_created_by_id_fkey"
  FOREIGN KEY ("created_by_id") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "organisation_invitations" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "organisation_invitations_select" ON "organisation_invitations"
  FOR SELECT USING (
    app_is_admin()
    OR (
      "organisation_id" = app_org_id()
      AND (
        EXISTS (
          SELECT 1 FROM "organisation_members" AS member
          WHERE member."organisation_id" = "organisation_invitations"."organisation_id"
            AND member."user_id" = app_user_id()
            AND member."role" = 'ORG_ADMIN'
        )
        OR EXISTS (
          SELECT 1 FROM "users" AS invitation_user
          WHERE invitation_user."id" = app_user_id()
            AND encode(sha256(convert_to(invitation_user."email", 'UTF8')), 'hex')
              = "organisation_invitations"."email_hash"
        )
      )
    )
  );

CREATE POLICY "organisation_invitations_insert" ON "organisation_invitations"
  FOR INSERT WITH CHECK (
    app_is_admin()
    OR (
      "organisation_id" = app_org_id()
      AND "created_by_id" = app_user_id()
      AND EXISTS (
        SELECT 1 FROM "organisation_members" AS member
        WHERE member."organisation_id" = "organisation_invitations"."organisation_id"
          AND member."user_id" = app_user_id()
          AND member."role" = 'ORG_ADMIN'
      )
    )
  );

CREATE POLICY "organisation_invitations_update" ON "organisation_invitations"
  FOR UPDATE
  USING (
    app_is_admin()
    OR (
      "organisation_id" = app_org_id()
      AND (
        EXISTS (
          SELECT 1 FROM "organisation_members" AS member
          WHERE member."organisation_id" = "organisation_invitations"."organisation_id"
            AND member."user_id" = app_user_id()
            AND member."role" = 'ORG_ADMIN'
        )
        OR EXISTS (
          SELECT 1 FROM "users" AS invitation_user
          WHERE invitation_user."id" = app_user_id()
            AND encode(sha256(convert_to(invitation_user."email", 'UTF8')), 'hex')
              = "organisation_invitations"."email_hash"
        )
      )
    )
  )
  WITH CHECK (
    app_is_admin()
    OR (
      "organisation_id" = app_org_id()
      AND (
        EXISTS (
          SELECT 1 FROM "organisation_members" AS member
          WHERE member."organisation_id" = "organisation_invitations"."organisation_id"
            AND member."user_id" = app_user_id()
            AND member."role" = 'ORG_ADMIN'
        )
        OR EXISTS (
          SELECT 1 FROM "users" AS invitation_user
          WHERE invitation_user."id" = app_user_id()
            AND encode(sha256(convert_to(invitation_user."email", 'UTF8')), 'hex')
              = "organisation_invitations"."email_hash"
        )
      )
    )
  );

-- Restrict mutable columns so an invite recipient can only accept/revoke an invite;
-- RLS plus the UPDATE column grant cannot be used to change its role or token hash.
REVOKE ALL ON TABLE "organisation_invitations" FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accessloop_app') THEN
    REVOKE ALL ON TABLE "organisation_invitations" FROM accessloop_app;
    GRANT SELECT, INSERT ON TABLE "organisation_invitations" TO accessloop_app;
    GRANT UPDATE ("accepted_at", "revoked_at")
      ON TABLE "organisation_invitations" TO accessloop_app;
  END IF;
END
$$;

-- Tighten only the cross-tenant discovery arm. Members of their own org and
-- verified platform admins retain the full in-tenant visibility policy.
DROP POLICY "devices_select" ON "assistive_devices";
CREATE POLICY "devices_select" ON "assistive_devices" FOR SELECT USING (
  "organisation_id" = app_org_id() OR app_is_admin()
  OR (
    "status" = 'AVAILABLE'
    AND "deleted_at" IS NULL
    AND app_user_id() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM "organisations" AS visible_org
      WHERE visible_org."id" = "assistive_devices"."organisation_id"
        AND visible_org."verification_status" = 'VERIFIED'
        AND visible_org."deleted_at" IS NULL
    )
  )
);

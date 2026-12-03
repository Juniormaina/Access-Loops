-- CreateEnum
CREATE TYPE "platform_role" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "org_role" AS ENUM ('ORG_ADMIN', 'ORG_STAFF');

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "organisation_type" AS ENUM ('HOSPITAL', 'REHAB_CENTRE', 'NGO', 'SUPPLIER', 'OTHER');

-- CreateEnum
CREATE TYPE "organisation_verification_status" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "device_status" AS ENUM ('AVAILABLE', 'RESERVED', 'ON_LOAN', 'PENDING_INSPECTION', 'IN_REPAIR', 'RETIRED');

-- CreateEnum
CREATE TYPE "condition_grade" AS ENUM ('EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'UNSAFE');

-- CreateEnum
CREATE TYPE "request_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "loan_status" AS ENUM ('SCHEDULED', 'ACTIVE', 'RETURNED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "consent_purpose" AS ENUM ('TERMS_OF_SERVICE', 'PRIVACY_NOTICE', 'HEALTH_DATA_PROCESSING');

-- CreateEnum
CREATE TYPE "idempotency_state" AS ENUM ('IN_PROGRESS', 'COMPLETED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "platform_role" "platform_role" NOT NULL DEFAULT 'USER',
    "status" "user_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_credentials" (
    "user_id" UUID NOT NULL,
    "password_hash" TEXT NOT NULL,
    "password_changed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "failed_login_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "mfa_secret_enc" TEXT,
    "mfa_enabled_at" TIMESTAMPTZ(3),

    CONSTRAINT "user_credentials_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "replaced_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_records" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "purpose" "consent_purpose" NOT NULL,
    "policy_version" TEXT NOT NULL,
    "granted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawn_at" TIMESTAMPTZ(3),

    CONSTRAINT "consent_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organisations" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" "organisation_type" NOT NULL,
    "country_code" CHAR(2) NOT NULL,
    "registration_number" TEXT,
    "verification_status" "organisation_verification_status" NOT NULL DEFAULT 'PENDING',
    "verified_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "organisations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organisation_members" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "role" "org_role" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organisation_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_categories" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assistive_devices" (
    "id" UUID NOT NULL,
    "asset_tag" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "device_status" NOT NULL DEFAULT 'AVAILABLE',
    "condition_grade" "condition_grade" NOT NULL DEFAULT 'GOOD',
    "category_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "assistive_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "status" "request_status" NOT NULL DEFAULT 'PENDING',
    "requested_starts_at" TIMESTAMPTZ(3) NOT NULL,
    "requested_due_at" TIMESTAMPTZ(3) NOT NULL,
    "justification_ciphertext" TEXT,
    "encryption_key_id" TEXT,
    "decided_by_id" UUID,
    "decided_at" TIMESTAMPTZ(3),
    "decision_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loans" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "borrower_id" UUID NOT NULL,
    "status" "loan_status" NOT NULL DEFAULT 'SCHEDULED',
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "handed_over_at" TIMESTAMPTZ(3),
    "returned_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_inspections" (
    "id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "loan_id" UUID,
    "inspector_id" UUID NOT NULL,
    "condition_grade" "condition_grade" NOT NULL,
    "sanitised" BOOLEAN NOT NULL,
    "checklist" JSONB NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_inspections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "chain_key" TEXT NOT NULL,
    "chain_seq" BIGINT NOT NULL DEFAULT 0,
    "organisation_id" UUID,
    "actor_user_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "request_id" TEXT,
    "metadata" JSONB,
    "prev_hash" TEXT,
    "row_hash" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "key" VARCHAR(255) NOT NULL,
    "method" VARCHAR(10) NOT NULL,
    "path" VARCHAR(255) NOT NULL,
    "request_hash" TEXT NOT NULL,
    "state" "idempotency_state" NOT NULL DEFAULT 'IN_PROGRESS',
    "response_status" INTEGER,
    "response_body" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_records" (
    "id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "organisation_id" UUID NOT NULL,
    "performed_by_id" UUID,
    "description" TEXT NOT NULL,
    "cost" DECIMAL(12,2),
    "currency" CHAR(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "maintenance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_providers" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT,
    "user_id" UUID,
    "organisation_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "service_providers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_deleted_at_idx" ON "users"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_expires_at_idx" ON "refresh_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "consent_records_user_id_purpose_idx" ON "consent_records"("user_id", "purpose");

-- CreateIndex
CREATE INDEX "organisations_verification_status_idx" ON "organisations"("verification_status");

-- CreateIndex
CREATE INDEX "organisation_members_organisation_id_idx" ON "organisation_members"("organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "organisation_members_user_id_organisation_id_key" ON "organisation_members"("user_id", "organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "device_categories_name_key" ON "device_categories"("name");

-- CreateIndex
CREATE INDEX "assistive_devices_organisation_id_status_idx" ON "assistive_devices"("organisation_id", "status");

-- CreateIndex
CREATE INDEX "assistive_devices_category_id_status_idx" ON "assistive_devices"("category_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "assistive_devices_id_organisation_id_key" ON "assistive_devices"("id", "organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "assistive_devices_organisation_id_asset_tag_key" ON "assistive_devices"("organisation_id", "asset_tag");

-- CreateIndex
CREATE INDEX "device_requests_user_id_status_idx" ON "device_requests"("user_id", "status");

-- CreateIndex
CREATE INDEX "device_requests_organisation_id_status_idx" ON "device_requests"("organisation_id", "status");

-- CreateIndex
CREATE INDEX "device_requests_device_id_idx" ON "device_requests"("device_id");

-- CreateIndex
CREATE UNIQUE INDEX "loans_request_id_key" ON "loans"("request_id");

-- CreateIndex
CREATE INDEX "loans_organisation_id_status_idx" ON "loans"("organisation_id", "status");

-- CreateIndex
CREATE INDEX "loans_borrower_id_status_idx" ON "loans"("borrower_id", "status");

-- CreateIndex
CREATE INDEX "loans_device_id_idx" ON "loans"("device_id");

-- CreateIndex
CREATE INDEX "loans_due_at_idx" ON "loans"("due_at");

-- CreateIndex
CREATE INDEX "device_inspections_device_id_created_at_idx" ON "device_inspections"("device_id", "created_at");

-- CreateIndex
CREATE INDEX "device_inspections_organisation_id_idx" ON "device_inspections"("organisation_id");

-- CreateIndex
CREATE INDEX "device_inspections_loan_id_idx" ON "device_inspections"("loan_id");

-- CreateIndex
CREATE INDEX "audit_logs_organisation_id_created_at_idx" ON "audit_logs"("organisation_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_id_created_at_idx" ON "audit_logs"("actor_user_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "audit_logs_chain_key_chain_seq_key" ON "audit_logs"("chain_key", "chain_seq");

-- CreateIndex
CREATE INDEX "idempotency_keys_expires_at_idx" ON "idempotency_keys"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_user_id_key_key" ON "idempotency_keys"("user_id", "key");

-- CreateIndex
CREATE INDEX "maintenance_records_device_id_idx" ON "maintenance_records"("device_id");

-- CreateIndex
CREATE INDEX "maintenance_records_organisation_id_idx" ON "maintenance_records"("organisation_id");

-- CreateIndex
CREATE UNIQUE INDEX "service_providers_user_id_key" ON "service_providers"("user_id");

-- CreateIndex
CREATE INDEX "service_providers_organisation_id_idx" ON "service_providers"("organisation_id");

-- AddForeignKey
ALTER TABLE "user_credentials" ADD CONSTRAINT "user_credentials_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organisation_members" ADD CONSTRAINT "organisation_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organisation_members" ADD CONSTRAINT "organisation_members_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistive_devices" ADD CONSTRAINT "assistive_devices_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "device_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assistive_devices" ADD CONSTRAINT "assistive_devices_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_requests" ADD CONSTRAINT "device_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_requests" ADD CONSTRAINT "device_requests_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_requests" ADD CONSTRAINT "device_requests_device_id_organisation_id_fkey" FOREIGN KEY ("device_id", "organisation_id") REFERENCES "assistive_devices"("id", "organisation_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "device_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_borrower_id_fkey" FOREIGN KEY ("borrower_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_device_id_organisation_id_fkey" FOREIGN KEY ("device_id", "organisation_id") REFERENCES "assistive_devices"("id", "organisation_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_inspections" ADD CONSTRAINT "device_inspections_device_id_organisation_id_fkey" FOREIGN KEY ("device_id", "organisation_id") REFERENCES "assistive_devices"("id", "organisation_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_inspections" ADD CONSTRAINT "device_inspections_loan_id_fkey" FOREIGN KEY ("loan_id") REFERENCES "loans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_inspections" ADD CONSTRAINT "device_inspections_inspector_id_fkey" FOREIGN KEY ("inspector_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_device_id_organisation_id_fkey" FOREIGN KEY ("device_id", "organisation_id") REFERENCES "assistive_devices"("id", "organisation_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_performed_by_id_fkey" FOREIGN KEY ("performed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_providers" ADD CONSTRAINT "service_providers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_providers" ADD CONSTRAINT "service_providers_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisations"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Required for the exclusion constraint on (uuid =, range &&).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Data-integrity CHECKs.
ALTER TABLE users
  ADD CONSTRAINT users_email_normalised_chk
  CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 3 AND 254);

ALTER TABLE organisations
  ADD CONSTRAINT organisations_country_code_chk CHECK (country_code ~ '^[A-Z]{2}$');

ALTER TABLE device_requests
  ADD CONSTRAINT device_requests_period_chk CHECK (requested_due_at > requested_starts_at);

ALTER TABLE loans
  ADD CONSTRAINT loans_period_chk   CHECK (due_at > starts_at),
  ADD CONSTRAINT loans_returned_chk CHECK ((status = 'RETURNED') = (returned_at IS NOT NULL));

ALTER TABLE maintenance_records
  ADD CONSTRAINT maintenance_cost_chk
  CHECK (cost IS NULL OR (cost >= 0 AND currency ~ '^[A-Z]{3}$'));

-- Database-level double-booking guard (app checks are not enough under races).
ALTER TABLE loans
  ADD CONSTRAINT loans_no_overlap_excl
  EXCLUDE USING gist (
    device_id WITH =,
    tstzrange(starts_at, due_at, '[)') WITH &&
  ) WHERE (status IN ('SCHEDULED', 'ACTIVE'));

-- One pending request per user per device.
CREATE UNIQUE INDEX device_requests_one_pending_uq
  ON device_requests (user_id, device_id) WHERE status = 'PENDING';

-- One active consent per user, purpose and policy version.
CREATE UNIQUE INDEX consent_records_one_active_uq
  ON consent_records (user_id, purpose, policy_version) WHERE withdrawn_at IS NULL;

  -- ── Context helpers: read transaction-local settings (set_config(..., true)). ──
-- Fail closed: a missing setting yields NULL, which matches no row.
CREATE OR REPLACE FUNCTION app_user_id() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT NULLIF(current_setting('app.user_id', true), '')::uuid $$;

CREATE OR REPLACE FUNCTION app_org_id() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT NULLIF(current_setting('app.org_id', true), '')::uuid $$;

CREATE OR REPLACE FUNCTION app_is_admin() RETURNS boolean LANGUAGE sql STABLE AS
$$ SELECT COALESCE(current_setting('app.is_platform_admin', true), '') = 'true' $$;

-- ── Pre-auth lookup (the only way to find a user before context exists). ──
-- Returns just the id. Credentials are then read under RLS as that user.
CREATE OR REPLACE FUNCTION auth_lookup_user_id(p_email text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS
$$
  SELECT id FROM public.users
  WHERE email = lower(btrim(p_email)) AND deleted_at IS NULL AND status = 'ACTIVE'
  LIMIT 1
$$;
REVOKE ALL ON FUNCTION auth_lookup_user_id(text) FROM PUBLIC;

-- ── Enable RLS (no FORCE: the runtime role is not the owner; see §5). ──
ALTER TABLE users               ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_credentials    ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens      ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_records     ENABLE ROW LEVEL SECURITY;
ALTER TABLE organisations       ENABLE ROW LEVEL SECURITY;
ALTER TABLE organisation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistive_devices   ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_requests     ENABLE ROW LEVEL SECURITY;
ALTER TABLE loans               ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_inspections  ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys    ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_providers   ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_records ENABLE ROW LEVEL SECURITY;
-- device_categories is global reference data: no RLS (read-only for the app role).

-- ── users ──
CREATE POLICY users_select ON users FOR SELECT USING (
  id = app_user_id() OR app_is_admin()
  OR EXISTS (SELECT 1 FROM organisation_members m
             WHERE m.user_id = users.id AND m.organisation_id = app_org_id())
  OR EXISTS (SELECT 1 FROM device_requests r
             WHERE r.user_id = users.id AND r.organisation_id = app_org_id())
);
-- Self-registration only, and only as a plain USER.
CREATE POLICY users_insert ON users FOR INSERT
  WITH CHECK (id = app_user_id() AND platform_role = 'USER');
-- Blocks self-promotion to ADMIN.
CREATE POLICY users_update ON users FOR UPDATE
  USING (id = app_user_id() OR app_is_admin())
  WITH CHECK ((id = app_user_id() AND platform_role = 'USER') OR app_is_admin());

-- ── user-owned tables ──
CREATE POLICY user_credentials_own ON user_credentials FOR ALL
  USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
CREATE POLICY refresh_tokens_own ON refresh_tokens FOR ALL
  USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
CREATE POLICY idempotency_keys_own ON idempotency_keys FOR ALL
  USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
CREATE POLICY consent_records_select ON consent_records FOR SELECT
  USING (user_id = app_user_id() OR app_is_admin());
CREATE POLICY consent_records_write ON consent_records FOR INSERT
  WITH CHECK (user_id = app_user_id());
CREATE POLICY consent_records_update ON consent_records FOR UPDATE
  USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());

-- ── organisations / membership ──
CREATE POLICY organisations_select ON organisations FOR SELECT USING (
  app_is_admin() OR id = app_org_id()
  OR (verification_status = 'VERIFIED' AND deleted_at IS NULL)
);
-- Onboarding: the app sets app.org_id to the new org's id before INSERT.
CREATE POLICY organisations_insert ON organisations FOR INSERT
  WITH CHECK (app_user_id() IS NOT NULL AND verification_status = 'PENDING'
              AND id = app_org_id());
CREATE POLICY organisations_update ON organisations FOR UPDATE
  USING (id = app_org_id() OR app_is_admin())
  WITH CHECK (id = app_org_id() OR app_is_admin());

CREATE POLICY org_members_select ON organisation_members FOR SELECT USING (
  organisation_id = app_org_id() OR user_id = app_user_id() OR app_is_admin()
);
CREATE POLICY org_members_write ON organisation_members FOR ALL
  USING (organisation_id = app_org_id() OR app_is_admin())
  WITH CHECK (organisation_id = app_org_id() OR app_is_admin());

-- ── inventory ──
CREATE POLICY devices_select ON assistive_devices FOR SELECT USING (
  organisation_id = app_org_id() OR app_is_admin()
  OR (status = 'AVAILABLE' AND deleted_at IS NULL AND app_user_id() IS NOT NULL)
);
CREATE POLICY devices_write ON assistive_devices FOR ALL
  USING (organisation_id = app_org_id() OR app_is_admin())
  WITH CHECK (organisation_id = app_org_id() OR app_is_admin());

-- ── workflow ──
CREATE POLICY requests_select ON device_requests FOR SELECT USING (
  user_id = app_user_id() OR organisation_id = app_org_id() OR app_is_admin()
);
CREATE POLICY requests_insert ON device_requests FOR INSERT
  WITH CHECK (user_id = app_user_id());
CREATE POLICY requests_update ON device_requests FOR UPDATE
  USING (user_id = app_user_id() OR organisation_id = app_org_id() OR app_is_admin())
  WITH CHECK (user_id = app_user_id() OR organisation_id = app_org_id() OR app_is_admin());

CREATE POLICY loans_select ON loans FOR SELECT USING (
  borrower_id = app_user_id() OR organisation_id = app_org_id() OR app_is_admin()
);
CREATE POLICY loans_write ON loans FOR ALL
  USING (organisation_id = app_org_id() OR app_is_admin())
  WITH CHECK (organisation_id = app_org_id() OR app_is_admin());

CREATE POLICY inspections_select ON device_inspections FOR SELECT
  USING (organisation_id = app_org_id() OR app_is_admin());
CREATE POLICY inspections_insert ON device_inspections FOR INSERT
  WITH CHECK (organisation_id = app_org_id() OR app_is_admin());

-- ── audit ──
CREATE POLICY audit_select ON audit_logs FOR SELECT
  USING (organisation_id = app_org_id() OR app_is_admin());
CREATE POLICY audit_insert ON audit_logs FOR INSERT
  WITH CHECK (organisation_id IS NULL OR organisation_id = app_org_id() OR app_is_admin());

-- ── Phase 2 placeholders ──
CREATE POLICY service_providers_all ON service_providers FOR ALL
  USING (organisation_id = app_org_id() OR user_id = app_user_id() OR app_is_admin())
  WITH CHECK (organisation_id = app_org_id() OR user_id = app_user_id() OR app_is_admin());
CREATE POLICY maintenance_all ON maintenance_records FOR ALL
  USING (organisation_id = app_org_id() OR app_is_admin())
  WITH CHECK (organisation_id = app_org_id() OR app_is_admin());

  -- Per-chain hash chain computed inside the database, so application bugs
-- cannot skip or reorder links. The advisory lock serialises writers per chain.
CREATE OR REPLACE FUNCTION audit_logs_chain() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS
$$
DECLARE
  v_prev_hash text;
  v_prev_seq  bigint;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.chain_key, 0));

  SELECT row_hash, chain_seq INTO v_prev_hash, v_prev_seq
  FROM public.audit_logs
  WHERE chain_key = NEW.chain_key
  ORDER BY chain_seq DESC LIMIT 1;

  NEW.chain_seq  := COALESCE(v_prev_seq, 0) + 1;
  NEW.prev_hash  := v_prev_hash;
  -- Truncate to ms so the hashed value equals the stored timestamptz(3).
  NEW.created_at := date_trunc('milliseconds', clock_timestamp());

  NEW.row_hash := encode(sha256(convert_to(concat_ws('|',
      COALESCE(v_prev_hash, ''),
      NEW.chain_key,
      NEW.chain_seq::text,
      COALESCE(NEW.organisation_id::text, ''),
      COALESCE(NEW.actor_user_id::text, ''),
      NEW.action,
      NEW.entity_type,
      COALESCE(NEW.entity_id, ''),
      COALESCE(NEW.request_id, ''),
      COALESCE(NEW.metadata::text, ''),
      to_char(NEW.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS')
  ), 'UTF8')), 'hex');

  RETURN NEW;
END
$$;

CREATE TRIGGER audit_logs_chain_trg
  BEFORE INSERT ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_chain();

-- Append-only enforcement (defence in depth on top of REVOKE).
CREATE OR REPLACE FUNCTION forbid_mutation() RETURNS trigger
LANGUAGE plpgsql AS
$$ BEGIN RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = '42501'; END $$;

CREATE TRIGGER audit_logs_immutable_trg
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER audit_logs_no_truncate_trg
  BEFORE TRUNCATE ON audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER device_inspections_immutable_trg
  BEFORE UPDATE OR DELETE ON device_inspections
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();



DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accessloop_app') THEN
    GRANT USAGE ON SCHEMA public TO accessloop_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO accessloop_app;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO accessloop_app;

    -- Prisma's bookkeeping table is not the app's business.
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (id text PRIMARY KEY);
    REVOKE ALL ON "_prisma_migrations" FROM accessloop_app;

    -- Immutable evidence.
    REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs, device_inspections FROM accessloop_app;

    -- Soft-delete only. Hard erasure runs through a separate, controlled role/job.
    REVOKE DELETE ON users, user_credentials, organisations, device_categories,
                     assistive_devices, device_requests, loans, consent_records,
                     service_providers, maintenance_records FROM accessloop_app;
    REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM accessloop_app;

    -- Reference data is managed by seeds/migrations only.
    REVOKE INSERT, UPDATE ON device_categories FROM accessloop_app;

    GRANT EXECUTE ON FUNCTION auth_lookup_user_id(text) TO accessloop_app;
  END IF;
END
$$;
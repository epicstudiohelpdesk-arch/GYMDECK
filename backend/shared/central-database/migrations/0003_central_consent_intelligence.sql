-- ============================================================================
-- GymDeck Central — Phase D4.2 Consent & Privacy Intelligence
-- (0003_central_consent_intelligence.sql)
--
-- 1. Adds purpose-scoped `central_consent_records` (4 independent purposes,
--    4 explicit statuses including UNKNOWN and WITHDRAWN).
-- 2. Adds append-only `central_consent_events` with immutability triggers so
--    historical consent transitions are never overwritten.
-- 3. Applies least-privilege runtime grants for `central_app_rw`.
-- 4. Seeds `central.consents.summary.read`, `central.consents.read`, and
--    `central.consents.history.read` into `central_roles` idempotently.
--
-- Note: Does NOT backfill or invent historical consent records and does NOT
-- automatically mark existing users as opted in.
-- ============================================================================

CREATE TABLE IF NOT EXISTS central_consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_account_id UUID REFERENCES central_owner_accounts(id) ON DELETE SET NULL,
  gym_registry_id UUID REFERENCES central_gym_registry(id) ON DELETE SET NULL,
  member_directory_id UUID REFERENCES central_member_directory(id) ON DELETE CASCADE,
  subject_type VARCHAR(30) NOT NULL DEFAULT 'MEMBER'
    CHECK (subject_type IN ('MEMBER', 'OWNER', 'GYM')),
  purpose VARCHAR(48) NOT NULL
    CHECK (purpose IN ('GYM_OPERATIONAL', 'GYM_PROMOTIONAL', 'GYMDECK_PROMOTIONAL', 'MEMBER_APP_NOTIFICATIONS')),
  status VARCHAR(24) NOT NULL DEFAULT 'UNKNOWN'
    CHECK (status IN ('GRANTED', 'DENIED', 'WITHDRAWN', 'UNKNOWN')),
  collection_source VARCHAR(64) NOT NULL,
  policy_version VARCHAR(64),
  recording_actor VARCHAR(120) NOT NULL,
  evidence_ref VARCHAR(255),
  legal_basis_note VARCHAR(255),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  withdrawn_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS central_consent_records_purpose_status_idx
  ON central_consent_records (purpose, status);

CREATE INDEX IF NOT EXISTS central_consent_records_gym_idx
  ON central_consent_records (gym_registry_id);

CREATE INDEX IF NOT EXISTS central_consent_records_recorded_idx
  ON central_consent_records (recorded_at);

CREATE UNIQUE INDEX IF NOT EXISTS central_consent_records_member_purpose_uidx
  ON central_consent_records (member_directory_id, purpose)
  WHERE member_directory_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS central_consent_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  consent_record_id UUID NOT NULL REFERENCES central_consent_records(id) ON DELETE CASCADE,
  purpose VARCHAR(48) NOT NULL
    CHECK (purpose IN ('GYM_OPERATIONAL', 'GYM_PROMOTIONAL', 'GYMDECK_PROMOTIONAL', 'MEMBER_APP_NOTIFICATIONS')),
  previous_status VARCHAR(24)
    CHECK (previous_status IS NULL OR previous_status IN ('GRANTED', 'DENIED', 'WITHDRAWN', 'UNKNOWN')),
  new_status VARCHAR(24) NOT NULL
    CHECK (new_status IN ('GRANTED', 'DENIED', 'WITHDRAWN', 'UNKNOWN')),
  collection_source VARCHAR(64) NOT NULL,
  policy_version VARCHAR(64),
  recording_actor VARCHAR(120) NOT NULL,
  evidence_ref VARCHAR(255),
  change_reason VARCHAR(255),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS central_consent_events_record_occurred_idx
  ON central_consent_events (consent_record_id, occurred_at);

CREATE INDEX IF NOT EXISTS central_consent_events_purpose_occurred_idx
  ON central_consent_events (purpose, occurred_at);

-- Enforce append-only immutability on historical consent events
DROP TRIGGER IF EXISTS trg_prevent_central_consent_event_mutation ON central_consent_events;
CREATE TRIGGER trg_prevent_central_consent_event_mutation
  BEFORE UPDATE OR DELETE ON central_consent_events
  FOR EACH ROW
  EXECUTE FUNCTION prevent_central_audit_mutation();

DROP TRIGGER IF EXISTS trg_prevent_central_consent_event_truncate ON central_consent_events;
CREATE TRIGGER trg_prevent_central_consent_event_truncate
  BEFORE TRUNCATE ON central_consent_events
  FOR EACH STATEMENT
  EXECUTE FUNCTION prevent_central_audit_mutation();

-- Least-privilege runtime role grants
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'central_app_rw') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE central_consent_records TO central_app_rw;
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE central_consent_events FROM central_app_rw;
    GRANT SELECT, INSERT ON TABLE central_consent_events TO central_app_rw;
  END IF;
END
$$;

-- Seed Phase D4.2 RBAC permissions into central_roles
UPDATE central_roles
SET permissions = '["central.overview.read","central.installations.read","central.owners.read","central.owners.contact.read","central.gyms.read","central.members.read","central.consents.summary.read","central.consents.read","central.consents.history.read","central.ads.read","central.ads.manage","central.ads.publish","central.content.manage","central.releases.read","central.releases.manage","central.health.read","central.admin.users.read","central.admin.users.manage","central.audit.read","central.config.manage"]'::jsonb,
    updated_at = NOW()
WHERE role_key = 'SUPER_ADMIN';

UPDATE central_roles
SET permissions = '["central.overview.read","central.installations.read","central.owners.read","central.owners.contact.read","central.gyms.read","central.members.read","central.consents.summary.read","central.consents.read","central.consents.history.read","central.health.read"]'::jsonb,
    updated_at = NOW()
WHERE role_key = 'CUSTOMER_OPERATIONS';

UPDATE central_roles
SET permissions = '["central.overview.read","central.installations.read","central.owners.read","central.gyms.read","central.consents.summary.read","central.ads.read","central.releases.read","central.health.read"]'::jsonb,
    updated_at = NOW()
WHERE role_key = 'ANALYST';

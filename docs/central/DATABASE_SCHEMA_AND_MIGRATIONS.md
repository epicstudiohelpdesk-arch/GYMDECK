# GymDeck Central — Database Schema & Migration Plan

All tables live in the dedicated `gymdeck_central` PostgreSQL database, managed via Drizzle ORM (`backend/shared/central-database/schema/*.ts`) and SQL migrations (`backend/shared/central-database/migrations/`).

## 1. Entity Relationship Overview

```text
central_roles 1---* central_admin_users 1---* central_admin_sessions
                                         |---* central_admin_refresh_tokens
                                         |---* central_admin_mfa_recovery_codes
                                         +---* central_audit_logs (immutable trigger)

central_applications 1---* central_app_releases
                     1---* central_installations *---1 central_devices
                     1---* central_promotional_placements

central_owner_accounts *---* central_owner_gym_links *---* central_gym_registry
central_gym_registry 1---* central_member_directory 1---1 central_member_consents
central_installations 1---* central_telemetry_events

central_ad_templates 1---* central_ad_creatives 1---* central_ad_campaigns
central_ad_campaigns 1---* central_campaign_distributions
central_ad_campaigns 1---* central_campaign_delivery_events
```

## 2. Logical Domains & Tables (`0000_central_foundation.sql`)

| Domain | Tables | Key Invariants |
|---|---|---|
| **Internal Auth, MFA & RBAC** | `central_roles`, `central_admin_users`, `central_admin_sessions`, `central_admin_refresh_tokens`, `central_admin_mfa_recovery_codes` | Email normalized lowercase; scrypt password hashes; `AES-256-GCM` encrypted TOTP secrets; rotating refresh token family reuse detection; account lockout after consecutive failures. |
| **Immutable Audit & Config** | `central_audit_logs`, `central_platform_configs` | PostgreSQL `BEFORE UPDATE OR DELETE` trigger prevents tampering on `central_audit_logs`. |
| **Applications & Store Releases** | `central_applications`, `central_app_releases` | Tracks `DESKTOP` (`MICROSOFT_STORE`), `OWNER_MOBILE` (`GOOGLE_PLAY`), `MEMBER_MOBILE` (`GOOGLE_PLAY`), independent versions, release channels (`DEV`, `INTERNAL`, `CLOSED_TEST`, `PRODUCTION`), and 8 lifecycle stages. |
| **Owners & Multi-Gym Registry** | `central_owner_accounts`, `central_gym_registry`, `central_owner_gym_links` | Many-to-many link supports multi-gym ownership and multiple operators per gym without assuming `1 owner = 1 gym`. |
| **Privacy-First Member Directory** | `central_member_directory`, `central_member_consents` | 4-purpose consent flags (`gym_operational`, `gym_promotional`, `gymdeck_promotional`, `member_app_notifications`), deletion request & anonymization timestamps, zero sensitive ID/medical/financial columns. |
| **Devices & Telemetry** | `central_devices`, `central_installations`, `central_telemetry_events`, `central_system_health_snapshots`, `central_sync_monitor_events` | Separates physical device hash from installation UUID; distinguishes test installations (`is_test_installation`) from production; idempotent `event_id` uniqueness. |
| **Ads, Placements & Delivery** | `central_ad_templates`, `central_promotional_placements`, `central_ad_creatives`, `central_ad_campaigns`, `central_campaign_distributions`, `central_campaign_delivery_events` | Distinguishes `PUBLISHED`, `CONFIG_DELIVERED`, `AD_RENDERED`, `AD_VIEWED`, `AD_CLICKED`, `CTA_CONVERTED`, `DELIVERY_FAILED` with unique event deduplication. |

## 3. Migration Execution

```bash
cd backend
CENTRAL_DATABASE_URL="postgresql://gymdeck_central_user:<password>@localhost:5432/gymdeck_central" \
  npx tsx shared/central-database/migrate.ts --status

CENTRAL_DATABASE_URL="postgresql://gymdeck_central_user:<password>@localhost:5432/gymdeck_central" \
  npx tsx shared/central-database/migrate.ts
```

Additive seeds for the 5 internal RBAC roles (`SUPER_ADMIN`, `ENGINEERING_ADMIN`, `MARKETING_ADMIN`, `CUSTOMER_OPERATIONS`, `ANALYST`), the 3 applications (`DESKTOP`, `OWNER_MOBILE`, `MEMBER_MOBILE` in `IN_DEVELOPMENT`, `is_publicly_published = false`), and default promotional placements are applied idempotently via `ON CONFLICT DO NOTHING`.

## 4. Phase C.2 Security Hardening (`0001_central_security_hardening.sql`)

- **Audit Log Immutability**: Adds statement-level `BEFORE TRUNCATE` trigger (`trg_prevent_central_audit_truncate`) alongside the existing row-level `UPDATE`/`DELETE` trigger.
- **Role Separation**:
  - `central_migrator`: Owns Central schema objects and executes `central:db:migrate` (never used by the running API).
  - `central_app_rw`: Runtime API role with `SELECT, INSERT` only on `central_audit_logs` (no `UPDATE`, `DELETE`, `TRUNCATE`, or DDL privileges) and `SELECT`-only on `gymdeck_central_schema_migrations`.
- **Production TLS (`CENTRAL_DATABASE_SSL_MODE`)**:
  - Production requires `verify-full` (preferred, verifies CA chain + hostname) or `verify-ca` (verifies CA chain only; does **not** verify server hostname). Missing, `disable`, or `require` modes fail closed at startup.
- **Single-Use MFA Challenges**: `central_admin_mfa_challenges` tracks `jti`, `expires_at`, and `consumed_at` atomically.
- **Bootstrap Recovery**: If the initial `SUPER_ADMIN` becomes locked/inaccessible and no other `SUPER_ADMIN` exists, an authorized DBA must unlock/reset the account via an audited out-of-band maintenance procedure rather than re-running `centralBootstrapAdmin.ts`.

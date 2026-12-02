# GymDeck Central — Finalized Architecture & Isolation Strategy

## 1. Purpose & Platform Boundaries

**GymDeck Central** is the internal company control plane for GymDeck engineering, marketing, customer operations, and executive analytics personnel. It is strictly separated from:
- **GymDeck Desktop ERP** (`src-tauri/` + `frontend/`): Remains offline-first (`SQLCipher` + `Argon2id` + OS Keychain + autonomous `SyncWorker`) and continues full gym operations with zero internet dependency.
- **GymDeck Owner Mobile App** (`apps/owner-mobile/`) & **GymDeck Member Mobile App** (`apps/member-mobile/`): Remain tenant-scoped customer applications consuming `/v1/auth*`, `/v1/owner*`, `/v1/member*`, and `/v1/sync*`.

### Confirmed Application & Store Lifecycle Targets

| Application Key | Target Store Channel | Current Lifecycle Status |
|---|---|---|
| `DESKTOP` (GymDeck Desktop) | Microsoft Store (`MICROSOFT_STORE`) | `IN_DEVELOPMENT` (not publicly published) |
| `OWNER_MOBILE` (GymDeck Owner Mobile) | Google Play Store (`GOOGLE_PLAY`) | `IN_DEVELOPMENT` (not publicly published) |
| `MEMBER_MOBILE` (GymDeck Member Mobile) | Google Play Store (`GOOGLE_PLAY`) | `IN_DEVELOPMENT` (not publicly published) |

All release channels (`DEV`, `INTERNAL`, `CLOSED_TEST`, `PRODUCTION`) are explicitly tagged on installations and telemetry so pre-launch test devices are never confused with commercial store installations.

---

## 2. System Architecture Diagram

```text
+------------------------------------------------------------------------------+
|                   apps/central-web (Planned Frontend — Phase D)              |
|            React 19 + TypeScript + Vite + Tailwind (#F7F8FA Light UI)        |
+--------------------------------------+---------------------------------------+
                                       | HTTPS + Bearer JWT + X-CSRF-Token
                                       v
+------------------------------------------------------------------------------+
|              GymDeck Cloud Gateway (backend/gateway/src)                     |
|                                                                              |
|  Tenant APIs (Untouched)                GymDeck Central (/v1/central/*)      |
|  - /v1/auth, /v1/auth/owner             - /v1/central/auth/* (TOTP MFA)      |
|  - /v1/owner, /v1/member                - /v1/central/admin/* (RBAC/Audit)   |
|  - /v1/sync/* (Desktop SyncWorker)      - /v1/central/applications/*         |
|          |                              - /v1/central/telemetry/v1/*         |
|          |                              - /v1/central/promotions/v1/*        |
|          v                                      |                            |
|  [Tenant PostgreSQL Pool]                       v                            |
|   DATABASE_URL                          [Central PostgreSQL Pool]            |
|   JWT_SECRET                             CENTRAL_DATABASE_URL                |
|                                          CENTRAL_JWT_SECRET (aud-bound)      |
+-------------------------------------------------+----------------------------+
                                                  |
     +--------------------------------------------+--------------------------------------------+
     |                                            |                                            |
     v (Progressive Client Integration)           v                                            v
[Desktop App]                             [Owner Mobile]                               [Member Mobile]
POST /v1/central/telemetry/v1/events      POST /v1/central/telemetry/v1/events         POST /v1/central/telemetry/v1/events
GET  /v1/central/promotions/v1/manifest   GET  /v1/central/promotions/v1/manifest      GET  /v1/central/promotions/v1/manifest
```

---

## 3. Database & Credential Isolation Strategy

1. **Separate PostgreSQL Database & Pool (`backend/shared/central-database/`)**:
   - Connected exclusively via `CENTRAL_DATABASE_URL` (separate database `gymdeck_central` and dedicated PostgreSQL role `gymdeck_central_user`).
   - Managed by its own Drizzle configuration (`backend/central.drizzle.config.ts`) and migration runner (`backend/shared/central-database/migrate.ts`), recording versions in `gymdeck_central_schema_migrations`.
   - Separate TLS configuration (`CENTRAL_DATABASE_SSL_MODE`, `CENTRAL_DATABASE_SSL_CA`) failing closed in `production`.
   - Fail-closed startup guard (`backend/shared/central-config/`): `staging` and `production` environments explicitly reject configurations where `CENTRAL_DATABASE_URL === DATABASE_URL` or `CENTRAL_JWT_SECRET === JWT_SECRET`.

2. **Authentication & Key Isolation (`backend/shared/central-security/`)**:
   - Internal admin JWTs are signed exclusively with `CENTRAL_JWT_SECRET`, bound to `iss = 'gymdeck-central-auth'` and `aud = 'gymdeck-central'`.
   - Every protected request checks live session validity in `central_admin_sessions` (`revoked_at IS NULL`, `expires_at > NOW()`) and active admin status in `central_admin_users`.
   - Tenant `users` and `member_accounts` JWTs cannot authenticate against `/v1/central/auth/*` or `/v1/central/admin/*`.
   - TOTP MFA secrets (`RFC 6238`) are encrypted at rest with `AES-256-GCM` using `CENTRAL_MFA_ENCRYPTION_KEY`.
   - Remote promotional manifests are HMAC-SHA256 signed with `CENTRAL_PROMO_SIGNING_SECRET`.

3. **Backup & Retention Boundaries**:
   - `gymdeck_central` maintains an independent `pg_dump` backup/restore stream and retention policy (`central_platform_configs`) decoupled from gym-tenant vaults (`DATABASE_URL`).
   - Direct browser-to-database access is forbidden; only `/v1/central/*` APIs access `gymdeck_central`.

---

## 4. Telemetry & Sync Isolation

- Existing Desktop (`src-tauri/src/sync/worker.rs`) and Cloud Sync (`backend/services/sync/syncService.ts` pushing to `sync_change_log` and `sync_device_cursors`) are untouched.
- Central installation and heartbeat telemetry use an independent, versioned protocol: `POST /v1/central/telemetry/v1/events`.
- Downloads, registered installations, unique device fingerprints, active devices, and accounts remain strictly separated in `central_devices`, `central_installations`, and `central_telemetry_events`.

---

## 5. DPDP Act 2023 Privacy Safeguards

- `central_member_directory` never ingests Aadhaar numbers, identity document payloads, medical records, passwords, or payment/bank credentials.
- `central_member_consents` separates consent into four independent flags:
  1. `gym_operational`
  2. `gym_promotional`
  3. `gymdeck_promotional`
  4. `member_app_notifications`
- Marketing Admin permissions cannot read contact PII; Customer Operations permissions separate masked overview (`central.contacts.read_masked`) from explicit audited PII reveal (`central.contacts.reveal_pii`).

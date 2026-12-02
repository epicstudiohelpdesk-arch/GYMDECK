# GymDeck Central — API Specification (`/v1/central/*`)

All internal administration endpoints enforce:
1. `requireCentralAuth` (verifies `CENTRAL_JWT_SECRET`, `aud=gymdeck-central`, live `central_admin_sessions` row, `ACTIVE` user).
2. `requireCentralPermission(...)` (backend RBAC check against canonical role permissions + overrides).
3. `requireCentralCsrf` (on mutating authenticated routes when session cookie or CSRF token is active).
4. Immutable write to `central_audit_logs`.

---

## 1. Internal Authentication & MFA (`/v1/central/auth`)

| Method & Path | Rate Limit | Auth / CSRF | Description |
|---|---|---|---|
| `POST /v1/central/auth/login` | `centralAuth.login` | Public | Verifies email + scrypt password + lockout. Returns `{ mfaRequired: true, mfaChallengeToken }` if TOTP MFA is enabled, or full session tokens + `csrfToken` if MFA is not yet enrolled. |
| `POST /v1/central/auth/mfa/verify` | `centralAuth.mfa` | Challenge Token | Verifies 6-digit TOTP or recovery code against `mfaChallengeToken` and issues rotating access/refresh tokens + session + `csrfToken`. |
| `POST /v1/central/auth/refresh` | `centralAuth.refresh` | Refresh Token | Rotates refresh token; detects reuse across token family and revokes family + session. |
| `POST /v1/central/auth/logout` | Standard | Central Auth + CSRF | Revokes current session and active refresh token family. |
| `GET /v1/central/auth/me` | Standard | Central Auth | Returns authenticated internal admin profile, role, effective permissions, MFA status, and session metadata. |
| `POST /v1/central/auth/mfa/setup` | Standard | Central Auth + CSRF | Generates encrypted pending TOTP secret + `otpauth://` URI + backup recovery codes (not active until `/mfa/enable`). |
| `POST /v1/central/auth/mfa/enable` | `centralAuth.mfa` | Central Auth + CSRF | Verifies initial TOTP code and activates MFA on account. |
| `POST /v1/central/auth/mfa/disable` | `centralAuth.mfa` | Central Auth + CSRF | Requires current password + valid TOTP/recovery code to disable MFA. |

---

## 2. Company Administration & RBAC (`/v1/central/admin`)

| Method & Path | Required Permission | Description |
|---|---|---|
| `GET /v1/central/admin/health` | `central.overview.read` | Reports Central service & dedicated `gymdeck_central` DB readiness (never touches tenant DB). |
| `GET /v1/central/admin/roles` | `central.admin.users.read` | Lists internal RBAC roles and canonical permission sets. |
| `GET /v1/central/admin/users` | `central.admin.users.read` | Lists internal admin personnel (secret hashes & MFA secrets stripped). |
| `POST /v1/central/admin/users` | `central.admin.users.manage` | Provisions an internal admin user (`SUPER_ADMIN` only). |
| `PATCH /v1/central/admin/users/:id` | `central.admin.users.manage` | Updates role, status (`ACTIVE`/`SUSPENDED`/`LOCKED`), or revokes sessions. |
| `GET /v1/central/admin/audit-logs` | `central.audit.read` | Paginated query of immutable internal admin audit events. |

---

## 3. Application & Store Release Registry (`/v1/central/applications`)

| Method & Path | Required Permission | Description |
|---|---|---|
| `GET /v1/central/applications` | `central.releases.read` | Lists `DESKTOP`, `OWNER_MOBILE`, `MEMBER_MOBILE` with store targets, publication status, and latest release per channel. |
| `GET /v1/central/applications/:appKey/releases` | `central.releases.read` | Lists releases filtered by channel (`DEV`, `INTERNAL`, `CLOSED_TEST`, `PRODUCTION`) and platform. |
| `POST /v1/central/applications/:appKey/releases` | `central.releases.manage` | Registers a new build/release record cleanly (`lifecycleStage` tracked explicitly; no auto-publish). |
| `PATCH /v1/central/applications/:appKey/releases/:releaseId` | `central.releases.manage` | Transitions release lifecycle stage (e.g. `INTERNAL_TESTING` -> `CLOSED_TEST` -> `READY_FOR_SUBMISSION` -> `PUBLISHED`). |

---

## 4. Isolated Versioned Client Telemetry (`/v1/central/telemetry/v1`)

| Method & Path | Auth | Description |
|---|---|---|
| `POST /v1/central/telemetry/v1/events` | Client telemetry payload + rate limit | Idempotent (`eventId`) installation registration & heartbeat ingestion (`INSTALL_REGISTER`, `HEARTBEAT`, `VERSION_UPDATE`, `SYNC_STATUS`). Automatically marks non-`PRODUCTION` channels with `isTestInstallation = true`. |

---

## 5. Remote Promotional Manifest & Delivery Events (`/v1/central/promotions/v1`)

| Method & Path | Auth / Behavior | Description |
|---|---|---|
| `GET /v1/central/promotions/v1/manifest` | Client query `(applicationKey, platform, appVersion, gymId?)` | Returns HMAC-SHA256 signed JSON manifest with `Cache-Control`, `manifestVersion`, `validUntil`, and `placements`. Only active, within-schedule campaigns appear; unassigned placements are omitted. |
| `POST /v1/central/promotions/v1/events` | Idempotent event batch | Records `CONFIG_DELIVERED`, `AD_RENDERED`, `AD_VIEWED`, `AD_CLICKED`, `CTA_CONVERTED`, `DELIVERY_FAILED` keyed by unique `eventId`. |

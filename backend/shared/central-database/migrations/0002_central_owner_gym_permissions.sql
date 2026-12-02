-- ============================================================================
-- GymDeck Central — Phase D4.1 Owner & Gym Registry RBAC Permissions
-- (0002_central_owner_gym_permissions.sql)
--
-- Updates seeded central_roles permissions idempotently without altering
-- existing registry tables or schema ownership.
-- ============================================================================

UPDATE central_roles
SET permissions = '["central.overview.read","central.installations.read","central.owners.read","central.owners.contact.read","central.gyms.read","central.members.read","central.ads.read","central.ads.manage","central.ads.publish","central.content.manage","central.releases.read","central.releases.manage","central.health.read","central.admin.users.read","central.admin.users.manage","central.audit.read","central.config.manage"]'::jsonb,
    updated_at = NOW()
WHERE role_key = 'SUPER_ADMIN';

UPDATE central_roles
SET permissions = '["central.overview.read","central.installations.read","central.owners.read","central.gyms.read","central.releases.read","central.releases.manage","central.health.read","central.audit.read"]'::jsonb,
    updated_at = NOW()
WHERE role_key = 'ENGINEERING_ADMIN';

UPDATE central_roles
SET permissions = '["central.overview.read","central.installations.read","central.owners.read","central.owners.contact.read","central.gyms.read","central.members.read","central.health.read"]'::jsonb,
    updated_at = NOW()
WHERE role_key = 'CUSTOMER_OPERATIONS';

UPDATE central_roles
SET permissions = '["central.overview.read","central.installations.read","central.owners.read","central.gyms.read","central.ads.read","central.releases.read","central.health.read"]'::jsonb,
    updated_at = NOW()
WHERE role_key = 'ANALYST';

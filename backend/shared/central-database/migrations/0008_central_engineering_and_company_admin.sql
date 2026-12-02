-- GymDeck Central — Phase D8: Engineering & System Health + Company Administration
-- Seeds narrowly scoped central.engineering.* and central.company.* RBAC permissions.

UPDATE central_roles
SET permissions = permissions || '["central.engineering.overview.read","central.engineering.health.read","central.engineering.events.read","central.engineering.releases.read","central.engineering.configuration.read","central.company.admins.read","central.company.admins.invite","central.company.admins.update","central.company.admins.suspend","central.company.sessions.read","central.company.sessions.revoke","central.company.roles.read","central.company.audit.read"]'::jsonb
WHERE role_key = 'SUPER_ADMIN';

UPDATE central_roles
SET permissions = permissions || '["central.engineering.overview.read","central.engineering.health.read","central.engineering.events.read","central.engineering.releases.read","central.engineering.configuration.read"]'::jsonb
WHERE role_key = 'ENGINEERING_ADMIN';

UPDATE central_roles
SET permissions = permissions || '["central.engineering.overview.read","central.company.admins.read"]'::jsonb
WHERE role_key = 'CUSTOMER_OPERATIONS';

UPDATE central_roles
SET permissions = permissions || '["central.engineering.overview.read"]'::jsonb
WHERE role_key IN ('MARKETING_ADMIN', 'ANALYST');

/**
 * GymDeck Central — Internal RBAC Permissions & Role Definitions
 *
 * Completely independent from gym-tenant roles (`OWNER`, `MANAGER`, `STAFF`, `MEMBER`).
 */

import { CentralRoleKey } from '../../shared/central-security';

export const CENTRAL_PERMISSIONS = [
  'central.overview.read',
  'central.installations.read',
  'central.owners.read',
  'central.owners.contact.read',
  'central.gyms.read',
  'central.members.read',
  'central.consents.summary.read',
  'central.consents.read',
  'central.consents.history.read',
  'central.ads.read',
  'central.ads.manage',
  'central.ads.publish',
  'central.campaigns.summary.read',
  'central.campaigns.read',
  'central.campaigns.create',
  'central.campaigns.update',
  'central.campaigns.submit',
  'central.campaigns.approve',
  'central.campaigns.publish',
  'central.campaigns.pause',
  'central.campaigns.archive',
  'central.distributions.summary.read',
  'central.distributions.read',
  'central.distributions.create',
  'central.distributions.schedule',
  'central.distributions.activate',
  'central.distributions.pause',
  'central.distributions.revoke',
  'central.distributions.keys.read',
  'central.content.summary.read',
  'central.content.read',
  'central.content.create',
  'central.content.update',
  'central.content.submit',
  'central.content.approve',
  'central.content.publish',
  'central.content.pause',
  'central.content.archive',
  'central.engineering.overview.read',
  'central.engineering.health.read',
  'central.engineering.events.read',
  'central.engineering.releases.read',
  'central.engineering.configuration.read',
  'central.company.admins.read',
  'central.company.admins.invite',
  'central.company.admins.update',
  'central.company.admins.suspend',
  'central.company.sessions.read',
  'central.company.sessions.revoke',
  'central.company.roles.read',
  'central.company.audit.read',
  'central.content.manage',
  'central.releases.read',
  'central.releases.manage',
  'central.health.read',
  'central.admin.users.read',
  'central.admin.users.manage',
  'central.audit.read',
  'central.config.manage',
  'central.marketplace.read',
  'central.marketplace.sellers.manage',
  'central.marketplace.products.moderate',
  'central.marketplace.payments.verify',
  'central.marketplace.payouts.settle',
  'central.marketplace.config.manage',
  'central.marketplace.disputes.manage',
  'central.marketplace.ads.manage',
] as const;

export type CentralPermission = (typeof CENTRAL_PERMISSIONS)[number];

export const CENTRAL_ROLE_DEFAULTS: Record<CentralRoleKey, readonly CentralPermission[]> = {
  SUPER_ADMIN: CENTRAL_PERMISSIONS,
  ENGINEERING_ADMIN: [
    'central.overview.read',
    'central.installations.read',
    'central.owners.read',
    'central.gyms.read',
    'central.releases.read',
    'central.releases.manage',
    'central.health.read',
    'central.audit.read',
    'central.campaigns.summary.read',
    'central.campaigns.read',
    'central.distributions.summary.read',
    'central.distributions.read',
    'central.distributions.keys.read',
    'central.content.summary.read',
    'central.content.read',
    'central.content.create',
    'central.content.update',
    'central.content.submit',
    'central.engineering.overview.read',
    'central.engineering.health.read',
    'central.engineering.events.read',
    'central.engineering.releases.read',
    'central.engineering.configuration.read',
  ],
  MARKETING_ADMIN: [
    'central.overview.read',
    'central.ads.read',
    'central.ads.manage',
    'central.ads.publish',
    'central.campaigns.summary.read',
    'central.campaigns.read',
    'central.campaigns.create',
    'central.campaigns.update',
    'central.campaigns.submit',
    'central.campaigns.pause',
    'central.distributions.summary.read',
    'central.distributions.read',
    'central.distributions.create',
    'central.distributions.schedule',
    'central.distributions.activate',
    'central.distributions.pause',
    'central.content.summary.read',
    'central.content.read',
    'central.content.create',
    'central.content.update',
    'central.content.submit',
    'central.content.pause',
    'central.content.manage',
    'central.engineering.overview.read',
    'central.marketplace.read',
    'central.marketplace.ads.manage',
  ],
  CUSTOMER_OPERATIONS: [
    'central.overview.read',
    'central.installations.read',
    'central.owners.read',
    'central.owners.contact.read',
    'central.gyms.read',
    'central.members.read',
    'central.consents.summary.read',
    'central.consents.read',
    'central.consents.history.read',
    'central.campaigns.summary.read',
    'central.campaigns.read',
    'central.distributions.summary.read',
    'central.distributions.read',
    'central.content.summary.read',
    'central.content.read',
    'central.content.create',
    'central.content.update',
    'central.content.submit',
    'central.engineering.overview.read',
    'central.company.admins.read',
    'central.health.read',
    'central.marketplace.read',
    'central.marketplace.sellers.manage',
    'central.marketplace.products.moderate',
    'central.marketplace.payments.verify',
    'central.marketplace.payouts.settle',
    'central.marketplace.disputes.manage',
  ],
  ANALYST: [
    'central.overview.read',
    'central.installations.read',
    'central.owners.read',
    'central.gyms.read',
    'central.consents.summary.read',
    'central.ads.read',
    'central.campaigns.summary.read',
    'central.distributions.summary.read',
    'central.content.summary.read',
    'central.engineering.overview.read',
    'central.releases.read',
    'central.health.read',
    'central.marketplace.read',
  ],
};

/**
 * Resolve effective permissions from DB role permissions + per-user overrides.
 */
export function resolveEffectiveCentralPermissions(
  roleKey: CentralRoleKey,
  rolePermissions?: string[] | null,
  permissionOverrides?: string[] | null
): CentralPermission[] {
  const base =
    rolePermissions && rolePermissions.length > 0
      ? rolePermissions
      : [...(CENTRAL_ROLE_DEFAULTS[roleKey] ?? [])];

  const validSet = new Set<string>(CENTRAL_PERMISSIONS);
  const merged = new Set<CentralPermission>();

  for (const perm of base) {
    if (validSet.has(perm)) {
      merged.add(perm as CentralPermission);
    }
  }
  for (const perm of permissionOverrides ?? []) {
    if (validSet.has(perm)) {
      merged.add(perm as CentralPermission);
    }
  }

  return Array.from(merged);
}

export function hasCentralPermission(
  effectivePermissions: readonly string[],
  required: CentralPermission | CentralPermission[]
): boolean {
  const requiredList = Array.isArray(required) ? required : [required];
  const granted = new Set(effectivePermissions);
  return requiredList.every((perm) => granted.has(perm));
}

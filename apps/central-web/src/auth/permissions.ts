import { CentralPermission } from '../types/central';

export type CentralModuleId =
  | 'overview'
  | 'installations'
  | 'owners'
  | 'gyms'
  | 'consents'
  | 'ad-studio'
  | 'shop-studio'
  | 'logistics'
  | 'marketplace'
  | 'distribution'
  | 'content'
  | 'engineering'
  | 'administration';

export interface CentralNavItem {
  id: CentralModuleId;
  path: string;
  label: string;
  group: 'ECOSYSTEM' | 'GROWTH' | 'OPERATIONS';
  requiredPermissions: CentralPermission[];
  implemented: boolean;
  plannedPhase: string;
  summary: string;
}

export const CENTRAL_NAV_ITEMS: CentralNavItem[] = [
  {
    id: 'overview',
    path: '/overview',
    label: 'Executive Overview',
    group: 'ECOSYSTEM',
    requiredPermissions: ['central.overview.read'],
    implemented: true,
    plannedPhase: 'Phase D2',
    summary: 'Real-time ecosystem metrics, store lifecycle status, and test/production separation.',
  },
  {
    id: 'installations',
    path: '/installations',
    label: 'Installation Intelligence',
    group: 'ECOSYSTEM',
    requiredPermissions: ['central.installations.read'],
    implemented: true,
    plannedPhase: 'Phase D3',
    summary: 'Central-recorded installations, device registry, and version/track analytics.',
  },
  {
    id: 'owners',
    path: '/owners',
    label: 'Owner Registry',
    group: 'ECOSYSTEM',
    requiredPermissions: ['central.owners.read'],
    implemented: true,
    plannedPhase: 'Phase D4.1',
    summary: 'Centrally registered owner accounts, gym associations, and enrollment status.',
  },
  {
    id: 'gyms',
    path: '/gyms',
    label: 'Gym Registry',
    group: 'ECOSYSTEM',
    requiredPermissions: ['central.gyms.read'],
    implemented: true,
    plannedPhase: 'Phase D4.1',
    summary: 'Centrally registered gyms, multi-owner links, and associated installations.',
  },
  {
    id: 'consents',
    path: '/consents',
    label: 'Consent & Privacy',
    group: 'OPERATIONS',
    requiredPermissions: ['central.consents.summary.read'],
    implemented: true,
    plannedPhase: 'Phase D4.2',
    summary: 'Purpose-scoped consent intelligence, withdrawal history, and privacy review flags.',
  },
  {
    id: 'ad-studio',
    path: '/ad-studio',
    label: 'Advertisement Studio',
    group: 'GROWTH',
    requiredPermissions: ['central.campaigns.summary.read'],
    implemented: true,
    plannedPhase: 'Phase D5',
    summary: 'Promotional templates, creative assets, and campaign scheduling.',
  },
  {
    id: 'shop-studio',
    path: '/shop-studio',
    label: 'Shop & Products',
    group: 'GROWTH',
    requiredPermissions: ['central.marketplace.read'],
    implemented: true,
    plannedPhase: 'Shop Studio',
    summary:
      'Upload & maintain Member App Shop products, live inventory, top sellers & seller earnings.',
  },
  {
    id: 'logistics',
    path: '/logistics',
    label: 'Logistics & Couriers',
    group: 'OPERATIONS',
    requiredPermissions: ['central.marketplace.read'],
    implemented: true,
    plannedPhase: 'GLG Shiprocket',
    summary:
      'Shiprocket health, pickup locations, PIN serviceability, multi-vendor shipments, COD & NDR/RTO.',
  },
  {
    id: 'marketplace',
    path: '/marketplace',
    label: 'Shop & Marketplace',
    group: 'GROWTH',
    requiredPermissions: ['central.marketplace.read'],
    implemented: true,
    plannedPhase: 'Marketplace P1–P3',
    summary: 'Seller KYC review, catalog moderation, Company UPI verification, 10% payouts & feature flags.',
  },
  {
    id: 'distribution',
    path: '/distribution',
    label: 'Distribution Centre',
    group: 'GROWTH',
    requiredPermissions: ['central.ads.read'],
    implemented: false,
    plannedPhase: 'Phase D4',
    summary: 'Cross-app placement targeting and signed promotional delivery monitoring.',
  },
  {
    id: 'content',
    path: '/content',
    label: 'Content Management',
    group: 'GROWTH',
    requiredPermissions: ['central.content.summary.read'],
    implemented: true,
    plannedPhase: 'Phase D7',
    summary: 'Remote configuration, promotional banners, and announcement templates.',
  },
  {
    id: 'engineering',
    path: '/engineering',
    label: 'Engineering & System Health',
    group: 'OPERATIONS',
    requiredPermissions: ['central.engineering.overview.read'],
    implemented: true,
    plannedPhase: 'Phase D8',
    summary: 'API telemetry, synchronization health, error monitoring, and store releases.',
  },
  {
    id: 'administration',
    path: '/administration',
    label: 'Company Administration',
    group: 'OPERATIONS',
    requiredPermissions: ['central.company.admins.read'],
    implemented: true,
    plannedPhase: 'Phase D8',
    summary: 'Internal team members, RBAC role management, and immutable audit log viewer.',
  },
];

export function hasAnyCentralPermission(
  grantedPermissions: readonly CentralPermission[],
  required: readonly CentralPermission[]
): boolean {
  if (required.length === 0) return true;
  const granted = new Set(grantedPermissions);
  return required.every((perm) => granted.has(perm));
}

export function getVisibleNavItems(
  grantedPermissions: readonly CentralPermission[]
): CentralNavItem[] {
  return CENTRAL_NAV_ITEMS.filter((item) =>
    hasAnyCentralPermission(grantedPermissions, item.requiredPermissions)
  );
}

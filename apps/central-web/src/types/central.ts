export type CentralRoleKey =
  | 'SUPER_ADMIN'
  | 'ENGINEERING_ADMIN'
  | 'MARKETING_ADMIN'
  | 'CUSTOMER_OPERATIONS'
  | 'ANALYST';

export type CentralPermission =
  | 'central.overview.read'
  | 'central.installations.read'
  | 'central.owners.read'
  | 'central.owners.contact.read'
  | 'central.gyms.read'
  | 'central.members.read'
  | 'central.consents.summary.read'
  | 'central.consents.read'
  | 'central.consents.history.read'
  | 'central.ads.read'
  | 'central.ads.manage'
  | 'central.ads.publish'
  | 'central.content.manage'
  | 'central.releases.read'
  | 'central.releases.manage'
  | 'central.health.read'
  | 'central.admin.users.read'
  | 'central.admin.users.manage'
  | 'central.audit.read'
  | 'central.config.manage'
  | 'central.marketplace.read'
  | 'central.marketplace.sellers.manage'
  | 'central.marketplace.products.moderate'
  | 'central.marketplace.payments.verify'
  | 'central.marketplace.payouts.settle'
  | 'central.marketplace.config.manage'
  | 'central.marketplace.disputes.manage'
  | 'central.marketplace.ads.manage';

export interface CentralAdminProfile {
  adminUserId: string;
  email: string;
  fullName: string;
  roleKey: CentralRoleKey;
  mfaEnabled: boolean;
  mfaVerified: boolean;
  sessionId: string;
  permissions: CentralPermission[];
}

export interface CentralSessionResponse {
  mfaRequired: false;
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  sessionId: string;
  expiresInSeconds: number;
  admin: {
    id: string;
    email: string;
    fullName: string;
    roleKey: CentralRoleKey;
    mfaEnabled: boolean;
    permissions: CentralPermission[];
  };
}

export interface CentralMfaChallengeResponse {
  mfaRequired: true;
  mfaChallengeToken: string;
  expiresInSeconds: number;
}

export type CentralLoginResponse = CentralSessionResponse | CentralMfaChallengeResponse;

export interface CentralMfaSetupResponse {
  otpAuthUri: string;
  manualEntrySecret: string;
  issuer: string;
}

export interface CentralMfaEnableResponse {
  mfaEnabled: true;
  recoveryCodes: string[];
}

export interface OverviewInstallationBreakdown {
  total: number;
  test: number;
  production: number;
}

export interface ExecutiveOverviewData {
  generatedAt: string;
  windowDays: number;
  summary: {
    registeredOwners: number;
    registeredGyms: number;
    installations: OverviewInstallationBreakdown & {
      latestActivityAt: string | null;
      byApplication: Record<'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE', OverviewInstallationBreakdown>;
    };
  };
  applications: Array<{
    applicationKey: string;
    displayName: string;
    primaryStore: string;
    supportedPlatforms: string[];
    lifecycleState: string;
    isPubliclyPublished: boolean;
    currentProductionVersion: string | null;
    installations: OverviewInstallationBreakdown;
  }>;
  versionDistribution: Array<{
    applicationKey: string;
    appVersion: string;
    isTestInstallation: boolean;
    count: number;
  }>;
  trends: {
    owners: Array<{ date: string; count: number }>;
    gyms: Array<{ date: string; count: number }>;
    installations: Array<{ date: string; testCount: number; productionCount: number }>;
  };
  recentActivity: {
    items: Array<{
      id: string;
      action: string;
      resourceType: string;
      resourceId: string | null;
      outcome: string;
      actorRoleKey: string | null;
      createdAt: string;
    }>;
    pagination: {
      limit: number;
      offset: number;
      total: number;
    };
  };
}

export interface InstallationAnalyticsData {
  generatedAt: string;
  windowDays: number;
  dataScopeNote: string;
  summary: {
    totalInstallations: number;
    productionInstallations: number;
    testInstallations: number;
    registeredDevices: number;
    applicationsRepresented: number;
  };
  byApplication: Array<{
    applicationKey: string;
    displayName: string;
    primaryStore: string;
    lifecycleState: string;
    isPubliclyPublished: boolean;
    installations: OverviewInstallationBreakdown;
  }>;
  byVersion: Array<{
    applicationKey: string;
    appVersion: string;
    releaseTrack: string;
    classification: 'PRODUCTION' | 'TEST';
    count: number;
  }>;
  byReleaseTrack: Array<{
    releaseTrack: string;
    total: number;
    test: number;
    production: number;
  }>;
  byPlatform: Array<{
    platform: string;
    total: number;
    test: number;
    production: number;
  }>;
  registrationsOverTime: Array<{
    date: string;
    testCount: number;
    productionCount: number;
  }>;
  recentActivity: Array<{
    id: string;
    installationId: string;
    applicationKey: string;
    platform: string;
    appVersion: string;
    releaseTrack: string;
    classification: 'PRODUCTION' | 'TEST';
    status: string;
    lastHeartbeatAt: string;
  }>;
}

export interface CentralInstallationItem {
  id: string;
  installationId: string;
  applicationKey: string;
  deviceId: string | null;
  externalGymId: string | null;
  distributionChannel: string;
  releaseTrack: string;
  platform: string;
  appVersion: string;
  buildNumber: number | null;
  status: string;
  classification: 'PRODUCTION' | 'TEST';
  installedAt: string;
  lastHeartbeatAt: string;
  lastSyncStatus: string | null;
  metadata: Record<string, unknown>;
}

export interface CentralInstallationListResponse {
  items: CentralInstallationItem[];
  pagination: { limit: number; offset: number; total: number };
}

export interface CentralInstallationDetailResponse {
  installation: CentralInstallationItem;
  device: {
    id: string;
    platform: string;
    osVersion: string | null;
    deviceModel: string | null;
    architecture: string | null;
    firstSeenAt: string;
    lastSeenAt: string;
  } | null;
  recentEvents: Array<{
    id: string;
    eventId: string;
    eventType: string;
    appVersion: string;
    releaseTrack: string;
    isTestEvent: boolean;
    occurredAt: string;
    receivedAt: string;
  }>;
}

export interface CentralDeviceItem {
  id: string;
  platform: string;
  osVersion: string | null;
  deviceModel: string | null;
  architecture: string | null;
  metadataComplete: boolean;
  derivedStatus: string;
  associatedApplications: string[];
  installationCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface CentralDeviceListResponse {
  items: CentralDeviceItem[];
  pagination: { limit: number; offset: number; total: number };
}

export interface CentralDeviceDetailResponse {
  device: CentralDeviceItem;
  installations: Array<{
    id: string;
    installationId: string;
    applicationKey: string;
    platform: string;
    appVersion: string;
    releaseTrack: string;
    classification: 'PRODUCTION' | 'TEST';
    status: string;
    installedAt: string;
    lastHeartbeatAt: string;
  }>;
}

export interface CentralOwnerItem {
  id: string;
  externalOwnerId: string | null;
  fullName: string;
  email: string;
  emailMasked: boolean;
  accountStatus: string;
  ownerAppEnrolled: boolean;
  registeredAt: string;
  lastSeenAt: string | null;
  gymCount: number;
  installationCount: number;
  associatedApplications: string[];
}

export interface CentralOwnerListResponse {
  items: CentralOwnerItem[];
  pagination: { limit: number; offset: number; total: number };
}

export interface CentralOwnerDetailResponse {
  owner: {
    id: string;
    externalOwnerId: string | null;
    fullName: string;
    email: string;
    emailMasked: boolean;
    accountStatus: string;
    ownerAppEnrolled: boolean;
    registeredAt: string;
    lastSeenAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  gyms: Array<{
    linkId: string;
    relationshipRole: string;
    isPrimary: boolean;
    linkedAt: string;
    gymId: string;
    externalGymId: string;
    gymName: string;
    city: string | null;
    state: string | null;
    country: string | null;
    status: string;
    planTier: string | null;
    lastSyncedAt: string | null;
  }>;
  installations: Array<{
    id: string;
    installationId: string;
    gymRegistryId: string | null;
    applicationKey: string;
    platform: string;
    appVersion: string;
    releaseTrack: string;
    classification: 'PRODUCTION' | 'TEST';
    status: string;
    lastHeartbeatAt: string;
  }>;
}

export interface CentralGymItem {
  id: string;
  externalGymId: string;
  gymName: string;
  city: string | null;
  state: string | null;
  country: string | null;
  status: string;
  planTier: string | null;
  lastSyncedAt: string | null;
  createdAt: string;
  ownerCount: number;
  primaryOwnerName: string | null;
  primaryOwnerId: string | null;
  installationCount: number;
  associatedApplications: string[];
}

export interface CentralGymListResponse {
  items: CentralGymItem[];
  pagination: { limit: number; offset: number; total: number };
}

export interface CentralGymDetailResponse {
  gym: {
    id: string;
    externalGymId: string;
    gymName: string;
    city: string | null;
    state: string | null;
    country: string | null;
    status: string;
    planTier: string | null;
    lastSyncedAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  owners: Array<{
    ownerId: string;
    externalOwnerId: string | null;
    fullName: string;
    email: string;
    emailMasked: boolean;
    accountStatus: string;
    relationshipRole: string;
    isPrimary: boolean;
    linkedAt: string;
  }>;
  installations: Array<{
    id: string;
    installationId: string;
    applicationKey: string;
    platform: string;
    appVersion: string;
    releaseTrack: string;
    classification: 'PRODUCTION' | 'TEST';
    status: string;
    installedAt: string;
    lastHeartbeatAt: string;
  }>;
}

export type CentralConsentPurpose =
  | 'GYM_OPERATIONAL'
  | 'GYM_PROMOTIONAL'
  | 'GYMDECK_PROMOTIONAL'
  | 'MEMBER_APP_NOTIFICATIONS';

export type CentralConsentStatus = 'GRANTED' | 'DENIED' | 'WITHDRAWN' | 'UNKNOWN';

export interface CentralConsentSummaryResponse {
  readOnly: true;
  totals: {
    totalRecords: number;
    granted: number;
    denied: number;
    withdrawn: number;
    unknown: number;
  };
  byPurpose: Array<{
    purpose: CentralConsentPurpose;
    label: string;
    description: string;
    legalReviewNote: string;
    total: number;
    granted: number;
    denied: number;
    withdrawn: number;
    unknown: number;
  }>;
  bySource: Array<{
    collectionSource: string;
    count: number;
  }>;
  attentionCounts: {
    unknownCount: number;
    withdrawnCount: number;
    missingPolicyVersionCount: number;
    pendingDeletionCount: number;
  };
  recentChangesSummary: Array<{
    purpose: CentralConsentPurpose;
    newStatus: CentralConsentStatus;
    count: number;
  }>;
  legalReviewFlags: Array<{
    area: string;
    status: 'REQUIRES_LEGAL_REVIEW';
    detail: string;
  }>;
}

export interface CentralConsentRecordItem {
  id: string;
  subjectType: string;
  purpose: CentralConsentPurpose;
  status: CentralConsentStatus;
  collectionSource: string;
  policyVersion: string | null;
  recordingActor: string;
  evidenceRef: string | null;
  legalBasisNote: string | null;
  recordedAt: string;
  updatedAt: string;
  withdrawnAt: string | null;
  historyEventCount: number;
  memberRef: {
    id: string;
    externalMemberId: string;
    membershipStatus: string;
    memberAppEnrolled: boolean;
    deletionRequestedAt: string | null;
    anonymizedAt: string | null;
  } | null;
  gym: {
    id: string;
    gymName: string;
    externalGymId: string;
    city: string | null;
    country: string | null;
  } | null;
  owner: {
    id: string;
    fullName: string;
    accountStatus: string;
  } | null;
}

export interface CentralConsentEventItem {
  id: string;
  consentRecordId: string;
  purpose: CentralConsentPurpose;
  previousStatus: CentralConsentStatus | null;
  newStatus: CentralConsentStatus;
  collectionSource: string;
  policyVersion: string | null;
  recordingActor: string;
  evidenceRef: string | null;
  changeReason: string | null;
  occurredAt: string;
}

export interface CentralConsentListResponse {
  items: CentralConsentRecordItem[];
  total: number;
  limit: number;
  offset: number;
  recentEvents: Array<{
    id: string;
    consentRecordId: string;
    purpose: CentralConsentPurpose;
    previousStatus: CentralConsentStatus | null;
    newStatus: CentralConsentStatus;
    collectionSource: string;
    policyVersion: string | null;
    occurredAt: string;
    externalMemberId: string | null;
    gymName: string | null;
  }>;
}

export interface CentralConsentDetailResponse {
  record: CentralConsentRecordItem;
  events: CentralConsentEventItem[];
  historyIncluded: boolean;
  legalReviewFlags: Array<{
    area: string;
    status: 'REQUIRES_LEGAL_REVIEW';
    detail: string;
  }>;
}

export interface CentralApiErrorPayload {
  success: false;
  error: {
    domain: string;
    message: string;
    statusCode: number;
    details?: unknown;
    requestId?: string;
    timestamp: string;
  };
}

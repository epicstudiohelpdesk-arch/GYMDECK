/**
 * GymDeck Central — Isolated Versioned Client Telemetry Service (`/v1/central/telemetry/v1`)
 *
 * Completely independent from the tenant desktop synchronization worker (`services/sync/`).
 * Tracks installation identity, device fingerprint hash, application version, release track,
 * and heartbeat status while separating pre-release/test installations from production.
 */

import { eq } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { CentralDatabase, getCentralDatabase, centralSchema } from '../../shared/central-database';

export interface CentralTelemetryEventInput {
  eventId: string;
  installationId: string;
  applicationKey: 'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE';
  distributionChannel: 'MICROSOFT_STORE' | 'GOOGLE_PLAY' | 'DIRECT_MSI' | 'APK_SIDELOAD';
  releaseTrack: 'DEV' | 'INTERNAL' | 'CLOSED_TEST' | 'PRODUCTION';
  platform: 'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS';
  appVersion: string;
  buildNumber?: number;
  eventType: 'INSTALL_REGISTER' | 'HEARTBEAT' | 'VERSION_UPDATE' | 'SYNC_STATUS';
  deviceFingerprintHash?: string;
  osVersion?: string;
  deviceModel?: string;
  architecture?: string;
  externalGymId?: string;
  syncStatus?: string;
  occurredAt: string;
  payload?: Record<string, unknown>;
}

export async function ingestCentralTelemetryEvent(
  input: CentralTelemetryEventInput,
  db: CentralDatabase = getCentralDatabase()
): Promise<{
  accepted: true;
  deduplicated: boolean;
  isTestInstallation: boolean;
  installationId: string;
  eventId: string;
}> {
  const isTestEvent = input.releaseTrack !== 'PRODUCTION';

  const [existingEvent] = await db
    .select({ id: centralSchema.centralTelemetryEvents.id })
    .from(centralSchema.centralTelemetryEvents)
    .where(eq(centralSchema.centralTelemetryEvents.eventId, input.eventId))
    .limit(1);

  if (existingEvent) {
    return {
      accepted: true,
      deduplicated: true,
      isTestInstallation: isTestEvent,
      installationId: input.installationId,
      eventId: input.eventId,
    };
  }

  const [app] = await db
    .select()
    .from(centralSchema.centralApplications)
    .where(eq(centralSchema.centralApplications.applicationKey, input.applicationKey))
    .limit(1);

  if (!app) {
    throw AppError.validation(`Unknown applicationKey: ${input.applicationKey}`);
  }

  const occurredAt = new Date(input.occurredAt);
  const now = new Date();

  await db.transaction(async (tx) => {
    let deviceId: string | null = null;

    if (input.deviceFingerprintHash) {
      const [existingDevice] = await tx
        .select()
        .from(centralSchema.centralDevices)
        .where(eq(centralSchema.centralDevices.deviceFingerprintHash, input.deviceFingerprintHash))
        .limit(1);

      if (existingDevice) {
        deviceId = existingDevice.id;
        await tx
          .update(centralSchema.centralDevices)
          .set({
            osVersion: input.osVersion ?? existingDevice.osVersion,
            deviceModel: input.deviceModel ?? existingDevice.deviceModel,
            architecture: input.architecture ?? existingDevice.architecture,
            lastSeenAt: now,
          })
          .where(eq(centralSchema.centralDevices.id, existingDevice.id));
      } else {
        const [createdDevice] = await tx
          .insert(centralSchema.centralDevices)
          .values({
            deviceFingerprintHash: input.deviceFingerprintHash,
            platform: input.platform,
            osVersion: input.osVersion ?? null,
            deviceModel: input.deviceModel ?? null,
            architecture: input.architecture ?? null,
            firstSeenAt: now,
            lastSeenAt: now,
          })
          .returning({ id: centralSchema.centralDevices.id });
        deviceId = createdDevice?.id ?? null;
      }
    }

    let gymRegistryId: string | null = null;
    if (input.externalGymId) {
      const [gym] = await tx
        .select({ id: centralSchema.centralGymRegistry.id })
        .from(centralSchema.centralGymRegistry)
        .where(eq(centralSchema.centralGymRegistry.externalGymId, input.externalGymId))
        .limit(1);
      gymRegistryId = gym?.id ?? null;
    }

    const [existingInstall] = await tx
      .select()
      .from(centralSchema.centralInstallations)
      .where(eq(centralSchema.centralInstallations.installationId, input.installationId))
      .limit(1);

    if (existingInstall) {
      await tx
        .update(centralSchema.centralInstallations)
        .set({
          deviceId: deviceId ?? existingInstall.deviceId,
          gymRegistryId: gymRegistryId ?? existingInstall.gymRegistryId,
          externalGymId: input.externalGymId ?? existingInstall.externalGymId,
          distributionChannel: input.distributionChannel,
          releaseTrack: input.releaseTrack,
          appVersion: input.appVersion,
          buildNumber: input.buildNumber ?? existingInstall.buildNumber,
          isTestInstallation: isTestEvent,
          lastHeartbeatAt: now,
          lastSyncStatus: input.syncStatus ?? existingInstall.lastSyncStatus,
          status: 'ACTIVE',
          updatedAt: now,
        })
        .where(eq(centralSchema.centralInstallations.id, existingInstall.id));
    } else {
      await tx.insert(centralSchema.centralInstallations).values({
        installationId: input.installationId,
        applicationId: app.id,
        applicationKey: input.applicationKey,
        deviceId,
        gymRegistryId,
        externalGymId: input.externalGymId ?? null,
        distributionChannel: input.distributionChannel,
        releaseTrack: input.releaseTrack,
        platform: input.platform,
        appVersion: input.appVersion,
        buildNumber: input.buildNumber ?? null,
        status: 'ACTIVE',
        isTestInstallation: isTestEvent,
        installedAt: occurredAt,
        lastHeartbeatAt: now,
        lastSyncStatus: input.syncStatus ?? null,
        metadata: input.payload ?? {},
      });
    }

    await tx
      .insert(centralSchema.centralTelemetryEvents)
      .values({
        eventId: input.eventId,
        installationId: input.installationId,
        applicationKey: input.applicationKey,
        releaseTrack: input.releaseTrack,
        platform: input.platform,
        appVersion: input.appVersion,
        eventType: input.eventType,
        isTestEvent,
        payload: input.payload ?? {},
        occurredAt,
      })
      .onConflictDoNothing({ target: centralSchema.centralTelemetryEvents.eventId });
  });

  return {
    accepted: true,
    deduplicated: false,
    isTestInstallation: isTestEvent,
    installationId: input.installationId,
    eventId: input.eventId,
  };
}

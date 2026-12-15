/**
 * GymDeck Cloud — Gym Owner & Manager In-App Notification Dispatcher
 *
 * Ensures every incoming shop order, member payment submission, verified payment,
 * and counter/manual fee receipt is persisted for active gym Owners & Managers AND
 * broadcast immediately over the real-time WebSocket hub.
 */

import { and, eq, inArray } from 'drizzle-orm';
import { db } from '../../shared/database';
import { notifications, users } from '../../shared/database/schema';
import { marketplaceRealtimeHub } from '../marketplace/cacheAndEvents';

export interface GymOwnerAlertInput {
  gymId?: string | null;
  recipientUserIds?: Array<string | null | undefined>;
  type: string;
  category?: 'BILLING' | 'MEMBERSHIP' | 'ATTENDANCE' | 'TRAINING' | 'ANNOUNCEMENT' | 'SECURITY' | 'SYSTEM';
  title: string;
  body: string;
  payload?: Record<string, unknown>;
  priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
}

export async function emitGymOwnerNotifications(params: GymOwnerAlertInput): Promise<void> {
  if (!params.gymId) return;

  try {
    const ownerRows = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.gymId, params.gymId),
          eq(users.accountStatus, 'ACTIVE'),
          inArray(users.role, ['OWNER', 'MANAGER'])
        )
      );

    const targetIds = new Set<string>();
    for (const r of ownerRows) {
      targetIds.add(r.id);
    }
    for (const explicitId of params.recipientUserIds || []) {
      if (explicitId) targetIds.add(explicitId);
    }

    if (targetIds.size === 0) return;

    const category = params.category || 'BILLING';
    const payloadStr = JSON.stringify(params.payload || {});
    const priority = params.priority || 'HIGH';

    await db.insert(notifications).values(
      Array.from(targetIds).map((recipientId) => ({
        gymId: params.gymId!,
        recipientType: 'OWNER',
        recipientId,
        type: params.type,
        category,
        title: params.title.slice(0, 255),
        body: params.body,
        message: params.body,
        payload: payloadStr,
        priority,
      }))
    );

    marketplaceRealtimeHub.publish({
      type: 'notification.created',
      gymId: params.gymId,
      status: params.type,
      meta: {
        category,
        title: params.title,
        payload: params.payload || {},
      },
    });
  } catch (err) {
    console.warn('[OwnerAlertHelper] Failed to emit owner notification:', (err as Error).message);
  }
}

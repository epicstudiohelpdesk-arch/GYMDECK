/**
 * GymDeck Marketplace — Notification Helper
 *
 * Writes durable in-app notifications (`notifications` table) when tenant `gymId`
 * is available and emits structured audit trail entries.
 */

import { db } from '../../shared/database';
import { notifications } from '../../shared/database/schema';
import { marketplaceRealtimeHub } from './cacheAndEvents';
import { emitGymOwnerNotifications } from '../notifications/ownerAlertHelper';

export async function emitMarketplaceNotification(params: {
  gymId?: string | null;
  recipientType: 'MEMBER' | 'OWNER' | 'USER';
  recipientId?: string | null;
  type: string;
  title: string;
  body: string;
  payload?: Record<string, unknown>;
  priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
}): Promise<void> {
  if (!params.gymId) {
    return;
  }

  try {
    if (params.recipientType === 'OWNER' || params.recipientType === 'USER') {
      await emitGymOwnerNotifications({
        gymId: params.gymId,
        recipientUserIds: params.recipientId ? [params.recipientId] : [],
        type: params.type,
        category: 'BILLING',
        title: params.title,
        body: params.body,
        payload: params.payload,
        priority: params.priority,
      });
      return;
    }

    if (!params.recipientId) {
      return;
    }

    await db.insert(notifications).values({
      gymId: params.gymId,
      recipientType: params.recipientType,
      recipientId: params.recipientId,
      type: params.type,
      category: 'BILLING',
      title: params.title,
      body: params.body,
      message: params.body,
      payload: JSON.stringify(params.payload || {}),
      priority: params.priority || 'NORMAL',
    });

    marketplaceRealtimeHub.publish({
      type: 'notification.created',
      gymId: params.gymId,
      memberId: params.recipientId,
      status: params.type,
      meta: { category: 'BILLING', title: params.title, payload: params.payload || {} },
    });
  } catch (err) {
    console.warn('[MarketplaceNotification] Failed to insert notification:', (err as Error).message);
  }
}

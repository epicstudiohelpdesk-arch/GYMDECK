/**
 * GymDeck Member Mobile — Real-Time Storefront WebSocket Subscriber
 *
 * Receives instant live updates when Central approves new products, stock levels
 * change, feature flags update, or member orders/payments transition.
 */

import { Config } from '../../config';
import { SecureTokenStorage } from '../storage/SecureTokenStorage';

export interface MemberMarketplaceRealtimeEvent {
  type:
    | 'seller.applied'
    | 'seller.submitted'
    | 'seller.reviewed'
    | 'product.created'
    | 'product.submitted'
    | 'product.moderated'
    | 'product.stock_updated'
    | 'order.created'
    | 'order.updated'
    | 'payment.utr_submitted'
    | 'payment.verified'
    | 'flags.updated';
  timestamp: string;
  gymId?: string | null;
  productId?: string | null;
  orderId?: string | null;
  status?: string | null;
}

function buildMemberMarketplaceWsUrl(): string {
  const base = (Config.api.baseUrl || '').replace(/\/+$/, '');
  const wsBase = base.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
  return `${wsBase}/v1/marketplace/events`;
}

export function subscribeMemberMarketplaceEvents(
  onEvent: (event: MemberMarketplaceRealtimeEvent) => void
): () => void {
  let disposed = false;
  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let retryDelayMs = 1500;

  const clearTimers = () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
  };

  const connect = async () => {
    if (disposed) return;
    const token = await SecureTokenStorage.getAccessToken();
    if (!token || disposed) {
      reconnectTimer = setTimeout(() => {
        void connect();
      }, 4000);
      return;
    }

    try {
      const ws = new WebSocket(buildMemberMarketplaceWsUrl());
      socket = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        retryDelayMs = 1500;
        ws.send(JSON.stringify({ type: 'AUTH', token, clientType: 'MEMBER' }));
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'PING' }));
          }
        }, 25000);
      };

      ws.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(String(msg.data || ''));
          if (parsed?.type === 'MARKETPLACE_EVENT' && parsed?.event) {
            onEvent(parsed.event as MemberMarketplaceRealtimeEvent);
          }
        } catch {
          // Ignore malformed WS frame
        }
      };

      ws.onerror = () => {
        // Trigger reconnect cleanly in onclose
      };

      ws.onclose = () => {
        clearTimers();
        socket = null;
        if (!disposed) {
          reconnectTimer = setTimeout(() => {
            void connect();
          }, retryDelayMs);
          retryDelayMs = Math.min(12000, Math.round(retryDelayMs * 1.6));
        }
      };
    } catch {
      if (!disposed) {
        reconnectTimer = setTimeout(() => {
          void connect();
        }, retryDelayMs);
        retryDelayMs = Math.min(12000, Math.round(retryDelayMs * 1.6));
      }
    }
  };

  void connect();

  return () => {
    disposed = true;
    clearTimers();
    if (socket) {
      try {
        socket.close();
      } catch {
        // Ignore
      }
      socket = null;
    }
  };
}

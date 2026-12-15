/**
 * GymDeck Marketplace — High-Speed Caching & Real-Time Event Hub
 *
 * - Provides bounded TTL caches with deterministic event-driven invalidation
 *   for feature flags and member storefront catalog responses.
 * - Broadcasts authenticated real-time WebSocket notifications across
 *   Owner Mobile (Sellers), Central Web (Governance Desk), and Member Mobile (Shop).
 */

import type { IncomingMessage } from 'http';
import { eq } from 'drizzle-orm';
import { WebSocket, WebSocketServer } from 'ws';
import { config } from '../../shared/config';
import { getCentralConfig } from '../../shared/central-config';
import { centralSchema, getCentralDatabase } from '../../shared/central-database';
import { verifyCentralJwt, CentralAccessTokenPayload } from '../../shared/central-security';
import { verifyJwt, JwtPayload } from '../../shared/security';
import { logger } from '../../shared/logging';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class BoundedTtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number = 500
  ) {}

  get(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key: string, value: T, overrideTtlMs?: number): void {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + (overrideTtlMs ?? this.ttlMs),
    });
  }

  clear(): void {
    this.store.clear();
  }
}

export interface CachedStorefrontPayload {
  flags: {
    phaseP1Enabled: boolean;
    phaseP2Enabled: boolean;
    phaseP3Enabled: boolean;
    allowExternalSuppliers: boolean;
    allowSponsoredAds: boolean;
    allowPlatformCourier: boolean;
  };
  items: any[];
  total: number;
  sponsoredSlots: any[];
  page: number;
  limit: number;
}

export const featureFlagsCache = new BoundedTtlCache<Record<string, unknown>>(5000, 10);
export const storefrontCatalogCache = new BoundedTtlCache<CachedStorefrontPayload>(10000, 500);
export const productDetailCache = new BoundedTtlCache<any>(10000, 500);
export const searchSuggestionsCache = new BoundedTtlCache<any>(10000, 300);

export function invalidateMarketplaceCatalogCaches(): void {
  storefrontCatalogCache.clear();
  productDetailCache.clear();
  searchSuggestionsCache.clear();
}

export function invalidateMarketplaceGovernanceCaches(): void {
  featureFlagsCache.clear();
  storefrontCatalogCache.clear();
  productDetailCache.clear();
  searchSuggestionsCache.clear();
}

export type MarketplaceEventType =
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
  | 'flags.updated'
  | 'notification.created';

export interface MarketplaceRealtimeEvent {
  type: MarketplaceEventType;
  timestamp: string;
  gymId?: string | null;
  sellerId?: string | null;
  productId?: string | null;
  orderId?: string | null;
  memberId?: string | null;
  status?: string | null;
  meta?: Record<string, unknown>;
}

interface ConnectedRealtimeClient {
  ws: WebSocket;
  role: 'CENTRAL' | 'OWNER' | 'MEMBER';
  gymId?: string;
  memberId?: string;
  userId?: string;
  adminUserId?: string;
  connectedAt: number;
}

class MarketplaceRealtimeHub {
  private clients = new Set<ConnectedRealtimeClient>();
  private heartbeatTimer: NodeJS.Timeout | null = null;

  init(wss: WebSocketServer): void {
    wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      void this.handleConnection(ws, req);
    });

    if (!this.heartbeatTimer) {
      this.heartbeatTimer = setInterval(() => {
        for (const client of this.clients) {
          if (client.ws.readyState === WebSocket.OPEN) {
            try {
              client.ws.ping();
            } catch {
              this.clients.delete(client);
            }
          } else if (client.ws.readyState >= WebSocket.CLOSING) {
            this.clients.delete(client);
          }
        }
      }, 30000);
      this.heartbeatTimer.unref();
    }

    logger.info('[MarketplaceRealtime] WebSocket event hub initialized at /v1/marketplace/events');
  }

  shutdown(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const c of this.clients) {
      try {
        c.ws.close(1001, 'Server shutting down');
      } catch {
        // Ignore
      }
    }
    this.clients.clear();
  }

  private async authenticateToken(
    token: string,
    hint?: 'CENTRAL' | 'OWNER' | 'MEMBER'
  ): Promise<Omit<ConnectedRealtimeClient, 'ws' | 'connectedAt'> | null> {
    const clean = token.trim();
    if (!clean) return null;

    // 1. Try Central Admin JWT when hinted or if Central issuer matches
    if (hint === 'CENTRAL' || !hint) {
      try {
        const centralCfg = getCentralConfig();
        const payload = verifyCentralJwt<CentralAccessTokenPayload>(
          clean,
          centralCfg.jwtSecret,
          'central_access'
        );
        const centralDb = getCentralDatabase();
        const [session] = await centralDb
          .select({
            adminUserId: centralSchema.centralAdminSessions.adminUserId,
            revokedAt: centralSchema.centralAdminSessions.revokedAt,
            expiresAt: centralSchema.centralAdminSessions.expiresAt,
          })
          .from(centralSchema.centralAdminSessions)
          .where(eq(centralSchema.centralAdminSessions.id, payload.sessionId))
          .limit(1);

        if (
          session &&
          session.adminUserId === payload.adminUserId &&
          !session.revokedAt &&
          session.expiresAt.getTime() > Date.now()
        ) {
          return {
            role: 'CENTRAL',
            adminUserId: payload.adminUserId,
          };
        }
      } catch {
        if (hint === 'CENTRAL') return null;
      }
    }

    // 2. Try Tenant Owner / Member JWT
    try {
      const payload = verifyJwt<JwtPayload & { memberId?: string }>(clean, config.JWT_SECRET);
      if (!payload?.gymId) return null;

      if (payload.role === 'MEMBER' && payload.memberId && hint !== 'OWNER') {
        return {
          role: 'MEMBER',
          gymId: payload.gymId,
          memberId: payload.memberId,
          userId: payload.userId || payload.sub,
        };
      }

      if ((payload.role === 'OWNER' || payload.role === 'MANAGER') && hint !== 'MEMBER') {
        return {
          role: 'OWNER',
          gymId: payload.gymId,
          userId: payload.userId || payload.sub,
        };
      }
    } catch {
      return null;
    }

    return null;
  }

  private async handleConnection(ws: WebSocket, req: IncomingMessage): Promise<void> {
    let clientRecord: ConnectedRealtimeClient | null = null;

    const authTimer = setTimeout(() => {
      if (!clientRecord && ws.readyState === WebSocket.OPEN) {
        ws.close(4001, 'Authentication timeout');
      }
    }, 8000);
    authTimer.unref();

    const finishAuth = async (
      token: string,
      hint?: 'CENTRAL' | 'OWNER' | 'MEMBER'
    ): Promise<boolean> => {
      const verified = await this.authenticateToken(token, hint);
      if (!verified) {
        ws.send(JSON.stringify({ type: 'ERROR', error: 'Invalid or expired session token.' }));
        ws.close(4003, 'Unauthorized');
        return false;
      }
      clearTimeout(authTimer);
      clientRecord = {
        ...verified,
        ws,
        connectedAt: Date.now(),
      };
      this.clients.add(clientRecord);
      ws.send(
        JSON.stringify({
          type: 'CONNECTED',
          role: verified.role,
          gymId: verified.gymId || null,
          timestamp: new Date().toISOString(),
        })
      );
      return true;
    };

    // Allow Bearer header authentication on native WebSocket upgrade
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      await finishAuth(token);
    }

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          token?: string;
          clientType?: 'CENTRAL' | 'OWNER' | 'MEMBER';
        };
        if (msg.type === 'PING') {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'PONG', timestamp: new Date().toISOString() }));
          }
          return;
        }
        if (msg.type === 'AUTH' && msg.token) {
          if (clientRecord) {
            this.clients.delete(clientRecord);
            clientRecord = null;
          }
          await finishAuth(msg.token, msg.clientType);
        }
      } catch {
        // Ignore malformed control frames
      }
    });

    const cleanup = () => {
      clearTimeout(authTimer);
      if (clientRecord) {
        this.clients.delete(clientRecord);
        clientRecord = null;
      }
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  }

  publish(event: Omit<MarketplaceRealtimeEvent, 'timestamp'>): void {
    if (this.clients.size === 0) return;

    const fullEvent: MarketplaceRealtimeEvent = {
      ...event,
      timestamp: new Date().toISOString(),
    };
    const serialized = JSON.stringify({ type: 'MARKETPLACE_EVENT', event: fullEvent });

    for (const client of this.clients) {
      if (client.ws.readyState !== WebSocket.OPEN) {
        this.clients.delete(client);
        continue;
      }

      if (client.role === 'CENTRAL') {
        client.ws.send(serialized);
        continue;
      }

      if (client.role === 'OWNER') {
        if (!fullEvent.gymId || fullEvent.gymId === client.gymId) {
          client.ws.send(serialized);
        }
        continue;
      }

      if (client.role === 'MEMBER') {
        // Catalog visibility & storefront feature flag events
        if (
          fullEvent.type === 'product.moderated' ||
          fullEvent.type === 'product.stock_updated' ||
          fullEvent.type === 'flags.updated'
        ) {
          if (
            fullEvent.type === 'product.moderated' &&
            fullEvent.status &&
            !['LIVE', 'OUT_OF_STOCK', 'TAKEN_DOWN', 'REJECTED'].includes(fullEvent.status)
          ) {
            continue;
          }
          client.ws.send(serialized);
          continue;
        }

        // Private member-scoped order & payment notifications
        if (fullEvent.memberId && fullEvent.memberId === client.memberId) {
          client.ws.send(serialized);
        }
      }
    }
  }
}

export const marketplaceRealtimeHub = new MarketplaceRealtimeHub();

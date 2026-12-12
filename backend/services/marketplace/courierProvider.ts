/**
 * GymDeck Marketplace — Courier Provider Abstraction (`ICourierProvider`)
 *
 * Abstracts P2/P3 shipping across:
 *   - Seller Self Delivery (own courier/rider with manual AWB / POD)
 *   - Shiprocket aggregator (verify API docs: https://apidocs.shiprocket.in/)
 *   - Delhivery aggregator (verify API docs: https://one.delhivery.com/developer-portal/documents)
 */

import * as crypto from 'crypto';
import { AppError } from '../../shared/errors';

export type CourierProviderKey = 'SELLER_OWN' | 'SHIPROCKET' | 'DELHIVERY';

export interface CourierCreateOrderRequest {
  orderNumber: string;
  pickupName: string;
  pickupPincode: string;
  pickupPhone: string;
  buyerName: string;
  buyerPhone: string;
  shippingAddress: Record<string, unknown>;
  weightGrams: number;
  declaredValueMinor: number;
}

export interface CourierCreateOrderResult {
  provider: CourierProviderKey;
  awbNumber: string;
  courierName: string;
  trackingUrl: string;
  rawMeta: Record<string, unknown>;
}

export interface NormalizedCourierWebhookEvent {
  awbNumber: string;
  mappedOrderStatus?: 'SHIPPED' | 'DELIVERED';
  shipmentStatus: string;
  trackingUrl?: string;
  occurredAt: Date;
}

export interface ICourierProvider {
  readonly key: CourierProviderKey;
  createShipment(req: CourierCreateOrderRequest): Promise<CourierCreateOrderResult>;
  verifyWebhook(rawBody: Buffer | string, signatureHeader?: string): boolean;
  normalizeWebhook(payload: Record<string, unknown>): NormalizedCourierWebhookEvent;
}

class SellerOwnDeliveryProvider implements ICourierProvider {
  readonly key: CourierProviderKey = 'SELLER_OWN';

  async createShipment(req: CourierCreateOrderRequest): Promise<CourierCreateOrderResult> {
    return {
      provider: 'SELLER_OWN',
      awbNumber: `SELF-${req.orderNumber}`,
      courierName: 'Seller Self Delivery',
      trackingUrl: '',
      rawMeta: { mode: 'SELLER_SELF_DELIVERY' },
    };
  }

  verifyWebhook(): boolean {
    return false;
  }

  normalizeWebhook(): NormalizedCourierWebhookEvent {
    throw AppError.validation('Seller self-delivery does not accept external courier webhooks.');
  }
}

class ShiprocketCourierProvider implements ICourierProvider {
  readonly key: CourierProviderKey = 'SHIPROCKET';

  async createShipment(req: CourierCreateOrderRequest): Promise<CourierCreateOrderResult> {
    const token = process.env.SHIPROCKET_API_TOKEN;
    if (!token) {
      if (process.env.NODE_ENV === 'production') {
        throw AppError.validation(
          'SHIPROCKET_API_TOKEN is not configured. Configure platform courier credentials in environment.'
        );
      }
      // Development/sandbox deterministic synthetic AWB for offline end-to-end testing
      const awb = `SR-SANDBOX-${req.orderNumber}`;
      return {
        provider: 'SHIPROCKET',
        awbNumber: awb,
        courierName: 'Shiprocket Surface (Sandbox)',
        trackingUrl: `https://shiprocket.co/tracking/${awb}`,
        rawMeta: { sandbox: true },
      };
    }

    throw AppError.validation(
      'Live Shiprocket dispatch requires verified Shiprocket pickup location & webhook secret in production config.'
    );
  }

  verifyWebhook(rawBody: Buffer | string, signatureHeader?: string): boolean {
    const secret = process.env.SHIPROCKET_WEBHOOK_TOKEN;
    if (!secret) return process.env.NODE_ENV !== 'production';
    if (!signatureHeader) return false;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8'))
      .digest('hex');
    const a = Buffer.from(signatureHeader);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  normalizeWebhook(payload: Record<string, unknown>): NormalizedCourierWebhookEvent {
    const awb = String(payload.awb || payload.awb_code || '').trim();
    const rawStatus = String(payload.current_status || payload.shipment_status || '').toUpperCase();
    if (!awb) throw AppError.validation('Shiprocket webhook payload missing awb.');

    let mappedOrderStatus: 'SHIPPED' | 'DELIVERED' | undefined;
    if (['DELIVERED', 'COMPLETED'].includes(rawStatus)) {
      mappedOrderStatus = 'DELIVERED';
    } else if (['PICKED UP', 'IN TRANSIT', 'OUT FOR DELIVERY', 'SHIPPED'].includes(rawStatus)) {
      mappedOrderStatus = 'SHIPPED';
    }

    return {
      awbNumber: awb,
      mappedOrderStatus,
      shipmentStatus: rawStatus || 'IN_TRANSIT',
      trackingUrl: payload.tracking_url ? String(payload.tracking_url) : undefined,
      occurredAt: new Date(),
    };
  }
}

class DelhiveryCourierProvider implements ICourierProvider {
  readonly key: CourierProviderKey = 'DELHIVERY';

  async createShipment(req: CourierCreateOrderRequest): Promise<CourierCreateOrderResult> {
    const token = process.env.DELHIVERY_API_TOKEN;
    if (!token) {
      if (process.env.NODE_ENV === 'production') {
        throw AppError.validation('DELHIVERY_API_TOKEN is not configured.');
      }
      const awb = `DLV-SANDBOX-${req.orderNumber}`;
      return {
        provider: 'DELHIVERY',
        awbNumber: awb,
        courierName: 'Delhivery Express (Sandbox)',
        trackingUrl: `https://www.delhivery.com/track/package/${awb}`,
        rawMeta: { sandbox: true },
      };
    }

    throw AppError.validation('Live Delhivery dispatch requires verified warehouse mapping.');
  }

  verifyWebhook(rawBody: Buffer | string, signatureHeader?: string): boolean {
    const secret = process.env.DELHIVERY_WEBHOOK_SECRET;
    if (!secret) return process.env.NODE_ENV !== 'production';
    if (!signatureHeader) return false;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8'))
      .digest('hex');
    const a = Buffer.from(signatureHeader);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  normalizeWebhook(payload: Record<string, unknown>): NormalizedCourierWebhookEvent {
    const shipment = (payload.Shipment as Record<string, unknown>) || payload;
    const statusObj = (shipment.Status as Record<string, unknown>) || {};
    const awb = String(shipment.AWB || payload.waybill || '').trim();
    const rawStatus = String(statusObj.Status || payload.status || '').toUpperCase();
    if (!awb) throw AppError.validation('Delhivery webhook payload missing AWB/waybill.');

    let mappedOrderStatus: 'SHIPPED' | 'DELIVERED' | undefined;
    if (rawStatus === 'DELIVERED') {
      mappedOrderStatus = 'DELIVERED';
    } else if (['IN TRANSIT', 'DISPATCHED', 'PENDING', 'MANIFESTED'].includes(rawStatus)) {
      mappedOrderStatus = 'SHIPPED';
    }

    return {
      awbNumber: awb,
      mappedOrderStatus,
      shipmentStatus: rawStatus || 'IN_TRANSIT',
      occurredAt: new Date(),
    };
  }
}

export function getCourierProvider(provider: CourierProviderKey): ICourierProvider {
  switch (provider) {
    case 'SELLER_OWN':
      return new SellerOwnDeliveryProvider();
    case 'SHIPROCKET':
      return new ShiprocketCourierProvider();
    case 'DELHIVERY':
      return new DelhiveryCourierProvider();
    default:
      throw AppError.validation(`Unsupported courier provider: ${provider}`);
  }
}

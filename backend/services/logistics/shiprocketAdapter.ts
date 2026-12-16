/**
 * GymDeck Logistics Gateway (GLG) — Shiprocket REST API Adapter & Safe Mock Adapter
 *
 * Official Shiprocket API reference: https://apidocs.shiprocket.in/
 * - Live read/quote endpoints (authenticate, pickup locations, serviceability/rates,
 *   tracking) use SHIPROCKET_EMAIL + SHIPROCKET_PASSWORD from backend env only.
 * - Mutating/paid operations (createShipment, assignCourier, generateLabel, schedulePickup,
 *   cancelShipment, createReturn) are gated by SHIPROCKET_LIVE_BOOKING_ENABLED=true so local
 *   testing never creates real paid shipments or schedules real pickups without authorization.
 */

import * as crypto from 'crypto';
import { config } from '../../shared/config';
import { AppError } from '../../shared/errors';
import { logger } from '../../shared/logging';
import { constantTimeCompare } from '../../shared/security/crypto';
import {
  AddPickupLocationRequest,
  CancellationResult,
  CourierAssignmentResult,
  CreateShipmentRequest,
  LabelResult,
  LogisticsProvider,
  NormalizedWebhookPayload,
  PickupLocationInfo,
  PickupResult,
  ReturnShipmentRequest,
  ReturnShipmentResult,
  ServiceabilityRequest,
  ServiceabilityResult,
  ShipmentResult,
  ShippingRateOption,
  TrackingResult,
  calculateVolumetricWeightGrams,
  mapShiprocketStatusToNormalized,
} from './types';

export class MockShiprocketProvider implements LogisticsProvider {
  readonly key = 'MOCK_SHIPROCKET';
  readonly isMock = true;

  async authenticate() {
    return {
      authenticated: true,
      mode: 'MOCK',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    };
  }

  async listPickupLocations(): Promise<PickupLocationInfo[]> {
    return [
      {
        providerLocationId: 'MOCK-LOC-01',
        locationCode: 'Primary',
        name: 'GymDeck Mock Warehouse',
        phone: '9999999999',
        email: 'logistics@gymdeck.local',
        address: '100 Fitness Park Road',
        city: 'Kolkata',
        state: 'West Bengal',
        country: 'India',
        pincode: '700001',
        verified: true,
        isPrimary: true,
      },
    ];
  }

  async addPickupLocation(request: AddPickupLocationRequest): Promise<PickupLocationInfo> {
    return {
      providerLocationId: `MOCK-${Date.now()}`,
      locationCode: request.pickupLocationCode,
      name: request.contactName,
      phone: request.contactPhone,
      email: request.contactEmail,
      address: request.addressLine1,
      city: request.city,
      state: request.state,
      country: request.country || 'India',
      pincode: request.pincode,
      verified: true,
      isPrimary: false,
    };
  }

  async checkServiceability(request: ServiceabilityRequest): Promise<ServiceabilityResult> {
    const vol = calculateVolumetricWeightGrams(
      request.lengthCm ?? 15,
      request.breadthCm ?? 12,
      request.heightCm ?? 10
    );
    const chargeable = Math.max(request.weightGrams, vol);
    const baseFee = 4500 + Math.ceil(chargeable / 500) * 1800;
    const codFee = request.isCod ? 2500 : 0;

    const couriers: ShippingRateOption[] = [
      {
        courierId: 'MOCK-DELHIVERY-SURF',
        courierName: 'Delhivery Surface (Mock)',
        rateMinor: baseFee + codFee,
        freightChargeMinor: baseFee,
        codChargeMinor: codFee,
        estimatedDays: 4,
        etd: new Date(Date.now() + 4 * 86400_000).toISOString().slice(0, 10),
        rating: 4.4,
        isCodAvailable: true,
        isSurface: true,
        isAir: false,
      },
      {
        courierId: 'MOCK-BLUEDART-AIR',
        courierName: 'Blue Dart Air (Mock)',
        rateMinor: baseFee + 3200 + codFee,
        freightChargeMinor: baseFee + 3200,
        codChargeMinor: codFee,
        estimatedDays: 2,
        etd: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10),
        rating: 4.8,
        isCodAvailable: true,
        isSurface: false,
        isAir: true,
      },
    ];

    return {
      providerKey: this.key,
      serviceable: true,
      pickupPincode: request.pickupPincode,
      deliveryPincode: request.deliveryPincode,
      actualWeightGrams: request.weightGrams,
      volumetricWeightGrams: vol,
      chargeableWeightGrams: chargeable,
      courierCount: couriers.length,
      couriers,
      isMock: true,
    };
  }

  async calculateRates(request: ServiceabilityRequest): Promise<ShippingRateOption[]> {
    const res = await this.checkServiceability(request);
    return res.couriers;
  }

  async createShipment(request: CreateShipmentRequest): Promise<ShipmentResult> {
    const suffix = crypto.createHash('sha1').update(request.shipmentNumber).digest('hex').slice(0, 8).toUpperCase();
    return {
      providerKey: this.key,
      providerOrderId: `MOCK-ORD-${suffix}`,
      providerShipmentId: `MOCK-SHP-${suffix}`,
      status: 'SHIPMENT_CREATED',
      isMock: true,
      rawMeta: { orderNumber: request.orderNumber, mode: 'MOCK_SAFE_BOOKING' },
    };
  }

  async assignCourier(shipmentId: string, courierId?: string): Promise<CourierAssignmentResult> {
    const hash = crypto.createHash('sha1').update(shipmentId).digest('hex').slice(0, 10).toUpperCase();
    const awb = `MOCKAWB${hash}`;
    return {
      providerKey: this.key,
      providerShipmentId: shipmentId,
      awbNumber: awb,
      courierCompanyId: courierId || 'MOCK-DELHIVERY-SURF',
      courierName: courierId === 'MOCK-BLUEDART-AIR' ? 'Blue Dart Air (Mock)' : 'Delhivery Surface (Mock)',
      trackingUrl: `https://shiprocket.co/tracking/${awb}`,
      isMock: true,
    };
  }

  async generateLabel(shipmentId: string): Promise<LabelResult> {
    return {
      providerKey: this.key,
      providerShipmentId: shipmentId,
      labelUrl: `https://mock-labels.gymdeck.local/labels/${encodeURIComponent(shipmentId)}.pdf`,
      manifestUrl: `https://mock-labels.gymdeck.local/manifests/${encodeURIComponent(shipmentId)}.pdf`,
      isMock: true,
    };
  }

  async schedulePickup(shipmentId: string): Promise<PickupResult> {
    return {
      providerKey: this.key,
      providerShipmentId: shipmentId,
      pickupScheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      pickupTokenNumber: `MOCK-PKP-${shipmentId.slice(-6).toUpperCase()}`,
      isMock: true,
    };
  }

  async trackShipment(trackingReference: string): Promise<TrackingResult> {
    return {
      providerKey: this.key,
      awbNumber: trackingReference,
      currentStatus: 'IN_TRANSIT',
      rawStatus: 'In Transit',
      courierName: 'Delhivery Surface (Mock)',
      estimatedDeliveryAt: new Date(Date.now() + 3 * 86400_000),
      events: [
        {
          normalizedStatus: 'PICKED_UP',
          rawStatus: 'Picked Up',
          activity: 'Shipment picked up from seller warehouse',
          location: 'Origin Hub',
          occurredAt: new Date(Date.now() - 12 * 3600_000),
        },
        {
          normalizedStatus: 'IN_TRANSIT',
          rawStatus: 'In Transit',
          activity: 'Shipment in transit to destination hub',
          location: 'Regional Sort Facility',
          occurredAt: new Date(Date.now() - 2 * 3600_000),
        },
      ],
      isMock: true,
    };
  }

  async cancelShipment(_shipmentId: string): Promise<CancellationResult> {
    return {
      providerKey: this.key,
      cancelled: true,
      message: 'Mock shipment cancelled cleanly.',
      isMock: true,
    };
  }

  async createReturn(request: ReturnShipmentRequest): Promise<ReturnShipmentResult> {
    const suffix = crypto.createHash('sha1').update(request.returnOrderNumber).digest('hex').slice(0, 8).toUpperCase();
    return {
      providerKey: this.key,
      providerReturnOrderId: `MOCK-RET-${suffix}`,
      providerShipmentId: `MOCK-RETSHP-${suffix}`,
      reverseAwbNumber: `MOCKREV${suffix}`,
      status: 'RETURN_PICKUP_SCHEDULED',
      isMock: true,
    };
  }

  verifyWebhook(_rawBody: Buffer | string, headers: Record<string, string | undefined>): boolean {
    const secret = config.SHIPROCKET_WEBHOOK_SECRET;
    if (!secret) return config.NODE_ENV !== 'production';
    const token = headers['x-api-key'] || headers['x-shiprocket-signature'] || '';
    return Boolean(token) && constantTimeCompare(token, secret);
  }

  normalizeWebhook(payload: Record<string, unknown>): NormalizedWebhookPayload {
    return normalizeShiprocketWebhookPayload(payload);
  }
}

export function normalizeShiprocketWebhookPayload(
  payload: Record<string, unknown>
): NormalizedWebhookPayload {
  const awbNumber = String(payload.awb || payload.awb_code || '').trim();
  if (!awbNumber) {
    throw AppError.validation('Shiprocket webhook payload missing required awb field.');
  }

  const rawStatus = String(
    payload.current_status || payload.shipment_status || payload.status || 'UNKNOWN'
  ).trim();
  const rawStatusCode =
    payload.current_status_id !== undefined
      ? String(payload.current_status_id)
      : payload.shipment_status_id !== undefined
        ? String(payload.shipment_status_id)
        : undefined;

  const occurredRaw =
    payload.current_timestamp || payload.etd || payload.updated_on || payload.timestamp;
  const occurredAt =
    typeof occurredRaw === 'string' && !Number.isNaN(Date.parse(occurredRaw))
      ? new Date(occurredRaw)
      : new Date();

  const eddRaw = payload.etd || payload.estimated_delivery_date;
  const estimatedDeliveryAt =
    typeof eddRaw === 'string' && !Number.isNaN(Date.parse(eddRaw)) ? new Date(eddRaw) : null;

  const scans = Array.isArray(payload.scans) ? (payload.scans as Array<Record<string, unknown>>) : [];
  const latestScan = scans[0];
  const location = String(latestScan?.location || payload.location || '').trim() || undefined;
  const activity =
    String(latestScan?.activity || payload.message || rawStatus).trim() || undefined;

  const eventFingerprint = crypto
    .createHash('sha256')
    .update(`${awbNumber}|${rawStatus}|${rawStatusCode ?? ''}|${occurredAt.toISOString()}|${activity ?? ''}`)
    .digest('hex')
    .slice(0, 48);

  return {
    eventKey: String(payload.event_id || payload.sr_order_id || eventFingerprint),
    awbNumber,
    providerShipmentId: payload.shipment_id ? String(payload.shipment_id) : undefined,
    providerOrderId: payload.order_id ? String(payload.order_id) : undefined,
    normalizedStatus: mapShiprocketStatusToNormalized(rawStatus, rawStatusCode),
    rawStatus,
    rawStatusCode,
    location,
    activity,
    occurredAt,
    estimatedDeliveryAt,
    ndrReason: payload.ndr_reason ? String(payload.ndr_reason) : undefined,
    rawPayload: payload,
  };
}

export class ShiprocketProvider implements LogisticsProvider {
  readonly key = 'SHIPROCKET';
  readonly isMock = false;

  private cachedToken: string | null = null;
  private tokenExpiresAt: number = 0;
  private authInFlight: Promise<string> | null = null;
  private readonly mockFallback = new MockShiprocketProvider();

  private get baseUrl(): string {
    return config.SHIPROCKET_API_BASE_URL.replace(/\/+$/, '');
  }

  private hasCredentials(): boolean {
    return Boolean(config.SHIPROCKET_EMAIL?.trim() && config.SHIPROCKET_PASSWORD?.trim());
  }

  private async fetchShiprocket<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST' | 'PATCH';
      body?: Record<string, unknown>;
      skipAuth?: boolean;
      retryOn401?: boolean;
    } = {}
  ): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    if (!options.skipAuth) {
      const token = await this.getValidToken();
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(15000),
    });

    if (res.status === 401 && !options.skipAuth && options.retryOn401 !== false) {
      this.cachedToken = null;
      this.tokenExpiresAt = 0;
      return this.fetchShiprocket<T>(path, { ...options, retryOn401: false });
    }

    const parsed = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const msg =
        (typeof parsed.message === 'string' && parsed.message) ||
        `Shiprocket API error (${res.status})`;
      throw new AppError('INTERNAL_ERROR', `Shiprocket: ${msg}`, 502, true, {
        provider: 'Shiprocket',
        statusCode: res.status,
      });
    }

    return parsed as T;
  }

  private async getValidToken(): Promise<string> {
    if (this.cachedToken && Date.now() < this.tokenExpiresAt - 60_000) {
      return this.cachedToken;
    }
    if (this.authInFlight) {
      return this.authInFlight;
    }

    this.authInFlight = (async () => {
      if (!this.hasCredentials()) {
        throw AppError.validation(
          'Shiprocket API credentials are not configured in backend environment.'
        );
      }

      const data = await this.fetchShiprocket<{ token?: string }>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: {
          email: config.SHIPROCKET_EMAIL.trim(),
          password: config.SHIPROCKET_PASSWORD,
        },
      });

      if (!data.token) {
        throw new AppError(
          'INTERNAL_ERROR',
          'Shiprocket: Authentication succeeded without token.',
          502,
          true
        );
      }

      this.cachedToken = data.token;
      // Shiprocket tokens are valid up to 10 days; refresh proactively every 8 days.
      this.tokenExpiresAt = Date.now() + 8 * 24 * 60 * 60 * 1000;
      logger.info('[Logistics][Shiprocket] Authenticated backend token cleanly.');
      return data.token;
    })();

    try {
      return await this.authInFlight;
    } finally {
      this.authInFlight = null;
    }
  }

  async authenticate() {
    if (!config.SHIPROCKET_ENABLED || !this.hasCredentials()) {
      return {
        authenticated: false,
        mode: config.SHIPROCKET_MODE.toUpperCase(),
      };
    }
    await this.getValidToken();
    return {
      authenticated: true,
      mode: config.SHIPROCKET_MODE.toUpperCase(),
      expiresAt: new Date(this.tokenExpiresAt),
    };
  }

  async listPickupLocations(): Promise<PickupLocationInfo[]> {
    if (!config.SHIPROCKET_ENABLED || !this.hasCredentials()) {
      return this.mockFallback.listPickupLocations();
    }

    const res = await this.fetchShiprocket<{
      data?: { shipping_address?: Array<Record<string, unknown>> };
    }>('/settings/company/pickup');

    const rows = res.data?.shipping_address ?? [];
    return rows.map((r) => ({
      providerLocationId: r.id ? String(r.id) : undefined,
      locationCode: String(r.pickup_location || r.id || ''),
      name: String(r.name || r.pickup_location || 'Pickup Location'),
      phone: String(r.phone || ''),
      email: r.email ? String(r.email) : undefined,
      address: [r.address, r.address_2].filter(Boolean).join(', '),
      city: String(r.city || ''),
      state: String(r.state || ''),
      country: String(r.country || 'India'),
      pincode: String(r.pin_code || ''),
      verified: Number(r.phone_verified ?? 1) === 1,
      isPrimary: Number(r.is_primary_location ?? 0) === 1,
    }));
  }

  async addPickupLocation(request: AddPickupLocationRequest): Promise<PickupLocationInfo> {
    if (!config.SHIPROCKET_ENABLED || !this.hasCredentials() || !config.SHIPROCKET_LIVE_BOOKING_ENABLED) {
      return this.mockFallback.addPickupLocation(request);
    }

    const res = await this.fetchShiprocket<{
      address?: Record<string, unknown>;
    }>('/settings/company/addpickup', {
      method: 'POST',
      body: {
        pickup_location: request.pickupLocationCode,
        name: request.contactName,
        email: request.contactEmail,
        phone: request.contactPhone,
        address: request.addressLine1,
        address_2: request.addressLine2 || '',
        city: request.city,
        state: request.state,
        country: request.country || 'India',
        pin_code: request.pincode,
      },
    });

    return {
      providerLocationId: res.address?.id ? String(res.address.id) : undefined,
      locationCode: request.pickupLocationCode,
      name: request.contactName,
      phone: request.contactPhone,
      email: request.contactEmail,
      address: request.addressLine1,
      city: request.city,
      state: request.state,
      country: request.country || 'India',
      pincode: request.pincode,
      verified: true,
      isPrimary: false,
    };
  }

  async checkServiceability(request: ServiceabilityRequest): Promise<ServiceabilityResult> {
    if (!config.SHIPROCKET_ENABLED || !this.hasCredentials()) {
      return this.mockFallback.checkServiceability(request);
    }

    const volumetricGrams = calculateVolumetricWeightGrams(
      request.lengthCm ?? 15,
      request.breadthCm ?? 12,
      request.heightCm ?? 10
    );
    const chargeableGrams = Math.max(request.weightGrams, volumetricGrams);
    const weightKg = Math.max(0.1, Number((chargeableGrams / 1000).toFixed(3)));

    const qs = new URLSearchParams({
      pickup_postcode: request.pickupPincode,
      delivery_postcode: request.deliveryPincode,
      weight: String(weightKg),
      cod: request.isCod ? '1' : '0',
    });

    if (request.declaredValueMinor) {
      qs.set('declared_value', String(Math.round(request.declaredValueMinor / 100)));
    }

    const res = await this.fetchShiprocket<{
      data?: { available_courier_companies?: Array<Record<string, unknown>> };
    }>(`/courier/serviceability/?${qs.toString()}`);

    const rawCouriers = res.data?.available_courier_companies ?? [];
    const couriers: ShippingRateOption[] = rawCouriers.map((c) => {
      const rateInr = Number(c.rate ?? 0);
      const freightInr = Number(c.freight_charge ?? rateInr);
      const codInr = Number(c.cod_charges ?? 0);
      return {
        courierId: String(c.courier_company_id ?? ''),
        courierName: String(c.courier_name ?? 'Courier Partner'),
        rateMinor: Math.round(rateInr * 100),
        freightChargeMinor: Math.round(freightInr * 100),
        codChargeMinor: Math.round(codInr * 100),
        estimatedDays: c.estimated_delivery_days ? Number(c.estimated_delivery_days) : null,
        etd: c.etd ? String(c.etd) : null,
        rating: c.rating ? Number(c.rating) : null,
        isCodAvailable: Number(c.cod ?? 0) === 1,
        isSurface: Boolean(c.is_surface),
        isAir: !c.is_surface,
        rawMeta: {
          courierType: c.courier_type,
          minWeight: c.min_weight,
          chargeWeight: c.charge_weight,
          suppressDate: c.suppress_date,
        },
      };
    });

    return {
      providerKey: this.key,
      serviceable: couriers.length > 0,
      pickupPincode: request.pickupPincode,
      deliveryPincode: request.deliveryPincode,
      actualWeightGrams: request.weightGrams,
      volumetricWeightGrams: volumetricGrams,
      chargeableWeightGrams: chargeableGrams,
      courierCount: couriers.length,
      couriers,
      isMock: false,
    };
  }

  async calculateRates(request: ServiceabilityRequest): Promise<ShippingRateOption[]> {
    const res = await this.checkServiceability(request);
    return res.couriers;
  }

  async createShipment(request: CreateShipmentRequest): Promise<ShipmentResult> {
    if (!config.SHIPROCKET_LIVE_BOOKING_ENABLED || !config.SHIPROCKET_ENABLED || !this.hasCredentials()) {
      return this.mockFallback.createShipment(request);
    }

    const res = await this.fetchShiprocket<Record<string, unknown>>('/orders/create/adhoc', {
      method: 'POST',
      body: {
        order_id: request.orderNumber,
        order_date: request.orderDateIso,
        pickup_location: request.pickupLocationCode,
        billing_customer_name: request.buyerName,
        billing_last_name: '',
        billing_address: request.shippingAddressLine1,
        billing_address_2: request.shippingAddressLine2 || '',
        billing_city: request.shippingCity,
        billing_pincode: request.shippingPincode,
        billing_state: request.shippingState,
        billing_country: request.shippingCountry || 'India',
        billing_email: request.buyerEmail || 'orders@gymdeck.in',
        billing_phone: request.buyerPhone,
        shipping_is_billing: true,
        order_items: request.items.map((item) => ({
          name: item.name,
          sku: item.sku,
          units: item.units,
          selling_price: Number((item.sellingPriceMinor / 100).toFixed(2)),
          hsn: item.hsn || '',
        })),
        payment_method: request.paymentMode === 'COD' ? 'COD' : 'Prepaid',
        sub_total: Number((request.subtotalMinor / 100).toFixed(2)),
        length: request.lengthCm,
        breadth: request.breadthCm,
        height: request.heightCm,
        weight: Number((request.weightGrams / 1000).toFixed(3)),
      },
    });

    return {
      providerKey: this.key,
      providerOrderId: String(res.order_id ?? ''),
      providerShipmentId: String(res.shipment_id ?? ''),
      awbNumber: res.awb_code ? String(res.awb_code) : undefined,
      courierCompanyId: res.courier_company_id ? String(res.courier_company_id) : undefined,
      courierName: res.courier_name ? String(res.courier_name) : undefined,
      status: res.awb_code ? 'AWB_ASSIGNED' : 'SHIPMENT_CREATED',
      isMock: false,
      rawMeta: res,
    };
  }

  async assignCourier(shipmentId: string, courierId?: string): Promise<CourierAssignmentResult> {
    if (!config.SHIPROCKET_LIVE_BOOKING_ENABLED || !config.SHIPROCKET_ENABLED || !this.hasCredentials()) {
      return this.mockFallback.assignCourier(shipmentId, courierId);
    }

    const res = await this.fetchShiprocket<{
      response?: { data?: Record<string, unknown> };
    }>('/courier/assign/awb', {
      method: 'POST',
      body: {
        shipment_id: shipmentId,
        ...(courierId ? { courier_id: courierId } : {}),
      },
    });

    const data = res.response?.data ?? {};
    const awb = String(data.awb_code ?? '');
    return {
      providerKey: this.key,
      providerShipmentId: shipmentId,
      awbNumber: awb,
      courierCompanyId: String(data.courier_company_id ?? courierId ?? ''),
      courierName: String(data.courier_name ?? 'Assigned Courier'),
      trackingUrl: awb ? `https://shiprocket.co/tracking/${awb}` : '',
      isMock: false,
    };
  }

  async generateLabel(shipmentId: string): Promise<LabelResult> {
    if (!config.SHIPROCKET_LIVE_BOOKING_ENABLED || !config.SHIPROCKET_ENABLED || !this.hasCredentials()) {
      return this.mockFallback.generateLabel(shipmentId);
    }

    const res = await this.fetchShiprocket<{ label_url?: string }>('/courier/generate/label', {
      method: 'POST',
      body: { shipment_id: [shipmentId] },
    });

    return {
      providerKey: this.key,
      providerShipmentId: shipmentId,
      labelUrl: String(res.label_url ?? ''),
      isMock: false,
    };
  }

  async schedulePickup(shipmentId: string): Promise<PickupResult> {
    if (!config.SHIPROCKET_LIVE_BOOKING_ENABLED || !config.SHIPROCKET_ENABLED || !this.hasCredentials()) {
      return this.mockFallback.schedulePickup(shipmentId);
    }

    const res = await this.fetchShiprocket<{ response?: Record<string, unknown> }>(
      '/courier/generate/pickup',
      {
        method: 'POST',
        body: { shipment_id: [shipmentId] },
      }
    );

    return {
      providerKey: this.key,
      providerShipmentId: shipmentId,
      pickupScheduledAt: new Date(),
      pickupTokenNumber: res.response?.pickup_token_number
        ? String(res.response.pickup_token_number)
        : undefined,
      isMock: false,
    };
  }

  async trackShipment(trackingReference: string): Promise<TrackingResult> {
    if (!config.SHIPROCKET_ENABLED || !this.hasCredentials() || trackingReference.startsWith('MOCK')) {
      return this.mockFallback.trackShipment(trackingReference);
    }

    const res = await this.fetchShiprocket<{
      tracking_data?: {
        shipment_track?: Array<Record<string, unknown>>;
        shipment_track_activities?: Array<Record<string, unknown>>;
        etd?: string;
      };
    }>(`/courier/track/awb/${encodeURIComponent(trackingReference)}`);

    const td = res.tracking_data;
    const summary = td?.shipment_track?.[0] ?? {};
    const activities = td?.shipment_track_activities ?? [];
    const rawStatus = String(summary.current_status || 'IN TRANSIT');

    return {
      providerKey: this.key,
      awbNumber: trackingReference,
      currentStatus: mapShiprocketStatusToNormalized(rawStatus),
      rawStatus,
      courierName: summary.courier_name ? String(summary.courier_name) : undefined,
      estimatedDeliveryAt: td?.etd && !Number.isNaN(Date.parse(td.etd)) ? new Date(td.etd) : null,
      events: activities.map((act) => ({
        normalizedStatus: mapShiprocketStatusToNormalized(String(act['sr-status-label'] || act.status || rawStatus)),
        rawStatus: String(act['sr-status-label'] || act.status || rawStatus),
        rawStatusCode: act['sr-status'] ? String(act['sr-status']) : undefined,
        activity: String(act.activity || act.status || rawStatus),
        location: act.location ? String(act.location) : undefined,
        occurredAt:
          typeof act.date === 'string' && !Number.isNaN(Date.parse(act.date))
            ? new Date(act.date)
            : new Date(),
      })),
      isMock: false,
    };
  }

  async cancelShipment(shipmentId: string): Promise<CancellationResult> {
    if (!config.SHIPROCKET_LIVE_BOOKING_ENABLED || !config.SHIPROCKET_ENABLED || !this.hasCredentials()) {
      return this.mockFallback.cancelShipment(shipmentId);
    }

    await this.fetchShiprocket('/orders/cancel', {
      method: 'POST',
      body: { ids: [shipmentId] },
    });

    return {
      providerKey: this.key,
      cancelled: true,
      message: 'Shiprocket shipment cancelled.',
      isMock: false,
    };
  }

  async createReturn(request: ReturnShipmentRequest): Promise<ReturnShipmentResult> {
    if (!config.SHIPROCKET_LIVE_BOOKING_ENABLED || !config.SHIPROCKET_ENABLED || !this.hasCredentials()) {
      return this.mockFallback.createReturn(request);
    }

    const res = await this.fetchShiprocket<Record<string, unknown>>('/orders/create/return', {
      method: 'POST',
      body: {
        order_id: request.returnOrderNumber,
        order_date: new Date().toISOString().slice(0, 10),
        pickup_customer_name: request.pickupCustomerName,
        pickup_address: request.pickupAddressLine1,
        pickup_city: request.pickupCity,
        pickup_state: request.pickupState,
        pickup_pincode: request.pickupPincode,
        pickup_country: 'India',
        pickup_phone: request.pickupCustomerPhone,
        shipping_customer_name: request.returnWarehouseCode,
        shipping_address: request.returnWarehouseCode,
        shipping_city: request.returnWarehouseCity,
        shipping_state: request.returnWarehouseState,
        shipping_pincode: request.returnWarehousePincode,
        shipping_country: 'India',
        order_items: request.items.map((item) => ({
          name: item.name,
          sku: item.sku,
          units: item.units,
          selling_price: Number((item.sellingPriceMinor / 100).toFixed(2)),
        })),
        payment_method: 'Prepaid',
        sub_total: Number(
          (
            request.items.reduce((sum, i) => sum + i.sellingPriceMinor * i.units, 0) / 100
          ).toFixed(2)
        ),
        length: request.lengthCm,
        breadth: request.breadthCm,
        height: request.heightCm,
        weight: Number((request.weightGrams / 1000).toFixed(3)),
      },
    });

    return {
      providerKey: this.key,
      providerReturnOrderId: String(res.order_id ?? ''),
      providerShipmentId: String(res.shipment_id ?? ''),
      status: 'RETURN_REQUESTED',
      isMock: false,
    };
  }

  verifyWebhook(_rawBody: Buffer | string, headers: Record<string, string | undefined>): boolean {
    const secret = config.SHIPROCKET_WEBHOOK_SECRET;
    if (!secret) {
      return config.NODE_ENV !== 'production';
    }
    const token = headers['x-api-key'] || headers['x-shiprocket-signature'] || '';
    return Boolean(token) && constantTimeCompare(token, secret);
  }

  normalizeWebhook(payload: Record<string, unknown>): NormalizedWebhookPayload {
    return normalizeShiprocketWebhookPayload(payload);
  }
}

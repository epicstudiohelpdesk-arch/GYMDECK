/**
 * GymDeck Logistics Gateway (GLG) — Provider-Independent Domain Types,
 * Normalized Lifecycle State Machine & Pure Financial Helpers
 */

export const NORMALIZED_SHIPMENT_STATUSES = [
  'SHIPMENT_CREATED',
  'AWB_ASSIGNED',
  'LABEL_GENERATED',
  'PICKUP_REQUESTED',
  'PICKUP_SCHEDULED',
  'PICKED_UP',
  'IN_TRANSIT',
  'REACHED_DESTINATION',
  'OUT_FOR_DELIVERY',
  'DELIVERY_ATTEMPTED',
  'DELIVERED',
  'UNDELIVERED',
  'NDR_PENDING',
  'NDR_RESOLVED',
  'RTO_INITIATED',
  'RTO_IN_TRANSIT',
  'RTO_DELIVERED',
  'CANCELLED',
  'LOST',
  'DAMAGED',
  'EXCEPTION',
  'RETURN_REQUESTED',
  'RETURN_PICKUP_SCHEDULED',
  'RETURN_IN_TRANSIT',
  'RETURN_DELIVERED',
] as const;

export type NormalizedShipmentStatus = (typeof NORMALIZED_SHIPMENT_STATUSES)[number];

export const COD_STATUSES = [
  'COD_PENDING',
  'COD_COLLECTED',
  'COD_REMITTANCE_PENDING',
  'COD_REMITTED',
  'COD_RECONCILED',
  'COD_DISPUTED',
] as const;

export type CodStatus = (typeof COD_STATUSES)[number];

export type CourierSelectionStrategy = 'LOWEST_COST' | 'FASTEST' | 'BALANCED' | 'MANUAL';

export type ShippingPolicyModel =
  | 'CUSTOMER_PAID'
  | 'SELLER_PAID'
  | 'PLATFORM_FREE'
  | 'CONDITIONAL_FREE'
  | 'FLAT_RATE'
  | 'SUBSIDIZED';

export interface PickupLocationInfo {
  providerLocationId?: string;
  locationCode: string;
  name: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  verified: boolean;
  isPrimary: boolean;
}

export interface AddPickupLocationRequest {
  pickupLocationCode: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  country?: string;
  pincode: string;
}

export interface ServiceabilityRequest {
  pickupPincode: string;
  deliveryPincode: string;
  weightGrams: number;
  lengthCm?: number;
  breadthCm?: number;
  heightCm?: number;
  isCod: boolean;
  declaredValueMinor?: number;
}

export interface ShippingRateOption {
  courierId: string;
  courierName: string;
  rateMinor: number;
  freightChargeMinor: number;
  codChargeMinor: number;
  estimatedDays: number | null;
  etd: string | null;
  rating: number | null;
  isCodAvailable: boolean;
  isSurface: boolean;
  isAir: boolean;
  rawMeta?: Record<string, unknown>;
}

export interface ServiceabilityResult {
  providerKey: string;
  serviceable: boolean;
  pickupPincode: string;
  deliveryPincode: string;
  actualWeightGrams: number;
  volumetricWeightGrams: number;
  chargeableWeightGrams: number;
  courierCount: number;
  couriers: ShippingRateOption[];
  isMock: boolean;
}

export interface CreateShipmentRequest {
  shipmentNumber: string;
  orderNumber: string;
  orderDateIso: string;
  pickupLocationCode: string;
  pickupPincode: string;
  buyerName: string;
  buyerEmail?: string;
  buyerPhone: string;
  shippingAddressLine1: string;
  shippingAddressLine2?: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  shippingCountry?: string;
  paymentMode: 'PREPAID' | 'COD';
  subtotalMinor: number;
  codAmountMinor: number;
  weightGrams: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
  items: Array<{
    name: string;
    sku: string;
    units: number;
    sellingPriceMinor: number;
    hsn?: string;
  }>;
}

export interface ShipmentResult {
  providerKey: string;
  providerOrderId: string;
  providerShipmentId: string;
  awbNumber?: string;
  courierCompanyId?: string;
  courierName?: string;
  status: NormalizedShipmentStatus;
  isMock: boolean;
  rawMeta?: Record<string, unknown>;
}

export interface CourierAssignmentResult {
  providerKey: string;
  providerShipmentId: string;
  awbNumber: string;
  courierCompanyId: string;
  courierName: string;
  trackingUrl: string;
  isMock: boolean;
}

export interface LabelResult {
  providerKey: string;
  providerShipmentId: string;
  labelUrl: string;
  manifestUrl?: string;
  invoiceUrl?: string;
  isMock: boolean;
}

export interface PickupResult {
  providerKey: string;
  providerShipmentId: string;
  pickupScheduledAt: Date;
  pickupTokenNumber?: string;
  isMock: boolean;
}

export interface TrackingEventItem {
  normalizedStatus: NormalizedShipmentStatus;
  rawStatus: string;
  rawStatusCode?: string;
  activity: string;
  location?: string;
  occurredAt: Date;
}

export interface TrackingResult {
  providerKey: string;
  awbNumber: string;
  currentStatus: NormalizedShipmentStatus;
  rawStatus: string;
  courierName?: string;
  estimatedDeliveryAt?: Date | null;
  events: TrackingEventItem[];
  isMock: boolean;
}

export interface CancellationResult {
  providerKey: string;
  cancelled: boolean;
  message: string;
  isMock: boolean;
}

export interface ReturnShipmentRequest {
  returnOrderNumber: string;
  orderNumber: string;
  pickupCustomerName: string;
  pickupCustomerPhone: string;
  pickupAddressLine1: string;
  pickupCity: string;
  pickupState: string;
  pickupPincode: string;
  returnWarehouseCode: string;
  returnWarehouseCity: string;
  returnWarehouseState: string;
  returnWarehousePincode: string;
  weightGrams: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
  items: Array<{
    name: string;
    sku: string;
    units: number;
    sellingPriceMinor: number;
  }>;
}

export interface ReturnShipmentResult {
  providerKey: string;
  providerReturnOrderId: string;
  providerShipmentId: string;
  reverseAwbNumber?: string;
  status: NormalizedShipmentStatus;
  isMock: boolean;
}

export interface NormalizedWebhookPayload {
  eventKey: string;
  awbNumber: string;
  providerShipmentId?: string;
  providerOrderId?: string;
  normalizedStatus: NormalizedShipmentStatus;
  rawStatus: string;
  rawStatusCode?: string;
  location?: string;
  activity?: string;
  occurredAt: Date;
  estimatedDeliveryAt?: Date | null;
  ndrReason?: string;
  rawPayload: Record<string, unknown>;
}

export interface LogisticsProvider {
  readonly key: string;
  readonly isMock: boolean;
  authenticate(): Promise<{ authenticated: boolean; mode: string; expiresAt?: Date }>;
  listPickupLocations(): Promise<PickupLocationInfo[]>;
  addPickupLocation(request: AddPickupLocationRequest): Promise<PickupLocationInfo>;
  checkServiceability(request: ServiceabilityRequest): Promise<ServiceabilityResult>;
  calculateRates(request: ServiceabilityRequest): Promise<ShippingRateOption[]>;
  createShipment(request: CreateShipmentRequest): Promise<ShipmentResult>;
  assignCourier(shipmentId: string, courierId?: string): Promise<CourierAssignmentResult>;
  generateLabel(shipmentId: string): Promise<LabelResult>;
  schedulePickup(shipmentId: string): Promise<PickupResult>;
  trackShipment(trackingReference: string): Promise<TrackingResult>;
  cancelShipment(shipmentId: string): Promise<CancellationResult>;
  createReturn(request: ReturnShipmentRequest): Promise<ReturnShipmentResult>;
  verifyWebhook(rawBody: Buffer | string, headers: Record<string, string | undefined>): boolean;
  normalizeWebhook(payload: Record<string, unknown>): NormalizedWebhookPayload;
}

/**
 * Volumetric weight in grams: (L * B * H cm^3 / divisor) * 1000
 */
export function calculateVolumetricWeightGrams(
  lengthCm: number,
  breadthCm: number,
  heightCm: number,
  divisor: number = 5000
): number {
  if (lengthCm <= 0 || breadthCm <= 0 || heightCm <= 0 || divisor <= 0) return 0;
  return Math.ceil(((lengthCm * breadthCm * heightCm) / divisor) * 1000);
}

/**
 * Select best courier from available options according to policy strategy.
 */
export function selectBestCourier(
  options: ShippingRateOption[],
  strategy: CourierSelectionStrategy = 'BALANCED',
  manualCourierId?: string
): ShippingRateOption | null {
  if (!options.length) return null;

  if (strategy === 'MANUAL' && manualCourierId) {
    const exact = options.find((o) => o.courierId === manualCourierId);
    if (exact) return exact;
  }

  const sorted = [...options];
  if (strategy === 'LOWEST_COST') {
    sorted.sort((a, b) => a.rateMinor - b.rateMinor);
    return sorted[0] ?? null;
  }

  if (strategy === 'FASTEST') {
    sorted.sort(
      (a, b) =>
        (a.estimatedDays ?? 99) - (b.estimatedDays ?? 99) || a.rateMinor - b.rateMinor
    );
    return sorted[0] ?? null;
  }

  // BALANCED: normalize cost + speed + rating
  const minRate = Math.min(...sorted.map((o) => o.rateMinor));
  const maxRate = Math.max(...sorted.map((o) => o.rateMinor));
  const rateSpan = Math.max(1, maxRate - minRate);

  sorted.sort((a, b) => {
    const aCostNorm = (a.rateMinor - minRate) / rateSpan;
    const bCostNorm = (b.rateMinor - minRate) / rateSpan;
    const aDays = a.estimatedDays ?? 5;
    const bDays = b.estimatedDays ?? 5;
    const aRatingPenalty = a.rating ? (5 - a.rating) * 0.15 : 0.25;
    const bRatingPenalty = b.rating ? (5 - b.rating) * 0.15 : 0.25;
    const aScore = aCostNorm * 0.45 + (aDays / 10) * 0.4 + aRatingPenalty * 0.15;
    const bScore = bCostNorm * 0.45 + (bDays / 10) * 0.4 + bRatingPenalty * 0.15;
    return aScore - bScore;
  });

  return sorted[0] ?? null;
}

/**
 * Minor-unit shipping cost & subsidy breakdown (never uses floating point).
 */
export function calculateShippingCostBreakdown(params: {
  actualCourierCostMinor: number;
  orderSubtotalMinor: number;
  isCod: boolean;
  policy: {
    model: ShippingPolicyModel;
    flatRateMinor: number;
    freeShippingThresholdMinor: number;
    maxPlatformSubsidyMinor: number;
    sellerShareBps: number;
    codFeeMinor: number;
  };
}): {
  actualCourierCostMinor: number;
  customerShippingChargeMinor: number;
  sellerShippingShareMinor: number;
  platformSubsidyMinor: number;
  codFeeMinor: number;
} {
  const actual = Math.max(0, Math.round(params.actualCourierCostMinor));
  const codFee = params.isCod ? Math.max(0, Math.round(params.policy.codFeeMinor)) : 0;
  let customer = 0;
  let seller = 0;
  let subsidy = 0;

  switch (params.policy.model) {
    case 'PLATFORM_FREE':
      customer = 0;
      subsidy = actual;
      break;
    case 'SELLER_PAID':
      customer = 0;
      seller = actual;
      break;
    case 'FLAT_RATE':
      customer = Math.max(0, Math.round(params.policy.flatRateMinor));
      subsidy = Math.max(0, actual - customer);
      break;
    case 'CONDITIONAL_FREE':
      if (params.orderSubtotalMinor >= params.policy.freeShippingThresholdMinor) {
        customer = 0;
        subsidy = actual;
      } else {
        customer = Math.min(actual, Math.max(0, Math.round(params.policy.flatRateMinor || actual)));
        subsidy = Math.max(0, actual - customer);
      }
      break;
    case 'SUBSIDIZED': {
      const cap = Math.max(0, Math.round(params.policy.maxPlatformSubsidyMinor));
      subsidy = Math.min(actual, cap);
      customer = Math.max(0, actual - subsidy);
      break;
    }
    case 'CUSTOMER_PAID':
    default:
      customer = actual;
      break;
  }

  if (params.policy.sellerShareBps > 0 && seller === 0 && subsidy > 0) {
    seller = Math.round((subsidy * Math.min(10000, params.policy.sellerShareBps)) / 10000);
    subsidy = Math.max(0, subsidy - seller);
  }

  return {
    actualCourierCostMinor: actual,
    customerShippingChargeMinor: customer,
    sellerShippingShareMinor: seller,
    platformSubsidyMinor: subsidy,
    codFeeMinor: codFee,
  };
}

const FORWARD_RANK: Partial<Record<NormalizedShipmentStatus, number>> = {
  SHIPMENT_CREATED: 10,
  AWB_ASSIGNED: 20,
  LABEL_GENERATED: 30,
  PICKUP_REQUESTED: 40,
  PICKUP_SCHEDULED: 50,
  PICKED_UP: 60,
  IN_TRANSIT: 70,
  REACHED_DESTINATION: 80,
  OUT_FOR_DELIVERY: 90,
  DELIVERY_ATTEMPTED: 95,
  UNDELIVERED: 95,
  NDR_PENDING: 96,
  NDR_RESOLVED: 97,
  DELIVERED: 100,
};

const TERMINAL_FORWARD = new Set<NormalizedShipmentStatus>([
  'DELIVERED',
  'CANCELLED',
  'LOST',
  'DAMAGED',
  'RTO_DELIVERED',
]);

/**
 * Monotonic state-transition guard: prevents delayed webhooks from reverting
 * DELIVERED -> IN_TRANSIT or CANCELLED -> PICKED_UP.
 */
export function canTransitionShipmentStatus(
  current: NormalizedShipmentStatus,
  next: NormalizedShipmentStatus
): boolean {
  if (current === next) return true;

  // Return flow can start after DELIVERED
  if (
    current === 'DELIVERED' &&
    ['RETURN_REQUESTED', 'RETURN_PICKUP_SCHEDULED', 'RETURN_IN_TRANSIT', 'RETURN_DELIVERED'].includes(
      next
    )
  ) {
    return true;
  }

  if (TERMINAL_FORWARD.has(current)) {
    return false;
  }

  // RTO progression
  if (['RTO_INITIATED', 'RTO_IN_TRANSIT', 'RTO_DELIVERED'].includes(next)) {
    if (current === 'RTO_DELIVERED') return false;
    if (current === 'RTO_IN_TRANSIT' && next === 'RTO_INITIATED') return false;
    return true;
  }

  // Exception / cancellation allowed before DELIVERED
  if (['CANCELLED', 'LOST', 'DAMAGED', 'EXCEPTION'].includes(next)) {
    return true;
  }

  const curRank = FORWARD_RANK[current];
  const nextRank = FORWARD_RANK[next];
  if (curRank !== undefined && nextRank !== undefined) {
    // Allow re-attempt after NDR_RESOLVED -> OUT_FOR_DELIVERY
    if (
      ['DELIVERY_ATTEMPTED', 'UNDELIVERED', 'NDR_PENDING', 'NDR_RESOLVED'].includes(current) &&
      ['OUT_FOR_DELIVERY', 'DELIVERED', 'NDR_PENDING', 'NDR_RESOLVED'].includes(next)
    ) {
      return true;
    }
    return nextRank >= curRank;
  }

  return true;
}

/**
 * Maps Shiprocket raw statuses & status codes to GymDeck normalized statuses.
 * Unknown statuses safely map to 'EXCEPTION' or 'IN_TRANSIT' without crashing.
 */
export function mapShiprocketStatusToNormalized(
  rawStatus: string,
  statusCode?: string | number
): NormalizedShipmentStatus {
  const s = rawStatus.trim().toUpperCase();
  const code = statusCode !== undefined ? String(statusCode).trim() : '';

  if (s === 'DELIVERED' || code === '7') return 'DELIVERED';
  if (s.includes('OUT FOR DELIVERY') || code === '17') return 'OUT_FOR_DELIVERY';
  if (s.includes('REACHED AT DESTINATION') || s.includes('DESTINATION HUB')) {
    return 'REACHED_DESTINATION';
  }
  if (s.includes('IN TRANSIT') || s === 'SHIPPED' || code === '18') return 'IN_TRANSIT';
  if (s.includes('PICKED UP') || code === '6') return 'PICKED_UP';
  if (s.includes('PICKUP SCHEDULED') || s.includes('OUT FOR PICKUP') || code === '3' || code === '19') {
    return 'PICKUP_SCHEDULED';
  }
  if (s.includes('PICKUP') && s.includes('REQUEST')) return 'PICKUP_REQUESTED';
  if (s.includes('AWB ASSIGNED') || s.includes('READY TO SHIP') || code === '2') {
    return 'AWB_ASSIGNED';
  }
  if (s.includes('RTO DELIVERED') || code === '10') return 'RTO_DELIVERED';
  if (s.includes('RTO IN TRANSIT') || code === '11') return 'RTO_IN_TRANSIT';
  if (s.includes('RTO INITIATED') || s.includes('RTO') || code === '9') return 'RTO_INITIATED';
  if (s.includes('UNDELIVERED') || s.includes('NDR') || s.includes('FAILED DELIVERY') || code === '21') {
    return 'NDR_PENDING';
  }
  if (s.includes('CANCELLED') || s.includes('CANCELED') || code === '8') return 'CANCELLED';
  if (s.includes('LOST') || code === '12') return 'LOST';
  if (s.includes('DAMAGED') || code === '13') return 'DAMAGED';
  if (s.includes('RETURN DELIVERED')) return 'RETURN_DELIVERED';
  if (s.includes('RETURN IN TRANSIT')) return 'RETURN_IN_TRANSIT';
  if (s.includes('RETURN PICKUP')) return 'RETURN_PICKUP_SCHEDULED';
  if (s.includes('RETURN')) return 'RETURN_REQUESTED';
  if (s.includes('NEW') || s.includes('CREATED')) return 'SHIPMENT_CREATED';

  return 'EXCEPTION';
}

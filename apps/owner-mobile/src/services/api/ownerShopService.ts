/**
 * GymDeck Owner Mobile - Marketplace Seller API Service (/v1/owner/shop)
 */

import { apiClient } from './client';
import { ApiResponse } from '../../types';

export interface MarketplaceSellerDto {
  id: string;
  sellerType: string;
  gymId: string | null;
  businessName: string;
  displayName: string;
  panMasked: string | null;
  gstin: string | null;
  fssaiNumber: string | null;
  payoutUpiVpaMasked: string | null;
  payoutBankAccountLast4: string | null;
  payoutBankIfsc: string | null;
  payoutBankBeneficiary: string | null;
  status: 'APPLIED' | 'KYC_PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  verifiedBadge: boolean;
  rejectionReason: string | null;
  suspensionReason: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  businessType?: string | null;
  ownerName?: string | null;
  businessEmail?: string | null;
  registeredMobile?: string | null;
  categories?: string[];
  storeLogoUrl?: string | null;
  storeBannerUrl?: string | null;
  storeDescription?: string | null;
  storeContactNumber?: string | null;
  supportEmail?: string | null;
  operatingHours?: string | null;
  country?: string | null;
  addressLine?: string | null;
  landmark?: string | null;
  fulfilmentPrefs?: Record<string, unknown>;
  signature?: {
    mode: 'draw' | 'create';
    typedName?: string;
    paths?: string[];
    signedAt?: string;
  } | null;
  agreementsAcceptedAt?: string | null;
  kycDocuments: Array<{
    id: string;
    docType: string;
    fileUrl: string;
    mimeType: string | null;
    verifiedStatus: string;
  }>;
}

export interface MarketplaceVariantDto {
  id: string;
  sku: string;
  flavour: string | null;
  sizeLabel: string | null;
  mrpMinor: number;
  priceMinor: number;
  gstRateBps: number;
  stockQty: number;
  reservedQty: number;
  availableQty: number;
  batchNumber: string | null;
  expiryDate: string | null;
}

export interface MarketplaceProductDto {
  id: string;
  title: string;
  brand: string;
  category: 'SUPPLEMENTS' | 'APPAREL' | 'EQUIPMENT' | 'ACCESSORIES' | 'BEVERAGES';
  description: string;
  ingredients: string | null;
  fssaiLicense: string | null;
  imagesJson?: string[];
  status: 'DRAFT' | 'PENDING_REVIEW' | 'LIVE' | 'REJECTED' | 'TAKEN_DOWN' | 'OUT_OF_STOCK';
  moderationReason: string | null;
  supportsGymPickup: boolean;
  supportsSelfDelivery: boolean;
  supportsPlatformCourier: boolean;
  variants: MarketplaceVariantDto[];
}

export interface SellerOrderDto {
  id: string;
  orderNumber: string;
  fulfilmentMode: 'GYM_PICKUP' | 'SELLER_SELF_DELIVERY' | 'PLATFORM_COURIER';
  paymentMethod: 'PAY_AT_COUNTER' | 'COMPANY_UPI' | 'COMPANY_BANK_TRANSFER';
  status: string;
  totalMinor: number;
  commissionBps: number;
  commissionMinor: number;
  netSellerPayableMinor: number;
  buyerName: string;
  buyerPhone: string | null;
  shippingAddressJson: Record<string, unknown>;
  items: Array<{
    id: string;
    titleSnapshot: string;
    skuSnapshot: string;
    variantLabelSnapshot: string | null;
    qty: number;
    lineTotalMinor: number;
  }>;
  shipment: {
    provider: string;
    awbNumber: string | null;
    trackingUrl: string | null;
    status: string;
  } | null;
  createdAt: string;
}

export class OwnerShopService {
  public static async getSeller(): Promise<MarketplaceSellerDto | null> {
    const res = await apiClient.get<ApiResponse<{ seller: MarketplaceSellerDto | null }>>('/owner/shop/seller');
    return res.data.data.seller;
  }

  public static async applySeller(payload: {
    businessName: string;
    displayName: string;
    pan: string;
    gstin?: string | null;
    fssaiNumber?: string | null;
    payoutUpiVpa?: string | null;
    payoutBankAccount?: string | null;
    payoutBankIfsc?: string | null;
    payoutBankBeneficiary?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    businessType?: string | null;
    ownerName?: string | null;
    businessEmail?: string | null;
    registeredMobile?: string | null;
    categories?: string[];
    storeLogoUrl?: string | null;
    storeBannerUrl?: string | null;
    storeDescription?: string | null;
    storeContactNumber?: string | null;
    supportEmail?: string | null;
    operatingHours?: string | null;
    country?: string | null;
    addressLine?: string | null;
    landmark?: string | null;
    fulfilmentPrefs?: Record<string, unknown>;
    signature?: {
      mode: 'draw' | 'create';
      typedName?: string;
      paths?: string[];
      signedAt?: string;
    } | null;
    agreementsAccepted?: boolean;
  }): Promise<MarketplaceSellerDto> {
    const res = await apiClient.post<ApiResponse<{ seller: MarketplaceSellerDto }>>(
      '/owner/shop/seller/apply',
      payload
    );
    return res.data.data.seller;
  }

  public static async addKycDoc(payload: {
    docType: 'PAN' | 'GST_CERT' | 'FSSAI_LICENSE' | 'CANCELLED_CHEQUE' | 'ADDRESS_PROOF';
    fileUrl: string;
    mimeType?: string;
  }) {
    const res = await apiClient.post<ApiResponse<{ document: any }>>('/owner/shop/seller/kyc', payload);
    return res.data.data.document;
  }

  public static async submitSellerReview(): Promise<MarketplaceSellerDto> {
    const res = await apiClient.post<ApiResponse<{ seller: MarketplaceSellerDto }>>('/owner/shop/seller/submit');
    return res.data.data.seller;
  }

  public static async deleteSeller(): Promise<{ deleted: boolean; mode: 'HARD_DELETED' | 'ARCHIVED' }> {
    const res = await apiClient.delete<ApiResponse<{ deleted: boolean; mode: 'HARD_DELETED' | 'ARCHIVED' }>>(
      '/owner/shop/seller'
    );
    return res.data.data;
  }

  public static async listProducts(): Promise<MarketplaceProductDto[]> {
    const res = await apiClient.get<ApiResponse<{ products: MarketplaceProductDto[] }>>('/owner/shop/products');
    return res.data.data.products;
  }

  public static async createProduct(payload: {
    title: string;
    brand: string;
    category: 'SUPPLEMENTS' | 'APPAREL' | 'EQUIPMENT' | 'ACCESSORIES' | 'BEVERAGES';
    description: string;
    ingredients?: string | null;
    fssaiLicense?: string | null;
    imagesJson?: string[];
    supportsGymPickup?: boolean;
    supportsSelfDelivery?: boolean;
    supportsPlatformCourier?: boolean;
    autoSubmit?: boolean;
    variants: Array<{
      sku: string;
      flavour?: string | null;
      sizeLabel?: string | null;
      mrpMinor: number;
      priceMinor: number;
      stockQty: number;
      batchNumber?: string | null;
      expiryDate?: string | null;
    }>;
  }): Promise<MarketplaceProductDto> {
    const res = await apiClient.post<ApiResponse<{ product: MarketplaceProductDto }>>(
      '/owner/shop/products',
      payload
    );
    return res.data.data.product;
  }

  public static async submitProductForModeration(productId: string): Promise<MarketplaceProductDto> {
    const res = await apiClient.post<ApiResponse<{ product: MarketplaceProductDto }>>(
      `/owner/shop/products/${productId}/submit`
    );
    return res.data.data.product;
  }

  public static async upsertVariant(
    productId: string,
    payload: {
      variantId?: string;
      sku: string;
      flavour?: string | null;
      sizeLabel?: string | null;
      mrpMinor: number;
      priceMinor: number;
      stockQty: number;
      batchNumber?: string | null;
      expiryDate?: string | null;
    }
  ): Promise<MarketplaceVariantDto> {
    const res = await apiClient.put<ApiResponse<{ variant: MarketplaceVariantDto }>>(
      `/owner/shop/products/${productId}/variants`,
      payload
    );
    return res.data.data.variant;
  }

  public static async createDispute(
    orderId: string,
    payload: { subject: string; description: string }
  ) {
    const res = await apiClient.post(`/owner/shop/orders/${orderId}/dispute`, payload);
    return res.data.data;
  }

  public static async listOrders(status?: string): Promise<SellerOrderDto[]> {
    const res = await apiClient.get<ApiResponse<{ orders: SellerOrderDto[] }>>('/owner/shop/orders', {
      params: status ? { status } : undefined,
    });
    return res.data.data.orders;
  }

  public static async confirmCounterPayment(orderId: string) {
    const res = await apiClient.post(`/owner/shop/orders/${orderId}/confirm-counter-payment`);
    return res.data.data;
  }

  public static async acceptOrder(orderId: string) {
    const res = await apiClient.post(`/owner/shop/orders/${orderId}/accept`);
    return res.data.data;
  }

  public static async packOrder(orderId: string) {
    const res = await apiClient.post(`/owner/shop/orders/${orderId}/pack`);
    return res.data.data;
  }

  public static async markReadyPickup(orderId: string) {
    const res = await apiClient.post(`/owner/shop/orders/${orderId}/ready-pickup`);
    return res.data.data;
  }

  public static async verifyPickupOtp(orderId: string, otp: string) {
    const res = await apiClient.post(`/owner/shop/orders/${orderId}/verify-pickup-otp`, { otp });
    return res.data.data;
  }

  public static async dispatchOrder(
    orderId: string,
    payload: { provider?: 'SELLER_OWN' | 'SHIPROCKET' | 'DELHIVERY'; awbNumber?: string; courierName?: string }
  ) {
    const res = await apiClient.post(`/owner/shop/orders/${orderId}/dispatch`, payload);
    return res.data.data;
  }

  public static async markSelfDelivered(orderId: string) {
    const res = await apiClient.post(`/owner/shop/orders/${orderId}/deliver-self`, {});
    return res.data.data;
  }

  public static async getPayoutSummary(): Promise<{
    totals: { inHoldMinor: number; eligibleMinor: number; settledMinor: number; commissionTotalMinor: number };
    payouts: any[];
    ledger: any[];
  }> {
    const res = await apiClient.get<ApiResponse<any>>('/owner/shop/payouts');
    return res.data.data;
  }

  // GymDeck Logistics Gateway (GLG) Seller Fulfilment Endpoints
  public static async checkServiceability(payload: {
    pickupPincode: string;
    deliveryPincode: string;
    weightGrams: number;
    lengthCm?: number;
    breadthCm?: number;
    heightCm?: number;
    isCod: boolean;
    orderSubtotalMinor?: number;
    strategy?: 'LOWEST_COST' | 'FASTEST' | 'BALANCED' | 'MANUAL';
  }) {
    const res = await apiClient.post<ApiResponse<any>>('/logistics/serviceability', payload);
    return res.data.data;
  }

  public static async listSellerShipments() {
    const res = await apiClient.get<ApiResponse<{ shipments: any[] }>>('/logistics/seller/shipments');
    return res.data.data.shipments;
  }

  public static async bookOrderShipment(
    orderId: string,
    payload: {
      courierCompanyId?: string;
      strategy?: 'LOWEST_COST' | 'FASTEST' | 'BALANCED' | 'MANUAL';
      weightGrams?: number;
      lengthCm?: number;
      breadthCm?: number;
      heightCm?: number;
      pickupLocationId?: string;
      idempotencyKey?: string;
    }
  ) {
    const res = await apiClient.post<ApiResponse<any>>(
      `/logistics/seller/orders/${encodeURIComponent(orderId)}/book`,
      payload
    );
    return res.data.data;
  }

  public static async scheduleShipmentPickup(shipmentId: string) {
    const res = await apiClient.post<ApiResponse<any>>(
      `/logistics/seller/shipments/${encodeURIComponent(shipmentId)}/pickup`,
      {}
    );
    return res.data.data.shipment;
  }

  public static async listPickupLocations() {
    const res = await apiClient.get<ApiResponse<{ locations: any[] }>>(
      '/logistics/seller/pickup-locations'
    );
    return res.data.data.locations;
  }

  public static async registerPickupLocation(payload: {
    pickupLocationCode: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pincode: string;
    isPrimary?: boolean;
  }) {
    const res = await apiClient.post<ApiResponse<{ location: any }>>(
      '/logistics/seller/pickup-locations',
      payload
    );
    return res.data.data.location;
  }
}

/**
 * GymDeck Member Mobile - Marketplace Shop API Service (/v1/member/shop)
 */

import axios from 'axios';
import { apiClient, normalizeAxiosError } from './client';
import { ApiResponse } from './types';

export interface ShopVariantDto {
  id: string;
  sku: string;
  flavour: string | null;
  sizeLabel: string | null;
  mrpMinor: number;
  priceMinor: number;
  gstRateBps: number;
  availableQty: number;
  batchNumber: string | null;
  expiryDate: string | null;
}

export interface ShopProductDto {
  id: string;
  title: string;
  slug: string;
  brand: string;
  category: string;
  description: string;
  ingredients: string | null;
  fssaiLicense: string | null;
  imagesJson: string[];
  sellerId: string;
  sellerName: string;
  sellerVerifiedBadge: boolean;
  isOwnGym: boolean;
  supportsGymPickup: boolean;
  supportsSelfDelivery: boolean;
  supportsPlatformCourier: boolean;
  inStock: boolean;
  startingPriceMinor: number;
  startingMrpMinor: number;
  avgRating: number;
  reviewCount: number;
  variants: ShopVariantDto[];
  isSponsored: boolean;
  badgeLabel: string | null;
  campaignId?: string;
}

export type StorefrontSortMode = 'RELEVANCE' | 'PRICE_ASC' | 'PRICE_DESC' | 'RATING' | 'DISCOUNT';
export type ShopFulfilmentMode = 'GYM_PICKUP' | 'SELLER_SELF_DELIVERY' | 'PLATFORM_COURIER';
export type ShopPaymentMethod =
  | 'YOUPI_UPI'
  | 'COD'
  | 'PAY_AT_COUNTER'
  | 'COMPANY_UPI'
  | 'COMPANY_BANK_TRANSFER';

export interface DirectCheckoutItemDto {
  variantId: string;
  qty: number;
}

export interface ShopSuggestionProductDto {
  id: string;
  title: string;
  brand: string;
  category: string;
  imageUrl: string | null;
  startingPriceMinor: number;
  startingMrpMinor: number;
  discountPct: number;
  inStock: boolean;
  isOwnGym: boolean;
  supportsGymPickup?: boolean;
  avgRating: number;
  reviewCount?: number;
  defaultVariantId?: string;
  packLabel?: string;
  sellerName?: string;
}

export interface ShopSuggestionsResponseDto {
  query: string;
  matchMode?: 'EXACT' | 'FUZZY';
  totalAvailableCount?: number;
  products: ShopSuggestionProductDto[];
  fallbackProducts?: ShopSuggestionProductDto[];
  brands: string[];
  categories: string[];
  querySuggestions?: string[];
  trending: string[];
}

class MemberShopService {
  public async listStorefront(
    params?: {
      q?: string;
      category?: string;
      scope?: 'OWN_GYM' | 'ALL';
      sort?: StorefrontSortMode;
      page?: number;
      limit?: number;
    },
    options?: { signal?: AbortSignal }
  ) {
    try {
      const res = await apiClient.get<ApiResponse<any>>('/member/shop/products', {
        params,
        signal: options?.signal,
      });
      return res.data.data;
    } catch (err) {
      if (axios.isCancel(err) || (err as any)?.code === 'ERR_CANCELED') {
        return null;
      }
      throw normalizeAxiosError(err);
    }
  }

  public async getSuggestions(
    params?: {
      q?: string;
      scope?: 'OWN_GYM' | 'ALL';
      limit?: number;
    },
    options?: { signal?: AbortSignal }
  ): Promise<ShopSuggestionsResponseDto | null> {
    try {
      const res = await apiClient.get<ApiResponse<ShopSuggestionsResponseDto>>(
        '/member/shop/suggestions',
        { params, signal: options?.signal }
      );
      return res.data.data;
    } catch (err) {
      if (axios.isCancel(err) || (err as any)?.code === 'ERR_CANCELED') {
        return null;
      }
      throw normalizeAxiosError(err);
    }
  }

  public async getProductDetail(productId: string) {
    try {
      const res = await apiClient.get<ApiResponse<{ product: any }>>(`/member/shop/products/${productId}`);
      return res.data.data.product;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async trackAdEvent(campaignId: string, eventType: 'IMPRESSION' | 'CLICK' | 'CONVERSION') {
    try {
      const res = await apiClient.post<ApiResponse<any>>(`/member/shop/ads/${campaignId}/event`, {
        eventType,
      });
      return res.data.data;
    } catch {
      return { chargedMinor: 0 };
    }
  }

  public async getCart() {
    try {
      const res = await apiClient.get<ApiResponse<{ cart: any }>>('/member/shop/cart');
      return res.data.data.cart;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async addToCart(variantId: string, qty: number = 1) {
    try {
      const res = await apiClient.post<ApiResponse<{ cart: any }>>('/member/shop/cart/items', {
        variantId,
        qty,
      });
      return res.data.data.cart;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async updateCartItem(itemId: string, qty: number) {
    try {
      const res = await apiClient.patch<ApiResponse<{ cart: any }>>(`/member/shop/cart/items/${itemId}`, {
        qty,
      });
      return res.data.data.cart;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async previewCheckout(payload: {
    redeemCoins?: number;
    fulfilmentMode?: ShopFulfilmentMode;
    directItems?: DirectCheckoutItemDto[];
  }) {
    try {
      const res = await apiClient.post<ApiResponse<any>>('/member/shop/checkout/preview', payload);
      return res.data.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async placeOrder(payload: {
    fulfilmentMode: ShopFulfilmentMode;
    paymentMethod: ShopPaymentMethod;
    redeemCoins?: number;
    directItems?: DirectCheckoutItemDto[];
    shippingAddress?: {
      fullName?: string;
      phone?: string;
      line1: string;
      city?: string;
      state?: string;
      pincode: string;
      landmark?: string;
    };
  }) {
    try {
      const res = await apiClient.post<ApiResponse<any>>('/member/shop/checkout', payload);
      return res.data.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async submitPaymentUtr(
    paymentId: string,
    payload: { utrReference: string; proofImageUrl?: string; payerName?: string }
  ) {
    try {
      const res = await apiClient.post<ApiResponse<any>>(`/member/shop/payments/${paymentId}/utr`, payload);
      return res.data.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async listOrders() {
    try {
      const res = await apiClient.get<ApiResponse<{ orders: any[] }>>('/member/shop/orders');
      return res.data.data.orders;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async cancelOrder(orderId: string, reason?: string) {
    try {
      const res = await apiClient.post<ApiResponse<any>>(`/member/shop/orders/${orderId}/cancel`, {
        reason,
      });
      return res.data.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async requestReturn(orderId: string, payload: { reasonCode: string; description?: string }) {
    try {
      const res = await apiClient.post<ApiResponse<any>>(`/member/shop/orders/${orderId}/return`, payload);
      return res.data.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async submitReview(payload: {
    orderId: string;
    productId: string;
    rating: number;
    title?: string;
    comment?: string;
  }) {
    try {
      const res = await apiClient.post<ApiResponse<any>>('/member/shop/reviews', payload);
      return res.data.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async getCheckoutTracking(checkoutGroupId: string) {
    try {
      const res = await apiClient.get<ApiResponse<any>>(
        `/logistics/member/orders/${encodeURIComponent(checkoutGroupId)}/tracking`
      );
      return res.data.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async createYoupiCheckoutSession(
    marketplacePaymentId: string,
    method: 'UPI' | 'MANUAL_UPI' = 'UPI'
  ) {
    try {
      const res = await apiClient.post<ApiResponse<any>>('/payments/youpi/sessions', {
        targetType: 'MARKETPLACE_PAYMENT',
        targetId: marketplacePaymentId,
        method,
      });
      return res.data.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }

  public async getYoupiSessionStatus(youpiPaymentId: string) {
    try {
      const res = await apiClient.get<ApiResponse<any>>(
        `/payments/youpi/sessions/${encodeURIComponent(youpiPaymentId)}`
      );
      return res.data.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  }
}

export const memberShopService = new MemberShopService();

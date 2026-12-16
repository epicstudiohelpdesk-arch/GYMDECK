/**
 * GymDeck Central — Secure In-Memory API Client
 *
 * Security invariants:
 * - Tokens (`accessToken`, `refreshToken`, `csrfToken`) are kept strictly in memory.
 *   Never written to `localStorage`, `sessionStorage`, or non-HttpOnly cookies.
 * - Uses `cache: 'no-store'` on all requests to prevent browser response caching.
 * - Injects `x-central-csrf-token` on authenticated state-changing requests.
 * - Single-flight refresh coalesces concurrent 401s and prevents infinite refresh loops.
 */

import {
  CentralAdminProfile,
  CentralApiErrorPayload,
  CentralDeviceDetailResponse,
  CentralDeviceListResponse,
  CentralGymDetailResponse,
  CentralGymListResponse,
  CentralInstallationDetailResponse,
  CentralInstallationListResponse,
  CentralLoginResponse,
  CentralMfaEnableResponse,
  CentralMfaSetupResponse,
  CentralOwnerDetailResponse,
  CentralOwnerListResponse,
  CentralConsentSummaryResponse,
  CentralConsentListResponse,
  CentralConsentDetailResponse,
  CentralSessionResponse,
  ExecutiveOverviewData,
  InstallationAnalyticsData,
} from '../types/central';

export class CentralApiError extends Error {
  public readonly statusCode: number;
  public readonly domain: string;
  public readonly requestId?: string;

  constructor(message: string, statusCode: number, domain: string = 'CENTRAL_API_ERROR', requestId?: string) {
    super(message);
    this.name = 'CentralApiError';
    this.statusCode = statusCode;
    this.domain = domain;
    this.requestId = requestId;
  }
}

interface InMemorySessionTokens {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
}

export interface CentralApiClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  onSessionExpired?: () => void;
}

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

export class CentralApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private onSessionExpired?: () => void;
  private tokens: InMemorySessionTokens | null = null;
  private refreshPromise: Promise<boolean> | null = null;

  constructor(options: CentralApiClientOptions = {}) {
    const envBase =
      typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: Record<string, string | undefined> }).env
        ?.VITE_CENTRAL_API_BASE_URL;

    const browserDevSameOrigin =
      typeof window !== 'undefined' && window.location?.port === '5174'
        ? ''
        : typeof window !== 'undefined' && window.location?.hostname
          ? `http://${window.location.hostname}:3001`
          : 'http://localhost:3001';

    const defaultBase = envBase ? String(envBase) : browserDevSameOrigin;

    this.baseUrl = (options.baseUrl !== undefined ? options.baseUrl : defaultBase).replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.onSessionExpired = options.onSessionExpired;
  }

  public setOnSessionExpired(handler: () => void): void {
    this.onSessionExpired = handler;
  }

  public hasActiveTokens(): boolean {
    return this.tokens !== null;
  }

  public getAccessToken(): string | null {
    return this.tokens?.accessToken ?? null;
  }

  public getWebSocketUrl(path: string): string {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    if (this.baseUrl) {
      const wsBase = this.baseUrl
        .replace(/^https:\/\//i, 'wss://')
        .replace(/^http:\/\//i, 'ws://');
      return `${wsBase}${cleanPath}`;
    }
    if (typeof window !== 'undefined' && window.location?.host) {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${proto}//${window.location.host}${cleanPath}`;
    }
    return `ws://localhost:3001${cleanPath}`;
  }

  public setSessionTokens(tokens: InMemorySessionTokens): void {
    this.tokens = { ...tokens };
  }

  public clearSessionTokens(): void {
    this.tokens = null;
    this.refreshPromise = null;
  }

  public resolveAssetUrl(pathOrUrl?: string | null): string | null {
    if (!pathOrUrl) return null;
    const trimmed = pathOrUrl.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    if (trimmed.startsWith('/')) {
      return `${this.baseUrl}${trimmed}`;
    }
    return null;
  }

  private async runSingleFlightRefresh(): Promise<boolean> {
    if (!this.tokens?.refreshToken) {
      return false;
    }

    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    const activeRefreshToken = this.tokens.refreshToken;
    this.refreshPromise = (async () => {
      try {
        const res = await this.fetchImpl(`${this.baseUrl}/v1/central/auth/refresh`, {
          method: 'POST',
          cache: 'no-store',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refreshToken: activeRefreshToken }),
        });

        if (!res.ok) {
          return false;
        }

        const parsed = (await res.json()) as {
          success: boolean;
          data?: { accessToken: string; refreshToken: string; expiresInSeconds: number };
        };

        if (!parsed.success || !parsed.data?.accessToken || !parsed.data?.refreshToken || !this.tokens) {
          return false;
        }

        this.tokens = {
          accessToken: parsed.data.accessToken,
          refreshToken: parsed.data.refreshToken,
          csrfToken: this.tokens.csrfToken,
        };
        return true;
      } catch {
        return false;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  public async request<T>(
    path: string,
    init: {
      method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
      body?: unknown;
      authRequired?: boolean;
      bearerOverride?: string;
      skipRefreshRetry?: boolean;
    } = {}
  ): Promise<T> {
    const method = init.method ?? 'GET';
    const authRequired = init.authRequired ?? true;
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    if (init.bearerOverride) {
      headers.Authorization = `Bearer ${init.bearerOverride}`;
    } else if (authRequired && this.tokens?.accessToken) {
      headers.Authorization = `Bearer ${this.tokens.accessToken}`;
    }

    if (authRequired && MUTATING_METHODS.has(method) && this.tokens?.csrfToken) {
      headers['x-central-csrf-token'] = this.tokens.csrfToken;
    }

    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      cache: 'no-store',
      credentials: 'include',
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });

    const canAttemptRefresh =
      res.status === 401 &&
      authRequired &&
      method === 'GET' &&
      !init.skipRefreshRetry &&
      !init.bearerOverride &&
      Boolean(this.tokens?.refreshToken);

    if (canAttemptRefresh) {
      const refreshed = await this.runSingleFlightRefresh();
      if (refreshed) {
        return this.request<T>(path, { ...init, skipRefreshRetry: true });
      }
      this.clearSessionTokens();
      this.onSessionExpired?.();
      throw new CentralApiError('Your Central session has expired. Please sign in again.', 401, 'SESSION_EXPIRED');
    }

    const payload = (await res.json().catch(() => null)) as
      | { success: true; data: T }
      | CentralApiErrorPayload
      | null;

    if (!res.ok || !payload || payload.success !== true) {
      const errInfo = payload && !payload.success ? payload.error : null;
      throw new CentralApiError(
        errInfo?.message || `Request failed with status ${res.status}`,
        res.status,
        errInfo?.domain || 'CENTRAL_API_ERROR',
        errInfo?.requestId
      );
    }

    return payload.data;
  }

  public async login(email: string, password: string): Promise<CentralLoginResponse> {
    return this.request<CentralLoginResponse>('/v1/central/auth/login', {
      method: 'POST',
      authRequired: false,
      body: { email, password },
    });
  }

  public async verifyMfaChallenge(input: {
    mfaChallengeToken: string;
    totpCode?: string;
    recoveryCode?: string;
  }): Promise<CentralSessionResponse> {
    return this.request<CentralSessionResponse>('/v1/central/auth/mfa/verify', {
      method: 'POST',
      authRequired: false,
      body: input,
    });
  }

  public async getMe(): Promise<CentralAdminProfile> {
    return this.request<CentralAdminProfile>('/v1/central/auth/me', {
      method: 'GET',
      authRequired: true,
    });
  }

  public async setupMfa(): Promise<CentralMfaSetupResponse> {
    return this.request<CentralMfaSetupResponse>('/v1/central/auth/mfa/setup', {
      method: 'POST',
      authRequired: true,
    });
  }

  public async enableMfa(totpCode: string): Promise<CentralMfaEnableResponse> {
    return this.request<CentralMfaEnableResponse>('/v1/central/auth/mfa/enable', {
      method: 'POST',
      authRequired: true,
      body: { totpCode },
    });
  }

  public async logout(): Promise<void> {
    try {
      if (this.tokens) {
        await this.request<{ loggedOut: boolean }>('/v1/central/auth/logout', {
          method: 'POST',
          authRequired: true,
          skipRefreshRetry: true,
        });
      }
    } finally {
      this.clearSessionTokens();
    }
  }

  public async getExecutiveOverview(params: {
    trendDays?: number;
    activityLimit?: number;
    activityOffset?: number;
  } = {}): Promise<ExecutiveOverviewData> {
    const query = new URLSearchParams();
    if (params.trendDays !== undefined) query.set('trendDays', String(params.trendDays));
    if (params.activityLimit !== undefined) query.set('activityLimit', String(params.activityLimit));
    if (params.activityOffset !== undefined) query.set('activityOffset', String(params.activityOffset));
    const qs = query.toString();
    return this.request<ExecutiveOverviewData>(`/v1/central/overview${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async getInstallationAnalytics(params: {
    trendDays?: number;
  } = {}): Promise<InstallationAnalyticsData> {
    const query = new URLSearchParams();
    if (params.trendDays !== undefined) query.set('trendDays', String(params.trendDays));
    const qs = query.toString();
    return this.request<InstallationAnalyticsData>(
      `/v1/central/installations/analytics${qs ? `?${qs}` : ''}`,
      { method: 'GET', authRequired: true }
    );
  }

  public async listInstallations(params: {
    search?: string;
    applicationKey?: string;
    platform?: string;
    appVersion?: string;
    releaseTrack?: string;
    environment?: string;
    status?: string;
    sortBy?: string;
    sortOrder?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<CentralInstallationListResponse> {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') query.set(k, String(v));
    }
    const qs = query.toString();
    return this.request<CentralInstallationListResponse>(
      `/v1/central/installations${qs ? `?${qs}` : ''}`,
      { method: 'GET', authRequired: true }
    );
  }

  public async getInstallationDetail(id: string): Promise<CentralInstallationDetailResponse> {
    return this.request<CentralInstallationDetailResponse>(`/v1/central/installations/${id}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async listDevices(params: {
    search?: string;
    applicationKey?: string;
    platform?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<CentralDeviceListResponse> {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') query.set(k, String(v));
    }
    const qs = query.toString();
    return this.request<CentralDeviceListResponse>(
      `/v1/central/devices${qs ? `?${qs}` : ''}`,
      { method: 'GET', authRequired: true }
    );
  }

  public async getDeviceDetail(id: string): Promise<CentralDeviceDetailResponse> {
    return this.request<CentralDeviceDetailResponse>(`/v1/central/devices/${id}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async listOwners(params: {
    search?: string;
    accountStatus?: string;
    sortBy?: string;
    sortOrder?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<CentralOwnerListResponse> {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') query.set(k, String(v));
    }
    const qs = query.toString();
    return this.request<CentralOwnerListResponse>(`/v1/central/owners${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async getOwnerDetail(id: string): Promise<CentralOwnerDetailResponse> {
    return this.request<CentralOwnerDetailResponse>(`/v1/central/owners/${id}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async listGyms(params: {
    search?: string;
    status?: string;
    applicationKey?: string;
    sortBy?: string;
    sortOrder?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<CentralGymListResponse> {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') query.set(k, String(v));
    }
    const qs = query.toString();
    return this.request<CentralGymListResponse>(`/v1/central/gyms${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async getGymDetail(id: string): Promise<CentralGymDetailResponse> {
    return this.request<CentralGymDetailResponse>(`/v1/central/gyms/${id}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async getConsentSummary(): Promise<CentralConsentSummaryResponse> {
    return this.request<CentralConsentSummaryResponse>('/v1/central/consents/summary', {
      method: 'GET',
      authRequired: true,
    });
  }

  public async listConsents(params: {
    search?: string;
    purpose?: string;
    status?: string;
    collectionSource?: string;
    gymId?: string;
    fromDate?: string;
    toDate?: string;
    requiresAttention?: boolean;
    sortBy?: string;
    sortOrder?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<CentralConsentListResponse> {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && v !== false) query.set(k, String(v));
    }
    const qs = query.toString();
    return this.request<CentralConsentListResponse>(`/v1/central/consents${qs ? `?${qs}` : ''}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async getConsentDetail(id: string): Promise<CentralConsentDetailResponse> {
    return this.request<CentralConsentDetailResponse>(`/v1/central/consents/${id}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  // --- Marketplace Governance -----------------------------------------------

  public async getMarketplaceOverview(): Promise<any> {
    return this.request<any>('/v1/central/marketplace/overview', {
      method: 'GET',
      authRequired: true,
    });
  }

  public async listMarketplaceSellers(status?: string): Promise<{ sellers: any[] }> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ sellers: any[] }>(`/v1/central/marketplace/sellers${qs}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async getSignedMarketplaceKycUrl(kycId: string): Promise<{ signedUrl: string; expiresInSeconds: number }> {
    return this.request<{ signedUrl: string; expiresInSeconds: number }>(
      `/v1/central/marketplace/kyc/${encodeURIComponent(kycId)}/signed-url`,
      {
        method: 'GET',
        authRequired: true,
      }
    );
  }

  public async reviewMarketplaceSeller(
    sellerId: string,
    body: { action: 'APPROVE' | 'REJECT' | 'SUSPEND' | 'RESTORE'; reason?: string; verifiedBadge?: boolean }
  ): Promise<{ seller: any }> {
    return this.request<{ seller: any }>(`/v1/central/marketplace/sellers/${sellerId}/review`, {
      method: 'POST',
      authRequired: true,
      body,
    });
  }

  public async listMarketplaceProducts(status?: string): Promise<{ products: any[] }> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ products: any[] }>(`/v1/central/marketplace/products${qs}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async moderateMarketplaceProduct(
    productId: string,
    body: { action: 'APPROVE' | 'REJECT' | 'TAKE_DOWN'; reason?: string }
  ): Promise<{ product: any }> {
    return this.request<{ product: any }>(`/v1/central/marketplace/products/${productId}/moderate`, {
      method: 'POST',
      authRequired: true,
      body,
    });
  }

  public async listMarketplacePayments(status?: string): Promise<{ payments: any[] }> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ payments: any[] }>(`/v1/central/marketplace/payments${qs}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async verifyMarketplacePayment(
    paymentId: string,
    body: { decision: 'APPROVE' | 'REJECT'; reason?: string }
  ): Promise<any> {
    return this.request<any>(`/v1/central/marketplace/payments/${paymentId}/verify`, {
      method: 'POST',
      authRequired: true,
      body,
    });
  }

  public async listMarketplaceReturnsDisputes(): Promise<{ returns: any[]; disputes: any[] }> {
    return this.request<{ returns: any[]; disputes: any[] }>('/v1/central/marketplace/returns-disputes', {
      method: 'GET',
      authRequired: true,
    });
  }

  public async reviewMarketplaceReturn(
    returnId: string,
    body: { action: 'APPROVE' | 'REJECT' | 'MARK_REFUNDED'; notes?: string; refundUtr?: string }
  ): Promise<any> {
    return this.request<any>(`/v1/central/marketplace/returns/${returnId}/review`, {
      method: 'POST',
      authRequired: true,
      body,
    });
  }

  public async resolveMarketplaceDispute(
    disputeId: string,
    body: { status: 'UNDER_REVIEW' | 'RESOLVED_BUYER' | 'RESOLVED_SELLER' | 'CLOSED'; notes: string }
  ): Promise<any> {
    return this.request<any>(`/v1/central/marketplace/disputes/${disputeId}/resolve`, {
      method: 'POST',
      authRequired: true,
      body,
    });
  }

  public async listMarketplacePayouts(status?: string): Promise<{ payouts: any[] }> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ payouts: any[] }>(`/v1/central/marketplace/payouts${qs}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async settleMarketplacePayout(
    payoutId: string,
    body: { settlementMode: 'UPI' | 'IMPS' | 'NEFT'; settlementUtr: string }
  ): Promise<any> {
    return this.request<any>(`/v1/central/marketplace/payouts/${payoutId}/settle`, {
      method: 'POST',
      authRequired: true,
      body,
    });
  }

  public async getMarketplaceConfig(): Promise<any> {
    return this.request<any>('/v1/central/marketplace/config', {
      method: 'GET',
      authRequired: true,
    });
  }

  public async updateMarketplaceFlags(body: Record<string, unknown>): Promise<any> {
    return this.request<any>('/v1/central/marketplace/config/flags', {
      method: 'PATCH',
      authRequired: true,
      body,
    });
  }

  public async updateMarketplaceCommission(body: {
    defaultCommissionBps?: number;
    holdDays?: number;
    enforceTcs?: boolean;
  }): Promise<any> {
    return this.request<any>('/v1/central/marketplace/config/commission', {
      method: 'PATCH',
      authRequired: true,
      body,
    });
  }

  public async upsertCompanyBankAccount(body: {
    id?: string;
    label: string;
    beneficiaryName: string;
    upiVpa: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    isPrimary?: boolean;
  }): Promise<any> {
    return this.request<any>('/v1/central/marketplace/config/company-accounts', {
      method: 'POST',
      authRequired: true,
      body,
    });
  }

  public async updateMarketplaceAdRateCard(
    id: string,
    body: { unitPriceMinor: number; minBudgetMinor: number }
  ): Promise<any> {
    return this.request<any>(`/v1/central/marketplace/config/ad-rate-cards/${id}`, {
      method: 'PATCH',
      authRequired: true,
      body,
    });
  }

  // Central Shop & Product Studio (Team Upload, Inventory & Sales Analytics)
  public async getShopAdminAnalytics(filters?: {
    search?: string;
    category?: string;
    status?: string;
    sellerId?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<any> {
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.category && filters.category !== 'ALL') params.set('category', filters.category);
    if (filters?.status && filters.status !== 'ALL') params.set('status', filters.status);
    if (filters?.sellerId && filters.sellerId !== 'ALL') params.set('sellerId', filters.sellerId);
    if (filters?.sortBy) params.set('sortBy', filters.sortBy);
    if (filters?.sortOrder) params.set('sortOrder', filters.sortOrder);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.request<any>(`/v1/central/marketplace/shop-admin/analytics${qs}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async createShopAdminProduct(body: Record<string, unknown>): Promise<{ product: any }> {
    return this.request<{ product: any }>('/v1/central/marketplace/shop-admin/products', {
      method: 'POST',
      authRequired: true,
      body,
    });
  }

  public async updateShopAdminProduct(
    productId: string,
    body: Record<string, unknown>
  ): Promise<{ product: any }> {
    return this.request<{ product: any }>(
      `/v1/central/marketplace/shop-admin/products/${encodeURIComponent(productId)}`,
      {
        method: 'PATCH',
        authRequired: true,
        body,
      }
    );
  }

  public async adjustShopAdminVariantStock(
    variantId: string,
    body: { stockQty?: number; delta?: number }
  ): Promise<{ variant: any }> {
    return this.request<{ variant: any }>(
      `/v1/central/marketplace/shop-admin/variants/${encodeURIComponent(variantId)}/stock`,
      {
        method: 'PATCH',
        authRequired: true,
        body,
      }
    );
  }

  public async deleteShopAdminProduct(
    productId: string
  ): Promise<{ action: 'DELETED' | 'TAKEN_DOWN'; product?: any; productId?: string }> {
    return this.request<{ action: 'DELETED' | 'TAKEN_DOWN'; product?: any; productId?: string }>(
      `/v1/central/marketplace/shop-admin/products/${encodeURIComponent(productId)}`,
      {
        method: 'DELETE',
        authRequired: true,
      }
    );
  }

  public async uploadShopAdminProductImage(
    file: File
  ): Promise<{ assetId: string; publicUrl: string }> {
    const init = await this.request<{ assetId: string }>(
      '/v1/central/marketplace/shop-admin/media/init',
      {
        method: 'POST',
        authRequired: true,
        body: {
          originalName: file.name,
          mimeType: file.type || 'image/jpeg',
          fileSizeBytes: file.size,
        },
      }
    );

    const headers: Record<string, string> = {
      'Content-Type': file.type || 'application/octet-stream',
    };
    if (this.tokens?.accessToken) {
      headers.Authorization = `Bearer ${this.tokens.accessToken}`;
    }
    if (this.tokens?.csrfToken) {
      headers['x-central-csrf-token'] = this.tokens.csrfToken;
    }

    const res = await this.fetchImpl(
      `${this.baseUrl}/v1/central/marketplace/shop-admin/media/${encodeURIComponent(init.assetId)}/upload`,
      {
        method: 'PUT',
        cache: 'no-store',
        credentials: 'include',
        headers,
        body: file,
      }
    );

    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as CentralApiErrorPayload | null;
      throw new CentralApiError(
        errBody?.error?.message || `Failed to upload image (${res.status})`,
        res.status,
        errBody?.error?.domain || 'CENTRAL_MEDIA_ERROR'
      );
    }

    return {
      assetId: init.assetId,
      publicUrl: `/v1/media/marketplace/public/${init.assetId}`,
    };
  }

  // GymDeck Logistics Gateway (GLG)
  public async getLogisticsOverview(): Promise<any> {
    return this.request<any>('/v1/central/logistics/overview', {
      method: 'GET',
      authRequired: true,
    });
  }

  public async testLogisticsProviderHealth(providerKey: string = 'SHIPROCKET'): Promise<any> {
    return this.request<any>(
      `/v1/central/logistics/providers/${encodeURIComponent(providerKey)}/health-check`,
      {
        method: 'POST',
        authRequired: true,
        body: {},
      }
    );
  }

  public async listProviderPickupLocations(
    providerKey: string = 'SHIPROCKET'
  ): Promise<{ locations: any[] }> {
    return this.request<{ locations: any[] }>(
      `/v1/central/logistics/providers/${encodeURIComponent(providerKey)}/pickup-locations`,
      {
        method: 'GET',
        authRequired: true,
      }
    );
  }

  public async checkLogisticsServiceability(body: {
    providerKey?: string;
    pickupPincode: string;
    deliveryPincode: string;
    weightGrams: number;
    lengthCm?: number;
    breadthCm?: number;
    heightCm?: number;
    isCod: boolean;
    orderSubtotalMinor?: number;
    strategy?: 'LOWEST_COST' | 'FASTEST' | 'BALANCED' | 'MANUAL';
  }): Promise<any> {
    return this.request<any>('/v1/central/logistics/serviceability', {
      method: 'POST',
      authRequired: true,
      body,
    });
  }

  public async listLogisticsShipments(filters?: {
    search?: string;
    status?: string;
  }): Promise<{ shipments: any[] }> {
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.status && filters.status !== 'ALL') params.set('status', filters.status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.request<{ shipments: any[] }>(`/v1/central/logistics/shipments${qs}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async getLogisticsShipmentDetail(shipmentId: string): Promise<any> {
    return this.request<any>(
      `/v1/central/logistics/shipments/${encodeURIComponent(shipmentId)}`,
      {
        method: 'GET',
        authRequired: true,
      }
    );
  }

  public async scheduleLogisticsPickup(shipmentId: string): Promise<any> {
    return this.request<any>(
      `/v1/central/logistics/shipments/${encodeURIComponent(shipmentId)}/pickup`,
      {
        method: 'POST',
        authRequired: true,
        body: {},
      }
    );
  }

  public async listCodTransactions(status?: string): Promise<{ transactions: any[] }> {
    const qs = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ transactions: any[] }>(`/v1/central/logistics/cod${qs}`, {
      method: 'GET',
      authRequired: true,
    });
  }

  public async reconcileCodTransaction(
    codId: string,
    body: {
      remittedMinor: number;
      providerFeeMinor?: number;
      remittanceRef: string;
      notes?: string;
    }
  ): Promise<any> {
    return this.request<any>(
      `/v1/central/logistics/cod/${encodeURIComponent(codId)}/reconcile`,
      {
        method: 'POST',
        authRequired: true,
        body,
      }
    );
  }

  public async listLogisticsNdr(): Promise<{ ndr: any[] }> {
    return this.request<{ ndr: any[] }>('/v1/central/logistics/ndr', {
      method: 'GET',
      authRequired: true,
    });
  }

  public async listLogisticsRto(): Promise<{ rto: any[] }> {
    return this.request<{ rto: any[] }>('/v1/central/logistics/rto', {
      method: 'GET',
      authRequired: true,
    });
  }

  public async listShippingPolicies(): Promise<{ policies: any[] }> {
    return this.request<{ policies: any[] }>('/v1/central/logistics/policies', {
      method: 'GET',
      authRequired: true,
    });
  }

  // YouPI-PG Payment Gateway Control
  public async getYoupiOverview(): Promise<any> {
    return this.request<any>('/v1/central/youpi/overview', {
      method: 'GET',
      authRequired: true,
    });
  }

  public async testYoupiHealth(): Promise<any> {
    return this.request<any>('/v1/central/youpi/health-check', {
      method: 'POST',
      authRequired: true,
      body: {},
    });
  }
}

export const centralApi = new CentralApiClient();

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  ImageIcon,
  PackageCheck,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Store,
  Wallet,
  XCircle,
} from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';

type TabKey =
  | 'overview'
  | 'sellers'
  | 'moderation'
  | 'payments'
  | 'payouts'
  | 'disputes'
  | 'config';

function formatInr(minor: number | undefined | null): string {
  const n = Number(minor || 0) / 100;
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const MarketplaceGovernancePage: React.FC = () => {
  const [tab, setTab] = useState<TabKey>('overview');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [overview, setOverview] = useState<any>(null);
  const [sellers, setSellers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [returnsList, setReturnsList] = useState<any[]>([]);
  const [disputesList, setDisputesList] = useState<any[]>([]);
  const [configData, setConfigData] = useState<any>(null);
  const [liveConnected, setLiveConnected] = useState<boolean>(false);
  const [productStatusFilter, setProductStatusFilter] = useState<
    'ALL' | 'PENDING_REVIEW' | 'LIVE' | 'REJECTED' | 'DRAFT'
  >('ALL');
  const [productSearch, setProductSearch] = useState<string>('');

  // Action modal / prompt state
  const [reasonInputs, setReasonInputs] = useState<Record<string, string>>({});
  const [utrInputs, setUtrInputs] = useState<Record<string, string>>({});
  const [upiForm, setUpiForm] = useState({
    label: 'GymDeck Primary Marketplace UPI',
    beneficiaryName: 'GymDeck Commerce Pvt Ltd',
    upiVpa: 'gymdeck.marketplace@icici',
    bankName: 'ICICI Bank',
    accountNumber: '',
    ifscCode: '',
  });
  const [commissionForm, setCommissionForm] = useState({
    defaultCommissionBps: 1000,
    holdDays: 7,
    enforceTcs: false,
  });

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const [ov, sel, prod, pay, pOut, rd, cfg] = await Promise.all([
        centralApi.getMarketplaceOverview(),
        centralApi.listMarketplaceSellers(),
        centralApi.listMarketplaceProducts(),
        centralApi.listMarketplacePayments(),
        centralApi.listMarketplacePayouts(),
        centralApi.listMarketplaceReturnsDisputes(),
        centralApi.getMarketplaceConfig(),
      ]);
      setOverview(ov);
      setSellers(sel.sellers || []);
      setProducts(prod.products || []);
      setPayments(pay.payments || []);
      setPayouts(pOut.payouts || []);
      setReturnsList(rd.returns || []);
      setDisputesList(rd.disputes || []);
      setConfigData(cfg);

      if (cfg?.companyAccounts?.[0]) {
        const primary = cfg.companyAccounts[0];
        setUpiForm((prev) => ({
          ...prev,
          label: primary.label || prev.label,
          beneficiaryName: primary.beneficiaryName || prev.beneficiaryName,
          upiVpa: primary.upiVpa || prev.upiVpa,
          bankName: primary.bankName || '',
          ifscCode: primary.ifscCode || '',
        }));
      }
      if (cfg?.commissionRule) {
        setCommissionForm({
          defaultCommissionBps: cfg.commissionRule.defaultCommissionBps,
          holdDays: cfg.commissionRule.holdDays,
          enforceTcs: cfg.commissionRule.enforceTcs,
        });
      }
    } catch (err) {
      if (!silent) {
        setError(err instanceof CentralApiError ? err.message : 'Failed to load marketplace data.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadData();
    const timer = window.setInterval(() => {
      void loadData(true);
    }, liveConnected ? 30000 : 8000);
    return () => window.clearInterval(timer);
  }, [loadData, liveConnected]);

  useEffect(() => {
    const token = centralApi.getAccessToken();
    if (!token) return;

    let disposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;

    const connect = () => {
      if (disposed) return;
      const latestToken = centralApi.getAccessToken();
      if (!latestToken) return;

      ws = new WebSocket(centralApi.getWebSocketUrl('/v1/marketplace/events'));
      ws.onopen = () => {
        if (disposed || !ws) return;
        ws.send(JSON.stringify({ type: 'AUTH', token: latestToken, clientType: 'CENTRAL' }));
        pingTimer = window.setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'PING' }));
          }
        }, 25000);
      };
      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data || ''));
          if (parsed?.type === 'CONNECTED') {
            setLiveConnected(true);
            return;
          }
          if (parsed?.type === 'MARKETPLACE_EVENT') {
            void loadData(true);
          }
        } catch {
          // Ignore malformed WS message
        }
      };
      ws.onclose = () => {
        setLiveConnected(false);
        if (pingTimer) window.clearInterval(pingTimer);
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      };
      ws.onerror = () => {
        setLiveConnected(false);
      };
    };

    connect();

    return () => {
      disposed = true;
      setLiveConnected(false);
      if (pingTimer) window.clearInterval(pingTimer);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      try {
        ws?.close();
      } catch {
        // Ignore
      }
    };
  }, [loadData]);

  const moderationCounts = useMemo(() => {
    return {
      ALL: products.length,
      PENDING_REVIEW: products.filter((p) => p.status === 'PENDING_REVIEW').length,
      LIVE: products.filter((p) => p.status === 'LIVE' || p.status === 'OUT_OF_STOCK').length,
      REJECTED: products.filter((p) => p.status === 'REJECTED' || p.status === 'TAKEN_DOWN').length,
      DRAFT: products.filter((p) => p.status === 'DRAFT').length,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      if (productStatusFilter === 'PENDING_REVIEW' && p.status !== 'PENDING_REVIEW') return false;
      if (productStatusFilter === 'LIVE' && p.status !== 'LIVE' && p.status !== 'OUT_OF_STOCK') return false;
      if (productStatusFilter === 'REJECTED' && p.status !== 'REJECTED' && p.status !== 'TAKEN_DOWN') return false;
      if (productStatusFilter === 'DRAFT' && p.status !== 'DRAFT') return false;
      if (q) {
        const hay = `${p.title || ''} ${p.brand || ''} ${p.sellerName || ''} ${p.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (a.status === 'PENDING_REVIEW' && b.status !== 'PENDING_REVIEW') return -1;
      if (b.status === 'PENDING_REVIEW' && a.status !== 'PENDING_REVIEW') return 1;
      return 0;
    });
  }, [products, productStatusFilter, productSearch]);

  const handleAction = async (label: string, fn: () => Promise<unknown>) => {
    setError(null);
    setStatusBanner(null);
    try {
      await fn();
      setStatusBanner(label);
      await loadData();
    } catch (err) {
      setError(err instanceof CentralApiError ? err.message : 'Operation failed.');
    }
  };

  const handleOpenKycDoc = async (kycId: string, fallbackUrl?: string) => {
    setError(null);
    if (fallbackUrl && fallbackUrl.includes('test.gymdeck.local')) {
      setStatusBanner('This seller used the test bypass placeholder document (no physical file uploaded).');
      return;
    }
    try {
      const data = await centralApi.getSignedMarketplaceKycUrl(kycId);
      const resolvedSigned = centralApi.resolveAssetUrl(data?.signedUrl);
      if (resolvedSigned) {
        if (resolvedSigned.includes('test.gymdeck.local')) {
          setStatusBanner('This seller used the test bypass placeholder document (no physical file uploaded).');
          return;
        }
        window.open(resolvedSigned, '_blank', 'noopener,noreferrer');
        return;
      }
      const resolvedFallback = centralApi.resolveAssetUrl(fallbackUrl);
      if (resolvedFallback) {
        window.open(resolvedFallback, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      const resolvedFallback = centralApi.resolveAssetUrl(fallbackUrl);
      if (resolvedFallback) {
        window.open(resolvedFallback, '_blank', 'noopener,noreferrer');
        return;
      }
      setError(err instanceof CentralApiError ? err.message : 'Unable to open KYC document.');
    }
  };

  const tabs: Array<{ key: TabKey; label: string; badge?: number; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'overview', label: 'Overview & Funnel', icon: Store },
    {
      key: 'sellers',
      label: 'Seller KYC',
      badge: overview?.queues?.sellersPendingReview || 0,
      icon: CheckCircle2,
    },
    {
      key: 'moderation',
      label: 'Catalog Moderation',
      badge: overview?.queues?.productsPendingModeration || 0,
      icon: PackageCheck,
    },
    {
      key: 'payments',
      label: 'Company UPI Verify',
      badge: overview?.queues?.paymentsAwaitingVerification || 0,
      icon: CreditCard,
    },
    {
      key: 'payouts',
      label: 'Payouts (7d Hold)',
      badge: overview?.queues?.eligiblePayoutsCount || 0,
      icon: Wallet,
    },
    {
      key: 'disputes',
      label: 'Returns & Disputes',
      badge: (overview?.queues?.openReturns || 0) + (overview?.queues?.openDisputes || 0),
      icon: ShieldAlert,
    },
    { key: 'config', label: 'Flags, UPI & Ad Rates', icon: Settings },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-lg border border-central-border bg-central-surface p-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-central-accent text-white shadow-sm'
                    : 'text-central-ink-muted hover:bg-black/5 hover:text-central-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                {t.badge !== undefined && t.badge > 0 ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-amber-500/15 text-amber-600'
                    }`}
                  >
                    {t.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => loadData(false)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-central-border bg-central-surface px-3 py-1.5 text-xs font-semibold text-central-ink hover:bg-black/5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {statusBanner ? (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {statusBanner}
        </div>
      ) : null}

      {tab === 'overview' && overview ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-central-border bg-central-surface p-4">
              <div className="text-xs font-medium text-central-ink-subtle">Total Marketplace GMV</div>
              <div className="mt-1 text-2xl font-bold text-central-ink">
                {formatInr(overview.financials.gmvMinor)}
              </div>
              <div className="mt-1 text-xs text-central-ink-muted">
                {overview.financials.totalOrders} verified orders
              </div>
            </div>
            <div className="rounded-xl border border-central-border bg-central-surface p-4">
              <div className="text-xs font-medium text-central-ink-subtle">Platform Commission (10%)</div>
              <div className="mt-1 text-2xl font-bold text-emerald-600">
                {formatInr(overview.financials.commissionEarnedMinor)}
              </div>
              <div className="mt-1 text-xs text-central-ink-muted">
                Ad revenue: {formatInr(overview.financials.adRevenueMinor)}
              </div>
            </div>
            <div className="rounded-xl border border-central-border bg-central-surface p-4">
              <div className="text-xs font-medium text-central-ink-subtle">In 7-Day Hold / Eligible</div>
              <div className="mt-1 text-2xl font-bold text-central-ink">
                {formatInr(overview.financials.pendingPayoutHoldMinor)}
              </div>
              <div className="mt-1 text-xs text-amber-600 font-medium">
                Eligible now: {formatInr(overview.financials.eligiblePayoutMinor)}
              </div>
            </div>
            <div className="rounded-xl border border-central-border bg-central-surface p-4">
              <div className="text-xs font-medium text-central-ink-subtle">Seller Funnel</div>
              <div className="mt-1 text-2xl font-bold text-central-ink">
                {overview.funnel.approvedSellers} / {overview.funnel.appliedSellers}
              </div>
              <div className="mt-1 text-xs text-central-ink-muted">
                Live catalog: {overview.funnel.sellersWithLiveProducts} · First sale: {overview.funnel.sellersWithFirstSale}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'sellers' ? (
        <div className="space-y-4">
          {sellers.length === 0 ? (
            <div className="rounded-xl border border-central-border bg-central-surface p-8 text-center text-sm text-central-ink-muted">
              No seller onboarding applications yet.
            </div>
          ) : (
            sellers.map((s) => {
              const locationStr = [s.addressLine, s.landmark, s.city, s.state, s.pincode, s.country]
                .filter(Boolean)
                .join(', ');
              const logoUrl = centralApi.resolveAssetUrl(s.storeLogoUrl);
              const bannerUrl = centralApi.resolveAssetUrl(s.storeBannerUrl);
              const prefs = (s.fulfilmentPrefs && typeof s.fulfilmentPrefs === 'object' ? s.fulfilmentPrefs : {}) as Record<string, any>;
              const sig = s.signature && typeof s.signature === 'object' ? s.signature : null;
              const statusTone =
                s.status === 'APPROVED'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : s.status === 'UNDER_REVIEW'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : s.status === 'REJECTED' || s.status === 'SUSPENDED'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200';
              return (
                <div
                  key={s.id}
                  className="overflow-hidden rounded-xl border border-central-border bg-central-surface shadow-sm"
                >
                  {/* Optional Store Banner Strip */}
                  {bannerUrl ? (
                    <a
                      href={bannerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block h-24 w-full overflow-hidden border-b border-central-border bg-slate-100"
                      title="Open Store Banner"
                    >
                      <img src={bannerUrl} alt={`${s.displayName} banner`} className="h-full w-full object-cover" />
                    </a>
                  ) : null}

                  <div className="flex flex-col gap-4 p-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex-1 space-y-3">
                      {/* Header Row with Store Logo & Badges */}
                      <div className="flex items-start gap-3">
                        {logoUrl ? (
                          <a
                            href={logoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-central-border bg-white"
                            title="Open Store Logo"
                          >
                            <img src={logoUrl} alt={`${s.displayName} logo`} className="h-full w-full object-cover" />
                          </a>
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-central-border bg-emerald-50 text-sm font-bold text-emerald-700">
                            {(s.displayName || 'S').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-bold text-central-ink">{s.displayName}</span>
                            <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${statusTone}`}>
                              {s.status}
                            </span>
                            <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                              {s.sellerType}
                            </span>
                            {s.gymName ? (
                              <span className="rounded bg-black/5 px-2 py-0.5 text-[11px] font-medium text-central-ink-muted">
                                {s.gymName} {s.gymCode ? `(${s.gymCode})` : ''}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] text-central-ink-subtle">
                            ID: {s.id} · Submitted/Updated:{' '}
                            {s.updatedAt ? new Date(s.updatedAt).toLocaleString('en-IN') : 'N/A'}
                            {s.approvedAt ? ` · Approved: ${new Date(s.approvedAt).toLocaleString('en-IN')}` : ''}
                          </div>
                        </div>
                      </div>

                      {/* Structured Grid of ALL Uploaded Seller Details */}
                      <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-central-border bg-black/[0.02] p-3 text-xs md:grid-cols-2">
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-central-ink-subtle">
                            Business &amp; Identity
                          </div>
                          <div className="mt-1 space-y-0.5 text-central-ink-muted">
                            <div>
                              <span className="font-semibold text-central-ink">Legal Name:</span> {s.businessName}
                            </div>
                            <div>
                              <span className="font-semibold text-central-ink">Entity Type:</span>{' '}
                              {s.businessType || 'N/A'} · <span className="font-semibold text-central-ink">Owner:</span>{' '}
                              {s.ownerName || 'N/A'}
                            </div>
                            <div>
                              <span className="font-semibold text-central-ink">PAN:</span>{' '}
                              {s.panNumber || s.panMasked || 'N/A'} ·{' '}
                              <span className="font-semibold text-central-ink">GSTIN:</span>{' '}
                              {s.gstin || 'Unregistered'}
                            </div>
                            <div>
                              <span className="font-semibold text-central-ink">FSSAI:</span> {s.fssaiNumber || 'N/A'}
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-central-ink-subtle">
                            Contact &amp; Location
                          </div>
                          <div className="mt-1 space-y-0.5 text-central-ink-muted">
                            <div>
                              <span className="font-semibold text-central-ink">Email:</span>{' '}
                              {s.businessEmail || s.supportEmail || 'N/A'}
                            </div>
                            <div>
                              <span className="font-semibold text-central-ink">Mobile:</span>{' '}
                              {s.registeredMobile || s.storeContactNumber || 'N/A'}
                              {s.operatingHours ? ` · Hours: ${s.operatingHours}` : ''}
                            </div>
                            <div>
                              <span className="font-semibold text-central-ink">Address:</span> {locationStr || 'N/A'}
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-central-ink-subtle">
                            GymDeck Vault (Payout Settlement)
                          </div>
                          <div className="mt-1 space-y-0.5 text-central-ink-muted">
                            <div>
                              <span className="font-semibold text-central-ink">UPI VPA:</span>{' '}
                              {s.payoutUpiVpa || s.payoutUpiVpaMasked || 'None'}
                            </div>
                            <div>
                              <span className="font-semibold text-central-ink">Bank A/C:</span>{' '}
                              {s.payoutBankAccountNumber ||
                                (s.payoutBankAccountLast4 ? `****${s.payoutBankAccountLast4}` : 'None')}
                              {s.payoutBankIfsc ? ` · IFSC: ${s.payoutBankIfsc}` : ''}
                            </div>
                            <div>
                              <span className="font-semibold text-central-ink">Beneficiary:</span>{' '}
                              {s.payoutBankBeneficiary || 'N/A'}
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-central-ink-subtle">
                            Fulfilment &amp; Operations
                          </div>
                          <div className="mt-1 space-y-0.5 text-central-ink-muted">
                            <div>
                              <span className="font-semibold text-central-ink">Courier Mode:</span>{' '}
                              {[
                                prefs.enableOwnCourier ? 'Own Courier' : null,
                                prefs.enableSelfDelivery ? 'GymDeck Courier' : null,
                              ]
                                .filter(Boolean)
                                .join(' + ') || 'Default'}
                            </div>
                            <div>
                              <span className="font-semibold text-central-ink">Est. Delivery:</span>{' '}
                              {prefs.processingTime || 'Within 5 days'}
                              {prefs.operatingDays ? ` · Days: ${prefs.operatingDays}` : ''}
                            </div>
                            {prefs.customReturnAddress ? (
                              <div>
                                <span className="font-semibold text-central-ink">Return Address:</span>{' '}
                                {prefs.customReturnAddress}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {s.storeDescription ? (
                        <div className="text-xs text-central-ink-muted">
                          <span className="font-semibold text-central-ink">Store Bio:</span> {s.storeDescription}
                        </div>
                      ) : null}

                      {Array.isArray(s.categories) && s.categories.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-central-ink-muted">Categories:</span>
                          {s.categories.map((cat: string) => (
                            <span
                              key={cat}
                              className="rounded-md border border-central-border bg-black/5 px-2 py-0.5 text-[10.5px] font-medium text-central-ink-muted"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {/* Uploaded KYC Docs + Digital Signature */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        {Array.isArray(s.kycDocuments) && s.kycDocuments.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold text-central-ink-muted">
                              KYC Docs ({s.kycDocuments.length}):
                            </span>
                            {s.kycDocuments.map((doc: any) => {
                              const isPlaceholder = String(doc.fileUrl || '').includes('test.gymdeck.local');
                              return (
                                <button
                                  key={doc.id}
                                  type="button"
                                  onClick={() => handleOpenKycDoc(doc.id, doc.fileUrl)}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-central-border bg-white px-2.5 py-1 text-[11px] font-semibold text-central-ink hover:bg-black/5"
                                >
                                  <FileText className="h-3 w-3 text-central-accent" />
                                  <span>{doc.docType}</span>
                                  <span className="rounded bg-black/5 px-1 py-0.2 text-[9px] text-central-ink-muted">
                                    {isPlaceholder ? 'TEST BYPASS' : doc.verifiedStatus}
                                  </span>
                                  {!isPlaceholder ? (
                                    <ExternalLink className="h-2.5 w-2.5 text-central-ink-muted" />
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-[11px] text-amber-700">No KYC documents attached yet.</div>
                        )}

                        {sig ? (
                          <div className="flex items-center gap-2 rounded-lg border border-central-border bg-white px-2.5 py-1.5">
                            <span className="text-[10px] font-bold uppercase text-central-ink-subtle">
                              Signature:
                            </span>
                            {sig.mode === 'draw' && Array.isArray(sig.paths) && sig.paths.length > 0 ? (
                              <svg width="96" height="32" viewBox="0 0 320 120" className="overflow-visible">
                                {sig.paths.map((d: string, i: number) => (
                                  <path
                                    key={i}
                                    d={d}
                                    fill="none"
                                    stroke="#0f172a"
                                    strokeWidth="4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                ))}
                              </svg>
                            ) : (
                              <span className="font-serif text-sm italic text-slate-900">
                                {sig.typedName || s.ownerName || s.displayName}
                              </span>
                            )}
                            {s.agreementsAcceptedAt ? (
                              <span className="text-[10px] text-emerald-700 font-semibold">
                                ✓ Terms Accepted
                              </span>
                            ) : null}
                          </div>
                        ) : s.agreementsAcceptedAt ? (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            ✓ Agreement Accepted ({new Date(s.agreementsAcceptedAt).toLocaleDateString('en-IN')})
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-stretch lg:min-w-[190px]">
                      <input
                        type="text"
                        placeholder="Reason (if reject/suspend)"
                        value={reasonInputs[s.id] || ''}
                        onChange={(e) => setReasonInputs({ ...reasonInputs, [s.id]: e.target.value })}
                        className="rounded-lg border border-central-border px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex flex-wrap gap-2">
                        {s.status !== 'APPROVED' && s.status !== 'SUSPENDED' ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(`Approved seller ${s.displayName}`, () =>
                                centralApi.reviewMarketplaceSeller(s.id, { action: 'APPROVE', verifiedBadge: true })
                              )
                            }
                            className="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Approve
                          </button>
                        ) : null}
                        {s.status !== 'REJECTED' && s.status !== 'SUSPENDED' ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(
                                s.status === 'APPROVED'
                                  ? `Suspended seller ${s.displayName}`
                                  : `Rejected seller ${s.displayName}`,
                                () =>
                                  centralApi.reviewMarketplaceSeller(s.id, {
                                    action: s.status === 'APPROVED' ? 'SUSPEND' : 'REJECT',
                                    reason:
                                      reasonInputs[s.id] ||
                                      (s.status === 'APPROVED'
                                        ? 'Suspended by Central Admin'
                                        : 'Incomplete KYC documentation'),
                                  })
                              )
                            }
                            className="flex-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                          >
                            {s.status === 'APPROVED' ? 'Suspend' : 'Reject'}
                          </button>
                        ) : null}
                        {s.status === 'SUSPENDED' ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(`Restored seller ${s.displayName}`, () =>
                                centralApi.reviewMarketplaceSeller(s.id, { action: 'RESTORE' })
                              )
                            }
                            className="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Restore
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {tab === 'moderation' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-central-border bg-central-surface p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: 'ALL', label: 'All Products', count: moderationCounts.ALL },
                  { key: 'PENDING_REVIEW', label: 'Pending Review', count: moderationCounts.PENDING_REVIEW },
                  { key: 'LIVE', label: 'Live on Shop', count: moderationCounts.LIVE },
                  { key: 'REJECTED', label: 'Rejected / Down', count: moderationCounts.REJECTED },
                  { key: 'DRAFT', label: 'Seller Drafts', count: moderationCounts.DRAFT },
                ] as const
              ).map((pill) => {
                const active = productStatusFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setProductStatusFilter(pill.key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-central-accent bg-central-accent text-white'
                        : 'border-central-border bg-white text-central-ink-muted hover:text-central-ink'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active
                          ? 'bg-white/20 text-white'
                          : pill.key === 'PENDING_REVIEW' && pill.count > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-black/5 text-central-ink-subtle'
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 lg:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-central-ink-subtle" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search title, brand, seller..."
                  className="w-full rounded-lg border border-central-border bg-white py-1.5 pl-8 pr-3 text-xs text-central-ink"
                />
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                  liveConnected
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${liveConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}
                />
                {liveConnected ? 'Live Sync' : 'Auto Poll'}
              </span>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-central-border bg-central-surface p-8 text-center text-sm text-central-ink-muted">
              No marketplace products match the current filter.
            </div>
          ) : (
            filteredProducts.map((p) => {
              const images: string[] = Array.isArray(p.imagesJson) ? p.imagesJson : [];
              const primaryImg = centralApi.resolveAssetUrl(images[0]);
              const statusTone =
                p.status === 'LIVE'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : p.status === 'PENDING_REVIEW'
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : p.status === 'REJECTED' || p.status === 'TAKEN_DOWN'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-slate-200 bg-slate-100 text-slate-700';

              return (
                <div
                  key={p.id}
                  className="rounded-xl border border-central-border bg-central-surface p-4 shadow-sm"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex flex-1 gap-4">
                      <div className="shrink-0 space-y-2">
                        {primaryImg ? (
                          <a
                            href={primaryImg}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block h-24 w-24 overflow-hidden rounded-xl border border-central-border bg-slate-50"
                            title="Inspect product image"
                          >
                            <img
                              src={primaryImg}
                              alt={p.title}
                              className="h-full w-full object-cover"
                            />
                          </a>
                        ) : (
                          <div className="flex h-24 w-24 items-center justify-center rounded-xl border border-dashed border-central-border bg-slate-50 text-central-ink-subtle">
                            <ImageIcon className="h-6 w-6 opacity-50" />
                          </div>
                        )}
                        {images.length > 1 ? (
                          <div className="flex gap-1">
                            {images.slice(1, 4).map((imgUrl, idx) => {
                              const resolved = centralApi.resolveAssetUrl(imgUrl);
                              if (!resolved) return null;
                              return (
                                <a
                                  key={`${p.id}-img-${idx}`}
                                  href={resolved}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block h-7 w-7 overflow-hidden rounded border border-central-border bg-slate-50"
                                >
                                  <img src={resolved} alt="" className="h-full w-full object-cover" />
                                </a>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>

                      <div className="flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-semibold text-central-ink">{p.title}</span>
                          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusTone}`}>
                            {p.status}
                          </span>
                          <span className="rounded bg-black/5 px-2 py-0.5 text-[11px] font-medium text-central-ink-subtle">
                            {p.category}
                          </span>
                        </div>

                        <div className="text-xs text-central-ink-muted">
                          Seller: <strong className="text-central-ink">{p.sellerName}</strong> ({p.sellerType} · {p.sellerStatus}) · Brand: <strong className="text-central-ink">{p.brand}</strong>
                          {p.fssaiLicense ? <> · FSSAI: <strong className="font-mono text-central-ink">{p.fssaiLicense}</strong></> : null}
                        </div>

                        {p.description ? (
                          <p className="text-xs leading-relaxed text-central-ink-muted line-clamp-2">
                            {p.description}
                          </p>
                        ) : null}

                        {p.ingredients ? (
                          <div className="text-[11px] text-central-ink-subtle">
                            <span className="font-semibold text-central-ink-muted">Ingredients:</span> {p.ingredients}
                          </div>
                        ) : null}

                        <div className="flex flex-wrap gap-1.5 text-[11px]">
                          {p.supportsGymPickup ? (
                            <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                              Gym Pickup
                            </span>
                          ) : null}
                          {p.supportsSelfDelivery ? (
                            <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                              Self Delivery
                            </span>
                          ) : null}
                          {p.supportsPlatformCourier ? (
                            <span className="rounded border border-purple-200 bg-purple-50 px-2 py-0.5 font-medium text-purple-700">
                              Platform Courier
                            </span>
                          ) : null}
                        </div>

                        {Array.isArray(p.variants) && p.variants.length > 0 ? (
                          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {p.variants.map((v: any) => (
                              <div
                                key={v.id}
                                className="flex items-center justify-between rounded-lg border border-central-border bg-black/[0.02] px-2.5 py-1.5 text-xs"
                              >
                                <div>
                                  <div className="font-semibold text-central-ink">
                                    {[v.flavour, v.sizeLabel].filter(Boolean).join(' · ') || v.sku}
                                  </div>
                                  <div className="font-mono text-[10px] text-central-ink-subtle">
                                    {v.sku}
                                    {v.batchNumber ? ` · Batch ${v.batchNumber}` : ''}
                                    {v.expiryDate ? ` · Exp ${String(v.expiryDate).slice(0, 10)}` : ''}
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="font-bold text-central-ink">
                                    {formatInr(v.priceMinor)}
                                    {v.mrpMinor > v.priceMinor ? (
                                      <span className="ml-1 text-[10px] font-normal text-central-ink-subtle line-through">
                                        {formatInr(v.mrpMinor)}
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="text-[10px] font-semibold text-central-ink-muted">
                                    Stock: {v.availableQty} avail
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : null}

                        {p.moderationReason ? (
                          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
                            Moderation Note: {p.moderationReason}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-end">
                      <input
                        type="text"
                        placeholder="Review note / rejection reason..."
                        value={reasonInputs[p.id] || ''}
                        onChange={(e) => setReasonInputs({ ...reasonInputs, [p.id]: e.target.value })}
                        className="w-56 rounded-lg border border-central-border bg-white px-2.5 py-1.5 text-xs text-central-ink"
                      />
                      <div className="flex items-center gap-2">
                        {p.status !== 'LIVE' ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(`Approved ${p.title} LIVE on Member Shop`, () =>
                                centralApi.moderateMarketplaceProduct(p.id, { action: 'APPROVE' })
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve & Publish LIVE
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() =>
                            handleAction(
                              `${p.status === 'LIVE' ? 'Took down' : 'Rejected'} product ${p.title}`,
                              () =>
                                centralApi.moderateMarketplaceProduct(p.id, {
                                  action: p.status === 'LIVE' ? 'TAKE_DOWN' : 'REJECT',
                                  reason: reasonInputs[p.id] || 'Policy or compliance review required',
                                })
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {p.status === 'LIVE' ? 'Take Down' : 'Reject'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {tab === 'payments' ? (
        <div className="space-y-3">
          {payments.length === 0 ? (
            <div className="rounded-xl border border-central-border bg-central-surface p-8 text-center text-sm text-central-ink-muted">
              No Company UPI / Bank payments recorded yet.
            </div>
          ) : (
            payments.map((pay) => (
              <div
                key={pay.id}
                className="flex flex-col gap-3 rounded-xl border border-central-border bg-central-surface p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-central-ink">
                      {formatInr(pay.amountMinor)} · {pay.paymentMethod}
                    </span>
                    <span className="rounded bg-black/5 px-2 py-0.5 text-[11px] font-semibold">
                      {pay.status}
                    </span>
                  </div>
                  <div className="text-xs text-central-ink-muted">
                    UTR: <strong className="font-mono">{pay.utrReference || 'Awaiting Buyer UTR'}</strong> ·
                    Company VPA: {pay.companyUpiVpaSnapshot || 'Counter'} · Gym: {pay.gymName || pay.gymId}
                  </div>
                </div>
                {pay.status === 'UNDER_REVIEW' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Rejection reason if invalid"
                      value={reasonInputs[pay.id] || ''}
                      onChange={(e) => setReasonInputs({ ...reasonInputs, [pay.id]: e.target.value })}
                      className="rounded-lg border border-central-border px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleAction(`Verified UTR ${pay.utrReference} and notified seller`, () =>
                          centralApi.verifyMarketplacePayment(pay.id, { decision: 'APPROVE' })
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Notify Seller
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleAction(`Rejected payment ${pay.utrReference}`, () =>
                          centralApi.verifyMarketplacePayment(pay.id, {
                            decision: 'REJECT',
                            reason: reasonInputs[pay.id] || 'UTR not credited in Company Bank statement',
                          })
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : null}

      {tab === 'payouts' ? (
        <div className="space-y-3">
          {payouts.length === 0 ? (
            <div className="rounded-xl border border-central-border bg-central-surface p-8 text-center text-sm text-central-ink-muted">
              No seller payouts queued yet.
            </div>
          ) : (
            payouts.map((po) => (
              <div
                key={po.id}
                className="flex flex-col gap-3 rounded-xl border border-central-border bg-central-surface p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-central-ink">
                      {po.sellerName} · Net Payable: {formatInr(po.netPayableMinor)}
                    </span>
                    <span className="rounded bg-black/5 px-2 py-0.5 text-[11px] font-semibold">
                      {po.status}
                    </span>
                  </div>
                  <div className="text-xs text-central-ink-muted">
                    Order: {po.orderNumber || po.orderId} · Gross: {formatInr(po.grossMinor)} · Commission (10%):{' '}
                    {formatInr(po.commissionMinor)} · Destination:{' '}
                    {po.settlementDestination?.upiVpa || po.destinationMasked || 'Not configured'}
                  </div>
                  {po.settlementUtr ? (
                    <div className="text-xs font-medium text-emerald-700">
                      Settled UTR: {po.settlementUtr} ({po.settlementMode})
                    </div>
                  ) : null}
                </div>
                {po.status === 'ELIGIBLE' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Settlement UTR (UPI/IMPS)"
                      value={utrInputs[po.id] || ''}
                      onChange={(e) => setUtrInputs({ ...utrInputs, [po.id]: e.target.value })}
                      className="rounded-lg border border-central-border px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleAction(`Settled payout to ${po.sellerName}`, () =>
                          centralApi.settleMarketplacePayout(po.id, {
                            settlementMode: 'UPI',
                            settlementUtr: utrInputs[po.id] || `SET${Date.now()}`,
                          })
                        )
                      }
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Mark Settled
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : null}

      {tab === 'disputes' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-central-border bg-central-surface p-4">
            <h3 className="text-sm font-semibold text-central-ink">Return Requests (7-Day Window)</h3>
            {returnsList.length === 0 ? (
              <div className="text-xs text-central-ink-muted">No return requests yet.</div>
            ) : (
              returnsList.map((r) => (
                <div key={r.ret.id} className="rounded-lg border border-central-border p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Order {r.orderNumber} · {r.ret.reasonCode}</span>
                    <span>{r.ret.status}</span>
                  </div>
                  <div className="text-xs text-central-ink-muted">{r.ret.description}</div>
                  {r.ret.status === 'REQUESTED' || r.ret.status === 'APPROVED' ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleAction('Marked return refunded', () =>
                            centralApi.reviewMarketplaceReturn(r.ret.id, {
                              action: 'MARK_REFUNDED',
                              refundUtr: `REF-${Date.now()}`,
                            })
                          )
                        }
                        className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Mark Refunded
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleAction('Rejected return', () =>
                            centralApi.reviewMarketplaceReturn(r.ret.id, { action: 'REJECT' })
                          )
                        }
                        className="rounded bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Reject
                      </button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-central-border bg-central-surface p-4">
            <h3 className="text-sm font-semibold text-central-ink">Open Disputes</h3>
            {disputesList.length === 0 ? (
              <div className="text-xs text-central-ink-muted">No disputes logged.</div>
            ) : (
              disputesList.map((d) => (
                <div key={d.dispute.id} className="rounded-lg border border-central-border p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{d.orderNumber} · {d.dispute.subject}</span>
                    <span>{d.dispute.status}</span>
                  </div>
                  <div className="text-xs text-central-ink-muted">{d.dispute.description}</div>
                  {d.dispute.status === 'OPEN' || d.dispute.status === 'UNDER_REVIEW' ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleAction('Resolved dispute for buyer', () =>
                            centralApi.resolveMarketplaceDispute(d.dispute.id, {
                              status: 'RESOLVED_BUYER',
                              notes: 'Resolved in favor of buyer by Central Desk',
                            })
                          )
                        }
                        className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Resolve Buyer
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleAction('Resolved dispute for seller', () =>
                            centralApi.resolveMarketplaceDispute(d.dispute.id, {
                              status: 'RESOLVED_SELLER',
                              notes: 'Resolved in favor of seller by Central Desk',
                            })
                          )
                        }
                        className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Resolve Seller
                      </button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === 'config' && configData ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-xl border border-central-border bg-central-surface p-5">
            <h3 className="text-sm font-semibold text-central-ink">Phase Rollout Feature Flags</h3>
            <div className="space-y-2.5 text-xs">
              {[
                { key: 'phaseP1Enabled', label: 'Phase 1: Own-Gym Pickup & Pay at Counter' },
                { key: 'phaseP2Enabled', label: 'Phase 2: Company UPI Checkout, UTR Verify & Self-Delivery' },
                { key: 'allowPlatformCourier', label: 'Platform Courier Aggregator (Shiprocket / Delhivery)' },
                { key: 'phaseP3Enabled', label: 'Phase 3: Cross-Gym Marketplace & External Sellers' },
                { key: 'allowExternalSuppliers', label: 'Phase 3: External Supplier App Access' },
                { key: 'allowSponsoredAds', label: 'Phase 3: Sponsored Product Cards in Member Shop' },
              ].map((flag) => {
                const enabled = Boolean(configData.featureFlags?.[flag.key]);
                return (
                  <label key={flag.key} className="flex items-center justify-between rounded-lg border border-central-border px-3 py-2">
                    <span className="font-medium text-central-ink">{flag.label}</span>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) =>
                        handleAction(`Updated ${flag.key}`, () =>
                          centralApi.updateMarketplaceFlags({ [flag.key]: e.target.checked })
                        )
                      }
                      className="h-4 w-4 accent-central-accent"
                    />
                  </label>
                );
              })}
            </div>

            <div className="border-t border-central-border pt-4 space-y-3">
              <h4 className="text-xs font-semibold text-central-ink">Commission & Return Hold</h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-central-ink-subtle">Commission (bps, 1000 = 10%)</span>
                  <input
                    type="number"
                    value={commissionForm.defaultCommissionBps}
                    onChange={(e) =>
                      setCommissionForm({ ...commissionForm, defaultCommissionBps: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-central-border px-2.5 py-1.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-central-ink-subtle">Return Hold (Days)</span>
                  <input
                    type="number"
                    value={commissionForm.holdDays}
                    onChange={(e) =>
                      setCommissionForm({ ...commissionForm, holdDays: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-central-border px-2.5 py-1.5"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleAction('Updated Commission & Return Hold rules', () =>
                    centralApi.updateMarketplaceCommission(commissionForm)
                  )
                }
                className="rounded-lg bg-central-accent px-4 py-1.5 text-xs font-semibold text-white"
              >
                Save Commission Policy
              </button>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-central-border bg-central-surface p-5">
            <h3 className="text-sm font-semibold text-central-ink">
              Company UPI & Banking Receiving Account
            </h3>
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-central-ink-subtle">Account Label</span>
                <input
                  type="text"
                  value={upiForm.label}
                  onChange={(e) => setUpiForm({ ...upiForm, label: e.target.value })}
                  className="w-full rounded-lg border border-central-border px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1">
                <span className="text-central-ink-subtle">Company Beneficiary Name</span>
                <input
                  type="text"
                  value={upiForm.beneficiaryName}
                  onChange={(e) => setUpiForm({ ...upiForm, beneficiaryName: e.target.value })}
                  className="w-full rounded-lg border border-central-border px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-central-ink-subtle">Company UPI VPA</span>
                <input
                  type="text"
                  value={upiForm.upiVpa}
                  onChange={(e) => setUpiForm({ ...upiForm, upiVpa: e.target.value })}
                  className="w-full rounded-lg border border-central-border px-2.5 py-1.5 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-central-ink-subtle">Bank Name</span>
                <input
                  type="text"
                  value={upiForm.bankName}
                  onChange={(e) => setUpiForm({ ...upiForm, bankName: e.target.value })}
                  className="w-full rounded-lg border border-central-border px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1">
                <span className="text-central-ink-subtle">IFSC Code</span>
                <input
                  type="text"
                  value={upiForm.ifscCode}
                  onChange={(e) => setUpiForm({ ...upiForm, ifscCode: e.target.value })}
                  className="w-full rounded-lg border border-central-border px-2.5 py-1.5 font-mono"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() =>
                handleAction('Updated Company Receiving UPI Account', () =>
                  centralApi.upsertCompanyBankAccount({
                    id: configData.companyAccounts?.[0]?.id,
                    ...upiForm,
                    isPrimary: true,
                  })
                )
              }
              className="rounded-lg bg-central-accent px-4 py-1.5 text-xs font-semibold text-white"
            >
              Save Company UPI Details
            </button>

            <div className="border-t border-central-border pt-4 space-y-2">
              <h4 className="text-xs font-semibold text-central-ink">
                Sponsored Ads Pricing (Flat Slot Daily/Weekly vs CPC)
              </h4>
              <div className="divide-y divide-central-border rounded-lg border border-central-border text-xs">
                {(configData.adRateCards || []).map((rc: any) => (
                  <div key={rc.id} className="flex items-center justify-between px-3 py-2">
                    <span>
                      <strong>{rc.billingModel}</strong> · {rc.scope} · {rc.slotDuration}
                    </span>
                    <span className="font-mono font-semibold">{formatInr(rc.unitPriceMinor)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

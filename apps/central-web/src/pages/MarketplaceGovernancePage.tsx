import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  PackageCheck,
  RefreshCw,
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

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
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
      setError(err instanceof CentralApiError ? err.message : 'Failed to load marketplace data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
          onClick={loadData}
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
        <div className="space-y-3">
          {sellers.length === 0 ? (
            <div className="rounded-xl border border-central-border bg-central-surface p-8 text-center text-sm text-central-ink-muted">
              No seller onboarding applications yet.
            </div>
          ) : (
            sellers.map((s) => (
              <div
                key={s.id}
                className="flex flex-col gap-3 rounded-xl border border-central-border bg-central-surface p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-central-ink">{s.displayName}</span>
                    <span className="rounded bg-black/5 px-2 py-0.5 text-[11px] font-semibold">
                      {s.status}
                    </span>
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                      {s.sellerType}
                    </span>
                  </div>
                  <div className="text-xs text-central-ink-muted">
                    Business: {s.businessName} · PAN: {s.panMasked || 'N/A'} · GSTIN:{' '}
                    {s.gstin || 'Unregistered (Optional)'} · FSSAI: {s.fssaiNumber || 'N/A'}
                  </div>
                  <div className="text-xs text-central-ink-subtle">
                    Payout UPI: {s.payoutUpiVpaMasked || 'None'} · Bank:{' '}
                    {s.payoutBankAccountLast4 ? `****${s.payoutBankAccountLast4} (${s.payoutBankIfsc})` : 'None'} ·
                    KYC Docs: {s.kycDocuments?.length || 0}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Reason (if reject/suspend)"
                    value={reasonInputs[s.id] || ''}
                    onChange={(e) => setReasonInputs({ ...reasonInputs, [s.id]: e.target.value })}
                    className="rounded-lg border border-central-border px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(`Approved seller ${s.displayName}`, () =>
                        centralApi.reviewMarketplaceSeller(s.id, { action: 'APPROVE', verifiedBadge: true })
                      )
                    }
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(`Rejected seller ${s.displayName}`, () =>
                        centralApi.reviewMarketplaceSeller(s.id, {
                          action: 'REJECT',
                          reason: reasonInputs[s.id] || 'Incomplete KYC documentation',
                        })
                      )
                    }
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {tab === 'moderation' ? (
        <div className="space-y-3">
          {products.length === 0 ? (
            <div className="rounded-xl border border-central-border bg-central-surface p-8 text-center text-sm text-central-ink-muted">
              No marketplace products submitted yet.
            </div>
          ) : (
            products.map((p) => (
              <div
                key={p.id}
                className="flex flex-col gap-3 rounded-xl border border-central-border bg-central-surface p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-central-ink">{p.title}</span>
                    <span className="rounded bg-black/5 px-2 py-0.5 text-[11px] font-semibold">
                      {p.status}
                    </span>
                    <span className="text-xs text-central-ink-subtle">
                      {p.category} · {p.sellerName}
                    </span>
                  </div>
                  <div className="text-xs text-central-ink-muted">
                    Brand: {p.brand} · FSSAI: {p.fssaiLicense || 'N/A'} · Variants: {p.variants?.length || 0}
                  </div>
                  {p.ingredients ? (
                    <div className="text-xs text-central-ink-subtle">Ingredients: {p.ingredients}</div>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Moderation note"
                    value={reasonInputs[p.id] || ''}
                    onChange={(e) => setReasonInputs({ ...reasonInputs, [p.id]: e.target.value })}
                    className="rounded-lg border border-central-border px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(`Approved product ${p.title}`, () =>
                        centralApi.moderateMarketplaceProduct(p.id, { action: 'APPROVE' })
                      )
                    }
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Approve LIVE
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleAction(`Took down product ${p.title}`, () =>
                        centralApi.moderateMarketplaceProduct(p.id, {
                          action: p.status === 'LIVE' ? 'TAKE_DOWN' : 'REJECT',
                          reason: reasonInputs[p.id] || 'Policy or compliance violation',
                        })
                      )
                    }
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    {p.status === 'LIVE' ? 'Take Down' : 'Reject'}
                  </button>
                </div>
              </div>
            ))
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

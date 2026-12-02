import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Filter,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';
import { useCentralAuth } from '../auth/AuthContext';
import {
  CentralConsentDetailResponse,
  CentralConsentPurpose,
  CentralConsentRecordItem,
  CentralConsentStatus,
  CentralConsentSummaryResponse,
  CentralConsentListResponse,
} from '../types/central';

const PURPOSE_LABELS: Record<CentralConsentPurpose, string> = {
  GYM_OPERATIONAL: 'Gym Operational',
  GYM_PROMOTIONAL: 'Gym Promotional',
  GYMDECK_PROMOTIONAL: 'GymDeck Promotional',
  MEMBER_APP_NOTIFICATIONS: 'Member App Notifications',
};

const STATUS_BADGES: Record<CentralConsentStatus, string> = {
  GRANTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DENIED: 'bg-slate-100 text-slate-700 border-slate-300',
  WITHDRAWN: 'bg-amber-50 text-amber-800 border-amber-200',
  UNKNOWN: 'bg-purple-50 text-purple-700 border-purple-200',
};

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return 'Not recorded';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export const ConsentPrivacyPage: React.FC = () => {
  const { admin } = useCentralAuth();
  const canReadRegistry = admin?.permissions.includes('central.consents.read') ?? false;

  const [summary, setSummary] = useState<CentralConsentSummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [purposeFilter, setPurposeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [requiresAttention, setRequiresAttention] = useState(false);
  const [sortBy, setSortBy] = useState('recordedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [offset, setOffset] = useState(0);
  const limit = 15;

  const [registryData, setRegistryData] = useState<CentralConsentListResponse | null>(null);
  const [registryLoading, setRegistryLoading] = useState(false);
  const [registryError, setRegistryError] = useState<string | null>(null);

  const [detail, setDetail] = useState<CentralConsentDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const data = await centralApi.getConsentSummary();
      setSummary(data);
    } catch (err) {
      setSummaryError(
        err instanceof CentralApiError ? err.message : 'Failed to load Privacy Dashboard.'
      );
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadRegistry = useCallback(async () => {
    if (!canReadRegistry) {
      setRegistryData(null);
      setRegistryLoading(false);
      return;
    }
    setRegistryLoading(true);
    setRegistryError(null);
    try {
      const data = await centralApi.listConsents({
        search: search.trim() || undefined,
        purpose: purposeFilter || undefined,
        status: statusFilter || undefined,
        collectionSource: sourceFilter || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        requiresAttention: requiresAttention || undefined,
        sortBy,
        sortOrder,
        limit,
        offset,
      });
      setRegistryData(data);
    } catch (err) {
      setRegistryError(
        err instanceof CentralApiError ? err.message : 'Failed to load Consent Registry.'
      );
    } finally {
      setRegistryLoading(false);
    }
  }, [
    canReadRegistry,
    search,
    purposeFilter,
    statusFilter,
    sourceFilter,
    fromDate,
    toDate,
    requiresAttention,
    sortBy,
    sortOrder,
    offset,
  ]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    void loadRegistry();
  }, [loadRegistry]);

  const openDetail = async (item: CentralConsentRecordItem) => {
    setDetailLoading(true);
    setDetailError(null);
    setDetail(null);
    try {
      const res = await centralApi.getConsentDetail(item.id);
      setDetail(res);
    } catch (err) {
      setDetailError(
        err instanceof CentralApiError ? err.message : 'Failed to load consent record history.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleRefreshAll = () => {
    void loadSummary();
    if (canReadRegistry) void loadRegistry();
  };

  const total = registryData?.total ?? 0;
  const pageStart = total === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + limit, total);

  return (
    <div className="space-y-6">
      {/* Read-Only & Legal Review Notice */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">
                Read-Only Consent &amp; Privacy Intelligence
              </p>
              <p className="mt-0.5 text-xs text-amber-900/90">
                Purposes are tracked independently and never inferred from one another.{' '}
                <span className="font-semibold">UNKNOWN</span> is never treated as{' '}
                <span className="font-semibold">GRANTED</span>. Central cannot override member or
                gym consent from this console.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRefreshAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#F4511E]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Privacy Dashboard Summary */}
      {summaryError && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{summaryError}</span>
        </div>
      )}

      {summaryLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Total Records
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {summary.totals.totalRecords.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">Across 4 purposes</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">
                Granted
              </p>
              <p className="mt-2 text-2xl font-bold text-emerald-700">
                {summary.totals.granted.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">Explicitly recorded</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-600">Denied</p>
              <p className="mt-2 text-2xl font-bold text-slate-800">
                {summary.totals.denied.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">Explicit opt-out</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-amber-700">
                Withdrawn
              </p>
              <p className="mt-2 text-2xl font-bold text-amber-700">
                {summary.totals.withdrawn.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">Revoked after grant</p>
            </div>
            <div className="rounded-xl border border-purple-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-purple-700">
                Unknown
              </p>
              <p className="mt-2 text-2xl font-bold text-purple-700">
                {summary.totals.unknown.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">Never treated as granted</p>
            </div>
          </div>

          {/* Purpose-wise Breakdown & Attention Strip */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Purpose-Wise Consent Breakdown
                  </h2>
                  <p className="text-xs text-slate-500">
                    Each purpose is evaluated independently from actual recorded rows.
                  </p>
                </div>
                <ShieldCheck className="h-4 w-4 text-[#F4511E]" />
              </div>

              <div className="mt-4 space-y-4">
                {summary.byPurpose.map((p) => {
                  const denom = p.total > 0 ? p.total : 1;
                  const grantedPct = Math.round((p.granted / denom) * 100);
                  const withdrawnPct = Math.round((p.withdrawn / denom) * 100);
                  const deniedPct = Math.round((p.denied / denom) * 100);
                  const unknownPct = Math.max(0, 100 - grantedPct - withdrawnPct - deniedPct);

                  return (
                    <div key={p.purpose} className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{p.label}</p>
                          <p className="text-xs text-slate-500">{p.description}</p>
                        </div>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 border border-slate-200">
                          {p.total} records
                        </span>
                      </div>

                      <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        {p.total > 0 && (
                          <>
                            <div
                              style={{ width: `${grantedPct}%` }}
                              className="bg-emerald-500"
                              title={`Granted: ${p.granted}`}
                            />
                            <div
                              style={{ width: `${withdrawnPct}%` }}
                              className="bg-amber-500"
                              title={`Withdrawn: ${p.withdrawn}`}
                            />
                            <div
                              style={{ width: `${deniedPct}%` }}
                              className="bg-slate-500"
                              title={`Denied: ${p.denied}`}
                            />
                            <div
                              style={{ width: `${unknownPct}%` }}
                              className="bg-purple-500"
                              title={`Unknown: ${p.unknown}`}
                            />
                          </>
                        )}
                      </div>

                      <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
                        <span className="font-medium text-emerald-700">Granted: {p.granted}</span>
                        <span className="font-medium text-amber-700">Withdrawn: {p.withdrawn}</span>
                        <span className="font-medium text-slate-700">Denied: {p.denied}</span>
                        <span className="font-medium text-purple-700">Unknown: {p.unknown}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Records Requiring Attention</h2>
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                </div>
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-purple-50 px-3 py-2">
                    <dt className="font-medium text-purple-900">UNKNOWN status</dt>
                    <dd className="font-bold text-purple-900">
                      {summary.attentionCounts.unknownCount}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2">
                    <dt className="font-medium text-amber-900">WITHDRAWN status</dt>
                    <dd className="font-bold text-amber-900">
                      {summary.attentionCounts.withdrawnCount}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2">
                    <dt className="font-medium text-slate-800">Missing policy version</dt>
                    <dd className="font-bold text-slate-900">
                      {summary.attentionCounts.missingPolicyVersionCount}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-rose-50 px-3 py-2">
                    <dt className="font-medium text-rose-900">Pending deletion requests</dt>
                    <dd className="font-bold text-rose-900">
                      {summary.attentionCounts.pendingDeletionCount}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Legal Review Flags</h2>
                  <FileText className="h-4 w-4 text-slate-500" />
                </div>
                <ul className="mt-3 space-y-2.5 text-xs text-slate-600">
                  {summary.legalReviewFlags.map((flag) => (
                    <li key={flag.area} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                      <p className="font-semibold text-slate-800">{flag.area}</p>
                      <p className="mt-0.5 leading-relaxed">{flag.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </>
      ) : null}

      {/* Member-Level Consent Registry (gated on central.consents.read) */}
      {!canReadRegistry ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Lock className="h-4 w-4 text-slate-500" />
            Aggregated View Only
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Your role is restricted to aggregated privacy statistics. Member-level consent records
            and history require <code className="font-mono">central.consents.read</code>.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Filters */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  aria-label="Search consent records"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setOffset(0);
                  }}
                  placeholder="Search member ref, gym, policy version, evidence..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#F4511E] focus:outline-none focus:ring-2 focus:ring-[#F4511E]/20"
                />
              </div>

              <select
                aria-label="Filter by consent purpose"
                value={purposeFilter}
                onChange={(e) => {
                  setPurposeFilter(e.target.value);
                  setOffset(0);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#F4511E] focus:outline-none focus:ring-2 focus:ring-[#F4511E]/20"
              >
                <option value="">All purposes</option>
                <option value="GYM_OPERATIONAL">Gym Operational</option>
                <option value="GYM_PROMOTIONAL">Gym Promotional</option>
                <option value="GYMDECK_PROMOTIONAL">GymDeck Promotional</option>
                <option value="MEMBER_APP_NOTIFICATIONS">Member App Notifications</option>
              </select>

              <select
                aria-label="Filter by consent status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setOffset(0);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#F4511E] focus:outline-none focus:ring-2 focus:ring-[#F4511E]/20"
              >
                <option value="">All statuses</option>
                <option value="GRANTED">GRANTED</option>
                <option value="DENIED">DENIED</option>
                <option value="WITHDRAWN">WITHDRAWN</option>
                <option value="UNKNOWN">UNKNOWN</option>
              </select>

              <select
                aria-label="Filter by collection source"
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value);
                  setOffset(0);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#F4511E] focus:outline-none focus:ring-2 focus:ring-[#F4511E]/20"
              >
                <option value="">All sources</option>
                {(summary?.bySource ?? []).map((src) => (
                  <option key={src.collectionSource} value={src.collectionSource}>
                    {src.collectionSource} ({src.count})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setRequiresAttention((prev) => !prev);
                  setOffset(0);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#F4511E] ${
                  requiresAttention
                    ? 'border-[#F4511E] bg-[#F4511E] text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                Attention Only
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <label className="flex items-center gap-1.5">
                <span>From</span>
                <input
                  type="date"
                  aria-label="Filter from date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setOffset(0);
                  }}
                  className="rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-[#F4511E] focus:outline-none"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span>To</span>
                <input
                  type="date"
                  aria-label="Filter to date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setOffset(0);
                  }}
                  className="rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-[#F4511E] focus:outline-none"
                />
              </label>
              <label className="ml-auto flex items-center gap-1.5">
                <span>Sort</span>
                <select
                  aria-label="Sort consent records"
                  value={`${sortBy}:${sortOrder}`}
                  onChange={(e) => {
                    const [by, ord] = e.target.value.split(':');
                    setSortBy(by ?? 'recordedAt');
                    setSortOrder((ord as 'asc' | 'desc') ?? 'desc');
                    setOffset(0);
                  }}
                  className="rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-[#F4511E] focus:outline-none"
                >
                  <option value="recordedAt:desc">Newest recorded</option>
                  <option value="updatedAt:desc">Recently updated</option>
                  <option value="withdrawnAt:desc">Recently withdrawn</option>
                  <option value="purpose:asc">Purpose (A-Z)</option>
                  <option value="status:asc">Status (A-Z)</option>
                </select>
              </label>
            </div>
          </div>

          {registryError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{registryError}</span>
            </div>
          )}

          {/* Registry Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Subject Ref</th>
                    <th className="px-4 py-3">Purpose</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Source &amp; Policy</th>
                    <th className="px-4 py-3">Gym</th>
                    <th className="px-4 py-3">Updated</th>
                    <th className="px-4 py-3 text-right">History</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registryLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                        Loading consent records...
                      </td>
                    </tr>
                  ) : (registryData?.items.length ?? 0) === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                        No consent records match the active filters.
                      </td>
                    </tr>
                  ) : (
                    registryData!.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs font-semibold text-slate-900">
                            {item.memberRef?.externalMemberId ?? item.owner?.fullName ?? item.id.slice(0, 8)}
                          </div>
                          <div className="text-[11px] text-slate-500">{item.subjectType}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs font-semibold text-slate-800">
                            {PURPOSE_LABELS[item.purpose]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              STATUS_BADGES[item.status]
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <div className="font-medium">{item.collectionSource}</div>
                          <div className="text-slate-500">
                            {item.policyVersion ? `Policy ${item.policyVersion}` : 'No policy version'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {item.gym ? (
                            <>
                              <div className="font-medium text-slate-900">{item.gym.gymName}</div>
                              <div className="text-slate-500">{item.gym.externalGymId}</div>
                            </>
                          ) : (
                            <span className="text-slate-400">Platform-level</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {fmtTime(item.updatedAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void openDetail(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#F4511E] hover:text-[#F4511E] focus:outline-none focus:ring-2 focus:ring-[#F4511E]"
                          >
                            <Clock className="h-3.5 w-3.5" />
                            Inspect ({item.historyEventCount})
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              <span>
                Showing {pageStart}–{pageEnd} of {total}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - limit))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-[#F4511E]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={offset + limit >= total}
                  onClick={() => setOffset(offset + limit)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-[#F4511E]"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Recent Consent Changes */}
          {(registryData?.recentEvents.length ?? 0) > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">Recent Consent Changes</h2>
              <p className="text-xs text-slate-500">
                Append-only transition log (pseudonymous member references only).
              </p>
              <div className="mt-3 divide-y divide-slate-100">
                {registryData!.recentEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-slate-800">
                        {ev.externalMemberId ?? ev.consentRecordId.slice(0, 8)}
                      </span>
                      <span className="text-slate-500">{PURPOSE_LABELS[ev.purpose]}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                        {ev.previousStatus ?? 'NEW'} &rarr; {ev.newStatus}
                      </span>
                      {ev.gymName && <span className="text-slate-500">({ev.gymName})</span>}
                    </div>
                    <span className="text-slate-500">{fmtTime(ev.occurredAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detail & History Drawer */}
      {(detailLoading || detail || detailError) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Consent Record Detail"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
        >
          <div className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Consent Record &amp; History
                </h2>
                <p className="text-xs text-slate-500">
                  Read-only inspection. Member contact details are omitted.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close consent detail"
                onClick={() => {
                  setDetail(null);
                  setDetailError(null);
                }}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#F4511E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailLoading && (
              <p className="mt-6 text-sm text-slate-500">Loading consent record history...</p>
            )}
            {detailError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {detailError}
              </div>
            )}

            {detail && (
              <div className="mt-5 space-y-5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {PURPOSE_LABELS[detail.record.purpose]}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-semibold ${
                        STATUS_BADGES[detail.record.status]
                      }`}
                    >
                      {detail.record.status}
                    </span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2.5">
                    <div>
                      <dt className="text-slate-500">Subject Ref</dt>
                      <dd className="font-mono font-semibold text-slate-900">
                        {detail.record.memberRef?.externalMemberId ?? detail.record.id}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Collection Source</dt>
                      <dd className="font-medium text-slate-900">
                        {detail.record.collectionSource}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Policy Version</dt>
                      <dd className="font-medium text-slate-900">
                        {detail.record.policyVersion ?? 'Not recorded'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Recording Actor</dt>
                      <dd className="font-medium text-slate-900">{detail.record.recordingActor}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Recorded At</dt>
                      <dd className="text-slate-800">{fmtTime(detail.record.recordedAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Withdrawn At</dt>
                      <dd className="text-slate-800">{fmtTime(detail.record.withdrawnAt)}</dd>
                    </div>
                    {detail.record.evidenceRef && (
                      <div className="col-span-2">
                        <dt className="text-slate-500">Evidence Reference</dt>
                        <dd className="font-mono text-slate-800">{detail.record.evidenceRef}</dd>
                      </div>
                    )}
                    {detail.record.legalBasisNote && (
                      <div className="col-span-2">
                        <dt className="text-slate-500">Legal Basis Note</dt>
                        <dd className="text-slate-800">{detail.record.legalBasisNote}</dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Immutable Consent History ({detail.events.length})
                  </h3>
                  {!detail.historyIncluded ? (
                    <p className="mt-2 text-xs text-slate-500">
                      History events require <code className="font-mono">central.consents.history.read</code>.
                    </p>
                  ) : detail.events.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">
                      No historical transition events recorded yet.
                    </p>
                  ) : (
                    <ol className="mt-3 space-y-2.5">
                      {detail.events.map((ev) => (
                        <li
                          key={ev.id}
                          className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {ev.previousStatus ?? 'INITIAL'} &rarr; {ev.newStatus}
                            </span>
                            <span className="text-slate-500">{fmtTime(ev.occurredAt)}</span>
                          </div>
                          <div className="mt-1 text-slate-600">
                            Source: {ev.collectionSource} • Policy:{' '}
                            {ev.policyVersion ?? 'Not recorded'} • Actor: {ev.recordingActor}
                          </div>
                          {ev.changeReason && (
                            <div className="mt-1 text-slate-500">Reason: {ev.changeReason}</div>
                          )}
                          {ev.evidenceRef && (
                            <div className="mt-1 font-mono text-[11px] text-slate-500">
                              Evidence: {ev.evidenceRef}
                            </div>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

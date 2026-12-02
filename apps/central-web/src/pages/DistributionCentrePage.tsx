import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  KeyRound,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { centralApi } from '../api/centralClient';
import { useCentralAuth } from '../auth/AuthContext';

type DistributionStatus = 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'PAUSED' | 'REVOKED' | 'EXPIRED';

interface DistributionSummaryResponse {
  totalDistributions: number;
  eligibleCampaignsCount: number;
  byStatus: Record<string, number>;
  telemetryCounts: Record<string, number>;
}

interface DistributionListItem {
  id: string;
  campaignId: string;
  campaignKey: string;
  campaignName: string;
  campaignStatus: string;
  applicationKey: string;
  placementKey: string;
  platforms: string[];
  minAppVersion: string | null;
  maxAppVersion: string | null;
  releaseTrack: string | null;
  environment: string;
  status: DistributionStatus;
  manifestVersion: number;
  signingKeyId: string | null;
  startsAt: string | null;
  endsAt: string | null;
  updatedAt: string;
}

interface DistributionDetail extends DistributionListItem {
  revokeReason: string | null;
  lifecycleHistory: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    actorEmail: string | null;
    actorRoleKey: string | null;
    note: string | null;
    occurredAt: string;
  }>;
}

interface PublicSigningKey {
  id: string;
  kid: string;
  algorithm: string;
  status: string;
  validFrom: string;
  validUntil: string | null;
  revokedAt: string | null;
}

const STATUS_BADGE: Record<DistributionStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  SCHEDULED: 'bg-blue-50 text-blue-800 border-blue-200',
  ACTIVE: 'bg-orange-50 text-[#F4511E] border-orange-200',
  PAUSED: 'bg-amber-50 text-amber-800 border-amber-200',
  REVOKED: 'bg-red-50 text-red-700 border-red-200',
  EXPIRED: 'bg-slate-100 text-slate-500 border-slate-200',
};

export const DistributionCentrePage: React.FC = () => {
  const { admin } = useCentralAuth();
  const perms = new Set(admin?.permissions ?? []);
  const canReadList = perms.has('central.distributions.read');
  const canReadKeys = perms.has('central.distributions.keys.read');
  const canActivate = perms.has('central.distributions.activate');
  const canPause = perms.has('central.distributions.pause');
  const canRevoke = perms.has('central.distributions.revoke');

  const [tab, setTab] = useState<'registry' | 'keys'>('registry');
  const [summary, setSummary] = useState<DistributionSummaryResponse | null>(null);
  const [items, setItems] = useState<DistributionListItem[]>([]);
  const [keys, setKeys] = useState<PublicSigningKey[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [appFilter, setAppFilter] = useState('');
  const [page, setPage] = useState(0);
  const limit = 15;

  const [selected, setSelected] = useState<DistributionDetail | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sumRes = await centralApi.get<{ success: boolean; data: DistributionSummaryResponse }>(
        '/v1/central/distributions/summary'
      );
      setSummary(sumRes.data);

      if (canReadList) {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (statusFilter) params.set('status', statusFilter);
        if (appFilter) params.set('applicationKey', appFilter);
        params.set('limit', String(limit));
        params.set('offset', String(page * limit));
        const listRes = await centralApi.get<{
          success: boolean;
          data: { items: DistributionListItem[]; pagination: { total: number } };
        }>(`/v1/central/distributions?${params.toString()}`);
        setItems(listRes.data.items);
        setTotal(listRes.data.pagination.total);
      }

      if (canReadKeys) {
        const keyRes = await centralApi.get<{ success: boolean; data: PublicSigningKey[] }>(
          '/v1/central/distributions/keys'
        );
        setKeys(keyRes.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Distribution Centre');
    } finally {
      setLoading(false);
    }
  }, [appFilter, canReadKeys, canReadList, page, search, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openDetail = async (id: string) => {
    try {
      const res = await centralApi.get<{ success: boolean; data: DistributionDetail }>(
        `/v1/central/distributions/${id}`
      );
      setSelected(res.data);
      setActionNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load distribution details');
    }
  };

  const runTransition = async (id: string, action: 'activate' | 'pause' | 'revoke') => {
    setActionLoading(true);
    try {
      const res = await centralApi.post<{ success: boolean; data: DistributionDetail }>(
        `/v1/central/distributions/${id}/${action}`,
        { note: actionNote || undefined }
      );
      setSelected(res.data);
      setActionNote('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} distribution`);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Distribution Centre
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ed25519-signed campaign manifest delivery, installation targeting, and acknowledgement
            telemetry.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Eligible Campaigns', value: summary.eligibleCampaignsCount },
            { label: 'Active Distributions', value: summary.byStatus.ACTIVE ?? 0 },
            { label: 'Scheduled', value: summary.byStatus.SCHEDULED ?? 0 },
            {
              label: 'Manifests Fetched',
              value: summary.telemetryCounts.MANIFEST_FETCHED ?? 0,
            },
            {
              label: 'Impressions',
              value: summary.telemetryCounts.IMPRESSION_RECORDED ?? 0,
            },
            {
              label: 'Creative Failures',
              value: summary.telemetryCounts.CREATIVE_FETCH_FAILED ?? 0,
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
            >
              <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
              <div className="mt-1 text-2xl font-semibold text-slate-900">{kpi.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('registry')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
            tab === 'registry'
              ? 'border-[#F4511E] text-[#F4511E]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Distribution Registry
        </button>
        {canReadKeys && (
          <button
            type="button"
            onClick={() => setTab('keys')}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === 'keys'
                ? 'border-[#F4511E] text-[#F4511E]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Ed25519 Signing Keys ({keys.length})
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {tab === 'registry' && (
        <div className="space-y-4">
          {!canReadList ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Your role has aggregate reporting access only (`central.distributions.summary.read`).
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(0);
                    }}
                    placeholder="Search distributions..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#F4511E] focus:outline-none"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(0);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                >
                  <option value="">All Statuses</option>
                  {Object.keys(STATUS_BADGE).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  value={appFilter}
                  onChange={(e) => {
                    setAppFilter(e.target.value);
                    setPage(0);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                >
                  <option value="">All Applications</option>
                  <option value="DESKTOP">GymDeck Desktop</option>
                  <option value="OWNER_MOBILE">Owner Mobile</option>
                  <option value="MEMBER_MOBILE">Member Mobile</option>
                </select>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Campaign</th>
                        <th className="px-4 py-3">Application</th>
                        <th className="px-4 py-3">Env</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Manifest v</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loading ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                            Loading distributions...
                          </td>
                        </tr>
                      ) : items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                            No distributions found.
                          </td>
                        </tr>
                      ) : (
                        items.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <div className="font-medium text-slate-900">{item.campaignName}</div>
                              <div className="font-mono text-xs text-slate-500">
                                {item.campaignKey}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-700">{item.applicationKey}</td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-600">
                              {item.environment}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                  STATUS_BADGE[item.status]
                                }`}
                              >
                                {item.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-600">
                              v{item.manifestVersion}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => void openDetail(item.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Inspect
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                {total > limit && (
                  <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
                    <span>
                      Showing {page * limit + 1}–{Math.min((page + 1) * limit, total)} of {total}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={page === 0}
                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                        className="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={(page + 1) * limit >= total}
                        onClick={() => setPage((p) => p + 1)}
                        className="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'keys' && canReadKeys && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Key ID (kid)</th>
                <th className="px-4 py-3">Algorithm</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Valid From</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {keys.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                    No public signing keys registered.
                  </td>
                </tr>
              ) : (
                keys.map((k) => (
                  <tr key={k.id}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-900">{k.kid}</td>
                    <td className="px-4 py-3 text-slate-700">{k.algorithm}</td>
                    <td className="px-4 py-3 text-xs font-medium">{k.status}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(k.validFrom).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    STATUS_BADGE[selected.status]
                  }`}
                >
                  {selected.status}
                </span>
                <h2 className="mt-2 text-xl font-semibold text-slate-900">
                  {selected.campaignName}
                </h2>
                <p className="font-mono text-xs text-slate-500">
                  {selected.applicationKey} · v{selected.manifestVersion} · {selected.environment}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5 text-sm">
              <div className="space-y-3 rounded-lg border border-slate-200 p-4">
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Distribution Controls
                </div>
                <input
                  type="text"
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="Optional transition note..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  {canActivate &&
                    (selected.status === 'DRAFT' ||
                      selected.status === 'SCHEDULED' ||
                      selected.status === 'PAUSED') && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void runTransition(selected.id, 'activate')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4511E] px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Activate
                      </button>
                    )}
                  {canPause &&
                    (selected.status === 'ACTIVE' || selected.status === 'SCHEDULED') && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void runTransition(selected.id, 'pause')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        Pause
                      </button>
                    )}
                  {canRevoke && selected.status !== 'REVOKED' && (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => void runTransition(selected.id, 'revoke')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Revoke
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Lifecycle History
                </div>
                <div className="mt-2 space-y-2">
                  {selected.lifecycleHistory.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-start justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-medium text-slate-900">
                          {ev.fromStatus ? `${ev.fromStatus} → ${ev.toStatus}` : ev.toStatus}
                        </span>
                        {ev.note && <div className="text-slate-600">{ev.note}</div>}
                        <div className="text-slate-400">
                          {ev.actorEmail ?? 'system'} ({ev.actorRoleKey ?? 'N/A'})
                        </div>
                      </div>
                      <div className="text-slate-400">
                        {new Date(ev.occurredAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

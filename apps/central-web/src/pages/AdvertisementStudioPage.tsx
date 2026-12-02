import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileText,
  Filter,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  X,
  XCircle,
  Archive,
} from 'lucide-react';
import { centralApi } from '../api/centralClient';
import { useCentralAuth } from '../auth/AuthContext';

type CampaignStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'PAUSED'
  | 'EXPIRED'
  | 'REJECTED'
  | 'ARCHIVED';

interface CampaignSummaryResponse {
  totalCampaigns: number;
  byStatus: Record<string, number>;
  consentEligibility: {
    purpose: string;
    grantedCount: number;
    deniedCount: number;
    withdrawnCount: number;
    unknownCount: number;
    excludedCount: number;
    totalEvaluated: number;
    eligibleAudienceAvailable: boolean;
  };
}

interface CampaignListItem {
  id: string;
  campaignKey: string;
  name: string;
  description: string | null;
  objective: string | null;
  campaignType: string;
  status: CampaignStatus;
  priority: number;
  startsAt: string | null;
  endsAt: string | null;
  timezone: string;
  releaseTrack: string | null;
  consentPurpose: string;
  headline: string;
  ctaLabel: string | null;
  ctaTargetUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

interface CampaignDetail extends CampaignListItem {
  targetingRules: {
    applications?: string[];
    platforms?: string[];
    minAppVersion?: string | null;
    maxAppVersion?: string | null;
    releaseTrack?: string | null;
  };
  frequencyCap: { maxImpressionsPerUser?: number; windowHours?: number };
  rejectionReason: string | null;
  creative: {
    id: string;
    headline: string;
    bodyCopy: string | null;
    ctaLabel: string | null;
    ctaTargetUrl: string | null;
    mediaUrl: string | null;
  };
  lifecycleHistory: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    actorEmail: string | null;
    actorRoleKey: string | null;
    note: string | null;
    occurredAt: string;
  }>;
  consentEligibility: CampaignSummaryResponse['consentEligibility'];
}

const STATUS_BADGE: Record<CampaignStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  PENDING_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  SCHEDULED: 'bg-blue-50 text-blue-800 border-blue-200',
  PUBLISHED: 'bg-orange-50 text-[#F4511E] border-orange-200',
  PAUSED: 'bg-slate-100 text-slate-600 border-slate-300',
  EXPIRED: 'bg-slate-100 text-slate-500 border-slate-200',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
  ARCHIVED: 'bg-slate-50 text-slate-400 border-slate-200',
};

export const AdvertisementStudioPage: React.FC = () => {
  const { admin } = useCentralAuth();
  const perms = new Set(admin?.permissions ?? []);
  const canReadList = perms.has('central.campaigns.read');
  const canCreate = perms.has('central.campaigns.create');
  const canSubmit = perms.has('central.campaigns.submit');
  const canApprove = perms.has('central.campaigns.approve');
  const canPublish = perms.has('central.campaigns.publish');
  const canPause = perms.has('central.campaigns.pause');
  const canArchive = perms.has('central.campaigns.archive');

  const [activeTab, setActiveTab] = useState<'registry' | 'review' | 'editor'>('registry');
  const [summary, setSummary] = useState<CampaignSummaryResponse | null>(null);
  const [items, setItems] = useState<CampaignListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [appFilter, setAppFilter] = useState<string>('');
  const [platformFilter, setPlatformFilter] = useState<string>('');
  const [page, setPage] = useState(0);
  const limit = 15;

  const [selected, setSelected] = useState<CampaignDetail | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionNote, setActionNote] = useState('');

  // Editor state
  const [form, setForm] = useState({
    campaignKey: '',
    name: '',
    description: '',
    objective: 'PRODUCT_ANNOUNCEMENT',
    headline: '',
    bodyCopy: '',
    ctaLabel: 'Learn More',
    ctaTargetUrl: 'https://gymdeck.in/updates',
    applications: ['DESKTOP'] as Array<'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE'>,
    platforms: ['WINDOWS', 'MACOS'] as Array<'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS'>,
    minAppVersion: '',
    maxAppVersion: '',
    releaseTrack: 'STABLE',
    timezone: 'Asia/Kolkata',
    priority: 100,
    maxImpressionsPerUser: 3,
    windowHours: 24,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sumRes = await centralApi.get<{ success: boolean; data: CampaignSummaryResponse }>(
        '/v1/central/campaigns/summary'
      );
      setSummary(sumRes.data);

      if (canReadList) {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        const effectiveStatus = activeTab === 'review' ? 'PENDING_REVIEW' : statusFilter;
        if (effectiveStatus) params.set('status', effectiveStatus);
        if (appFilter) params.set('applicationKey', appFilter);
        if (platformFilter) params.set('platform', platformFilter);
        params.set('limit', String(limit));
        params.set('offset', String(page * limit));

        const listRes = await centralApi.get<{
          success: boolean;
          data: { items: CampaignListItem[]; pagination: { total: number } };
        }>(`/v1/central/campaigns?${params.toString()}`);
        setItems(listRes.data.items);
        setTotal(listRes.data.pagination.total);
      } else {
        setItems([]);
        setTotal(0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Advertisement Studio');
    } finally {
      setLoading(false);
    }
  }, [activeTab, appFilter, canReadList, page, platformFilter, search, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openDetail = async (id: string) => {
    try {
      const res = await centralApi.get<{ success: boolean; data: CampaignDetail }>(
        `/v1/central/campaigns/${id}`
      );
      setSelected(res.data);
      setActionNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load campaign details');
    }
  };

  const runTransition = async (
    id: string,
    action: 'submit' | 'approve' | 'reject' | 'publish' | 'pause' | 'archive'
  ) => {
    setActionLoading(true);
    try {
      const res = await centralApi.post<{ success: boolean; data: CampaignDetail }>(
        `/v1/central/campaigns/${id}/${action}`,
        { note: actionNote || undefined }
      );
      setSelected(res.data);
      setActionNote('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} campaign`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    try {
      await centralApi.post('/v1/central/campaigns', {
        campaignKey: form.campaignKey,
        name: form.name,
        description: form.description || null,
        objective: form.objective,
        headline: form.headline,
        bodyCopy: form.bodyCopy || null,
        ctaLabel: form.ctaLabel || null,
        ctaTargetUrl: form.ctaTargetUrl || null,
        priority: Number(form.priority),
        timezone: form.timezone,
        releaseTrack: form.releaseTrack || null,
        frequencyCap: {
          maxImpressionsPerUser: Number(form.maxImpressionsPerUser),
          windowHours: Number(form.windowHours),
        },
        targeting: {
          applications: form.applications,
          platforms: form.platforms,
          minAppVersion: form.minAppVersion || null,
          maxAppVersion: form.maxAppVersion || null,
          releaseTrack: form.releaseTrack || null,
        },
        consentPurpose: 'GYMDECK_PROMOTIONAL',
      });
      setFormSuccess('Campaign draft created.');
      setActiveTab('registry');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create campaign');
    }
  };

  const toggleSelection = <T extends string>(arr: T[], val: T): T[] =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Advertisement Studio
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Internal campaign lifecycle, review governance, and GYMDECK_PROMOTIONAL consent
            eligibility.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#F4511E]/40"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#F4511E] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#e04616] focus:outline-none focus:ring-2 focus:ring-[#F4511E]/50"
            >
              <Plus className="h-4 w-4" />
              New Campaign
            </button>
          )}
        </div>
      </div>

      {/* Overview KPIs */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {[
            { label: 'Total', value: summary.totalCampaigns },
            { label: 'Draft', value: summary.byStatus.DRAFT ?? 0 },
            { label: 'Pending Review', value: summary.byStatus.PENDING_REVIEW ?? 0 },
            { label: 'Scheduled', value: summary.byStatus.SCHEDULED ?? 0 },
            { label: 'Published', value: summary.byStatus.PUBLISHED ?? 0 },
            { label: 'Paused', value: summary.byStatus.PAUSED ?? 0 },
            { label: 'Expired', value: summary.byStatus.EXPIRED ?? 0 },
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

      {/* Consent Eligibility Banner */}
      {summary && (
        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-[#F4511E]" />
            <div>
              <div className="text-sm font-medium text-slate-900">
                Consent Purpose: <span className="font-mono">GYMDECK_PROMOTIONAL</span>
              </div>
              <div className="text-xs text-slate-500">
                {summary.consentEligibility.grantedCount} granted ·{' '}
                {summary.consentEligibility.excludedCount} excluded (DENIED / WITHDRAWN / UNKNOWN)
              </div>
            </div>
          </div>
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
            Internal Lifecycle Only — No Client Distribution
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('registry')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === 'registry'
              ? 'border-[#F4511E] text-[#F4511E]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Campaign Registry
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('review')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === 'review'
              ? 'border-[#F4511E] text-[#F4511E]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Pending Review Queue ({summary?.byStatus.PENDING_REVIEW ?? 0})
        </button>
        {canCreate && (
          <button
            type="button"
            onClick={() => setActiveTab('editor')}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              activeTab === 'editor'
                ? 'border-[#F4511E] text-[#F4511E]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Campaign Editor
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Registry / Review Queue */}
      {activeTab !== 'editor' && (
        <div className="space-y-4">
          {!canReadList ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Your role has aggregate reporting access only (`central.campaigns.summary.read`).
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(0);
                    }}
                    placeholder="Search campaigns..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#F4511E] focus:outline-none"
                  />
                </div>
                {activeTab === 'registry' && (
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(0);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#F4511E] focus:outline-none"
                  >
                    <option value="">All Statuses</option>
                    {Object.keys(STATUS_BADGE).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  value={appFilter}
                  onChange={(e) => {
                    setAppFilter(e.target.value);
                    setPage(0);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#F4511E] focus:outline-none"
                >
                  <option value="">All Applications</option>
                  <option value="DESKTOP">GymDeck Desktop</option>
                  <option value="OWNER_MOBILE">Owner Mobile</option>
                  <option value="MEMBER_MOBILE">Member Mobile</option>
                </select>
                <select
                  value={platformFilter}
                  onChange={(e) => {
                    setPlatformFilter(e.target.value);
                    setPage(0);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#F4511E] focus:outline-none"
                >
                  <option value="">All Platforms</option>
                  <option value="WINDOWS">Windows</option>
                  <option value="MACOS">macOS</option>
                  <option value="LINUX">Linux</option>
                  <option value="ANDROID">Android</option>
                  <option value="IOS">iOS</option>
                </select>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Campaign</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Headline</th>
                        <th className="px-4 py-3">Priority</th>
                        <th className="px-4 py-3">Updated</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loading ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                            Loading campaigns...
                          </td>
                        </tr>
                      ) : items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                            No campaigns match the current filters.
                          </td>
                        </tr>
                      ) : (
                        items.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <div className="font-medium text-slate-900">{item.name}</div>
                              <div className="font-mono text-xs text-slate-500">
                                {item.campaignKey}
                              </div>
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
                            <td className="px-4 py-3 text-slate-700">{item.headline}</td>
                            <td className="px-4 py-3 text-slate-600">{item.priority}</td>
                            <td className="px-4 py-3 text-xs text-slate-500">
                              {new Date(item.updatedAt).toLocaleString()}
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

      {/* Campaign Editor */}
      {activeTab === 'editor' && canCreate && (
        <form
          onSubmit={handleCreateDraft}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-semibold text-slate-900">Create Campaign Draft</h2>
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}
          {formSuccess && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {formSuccess}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Campaign Key</label>
              <input
                required
                value={form.campaignKey}
                onChange={(e) => setForm({ ...form, campaignKey: e.target.value })}
                placeholder="q4-desktop-upgrade"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#F4511E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Campaign Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Q4 Desktop Upgrade Notice"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#F4511E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Headline</label>
              <input
                required
                value={form.headline}
                onChange={(e) => setForm({ ...form, headline: e.target.value })}
                placeholder="Faster check-ins with GymDeck 2.4"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#F4511E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">CTA Destination URL</label>
              <input
                value={form.ctaTargetUrl}
                onChange={(e) => setForm({ ...form, ctaTargetUrl: e.target.value })}
                placeholder="https://gymdeck.in/updates"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#F4511E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="text-xs font-medium text-slate-700">Target Applications</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE'] as const).map((app) => (
                  <button
                    key={app}
                    type="button"
                    onClick={() =>
                      setForm({ ...form, applications: toggleSelection(form.applications, app) })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      form.applications.includes(app)
                        ? 'border-[#F4511E] bg-orange-50 text-[#F4511E]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {app}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-700">Target Platforms</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {(['WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS'] as const).map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() =>
                      setForm({ ...form, platforms: toggleSelection(form.platforms, plat) })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      form.platforms.includes(plat)
                        ? 'border-[#F4511E] bg-orange-50 text-[#F4511E]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {plat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-[#F4511E] px-4 py-2 text-sm font-medium text-white hover:bg-[#e04616]"
            >
              <Edit3 className="h-4 w-4" />
              Save Draft
            </button>
          </div>
        </form>
      )}

      {/* Detail Drawer */}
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
                <h2 className="mt-2 text-xl font-semibold text-slate-900">{selected.name}</h2>
                <p className="font-mono text-xs text-slate-500">{selected.campaignKey}</p>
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
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-semibold uppercase text-slate-500">Creative</div>
                <div className="mt-1 font-medium text-slate-900">{selected.creative.headline}</div>
                {selected.creative.bodyCopy && (
                  <p className="mt-1 text-slate-600">{selected.creative.bodyCopy}</p>
                )}
                {selected.creative.ctaTargetUrl && (
                  <div className="mt-2 text-xs text-slate-500">
                    CTA: <span className="font-mono">{selected.creative.ctaTargetUrl}</span>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Targeting & Consent
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500">Applications:</span>{' '}
                    {(selected.targetingRules.applications ?? []).join(', ') || '—'}
                  </div>
                  <div>
                    <span className="text-slate-500">Platforms:</span>{' '}
                    {(selected.targetingRules.platforms ?? []).join(', ') || '—'}
                  </div>
                  <div>
                    <span className="text-slate-500">Consent Purpose:</span>{' '}
                    <span className="font-mono">{selected.consentPurpose}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Eligible Granted:</span>{' '}
                    {selected.consentEligibility.grantedCount} (Excluded:{' '}
                    {selected.consentEligibility.excludedCount})
                  </div>
                </div>
              </div>

              {/* Lifecycle Actions */}
              <div className="space-y-3 rounded-lg border border-slate-200 p-4">
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Lifecycle Actions
                </div>
                <input
                  type="text"
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="Optional review / transition note..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-[#F4511E] focus:outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  {canSubmit && (selected.status === 'DRAFT' || selected.status === 'REJECTED') && (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => void runTransition(selected.id, 'submit')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4511E] px-3 py-1.5 text-xs font-medium text-white"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Submit for Review
                    </button>
                  )}
                  {canApprove && selected.status === 'PENDING_REVIEW' && (
                    <>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void runTransition(selected.id, 'approve')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void runTransition(selected.id, 'reject')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  )}
                  {canPublish &&
                    (selected.status === 'APPROVED' ||
                      selected.status === 'SCHEDULED' ||
                      selected.status === 'PAUSED') && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void runTransition(selected.id, 'publish')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4511E] px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Publish
                      </button>
                    )}
                  {canPause &&
                    (selected.status === 'PUBLISHED' || selected.status === 'SCHEDULED') && (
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
                  {canArchive && selected.status !== 'ARCHIVED' && (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => void runTransition(selected.id, 'archive')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </button>
                  )}
                </div>
              </div>

              {/* Lifecycle History */}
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

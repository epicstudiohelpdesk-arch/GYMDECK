import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Edit3,
  Eye,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import { centralApi } from '../api/centralClient';
import { useCentralAuth } from '../auth/AuthContext';

type ContentStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'PAUSED'
  | 'EXPIRED'
  | 'REJECTED'
  | 'ARCHIVED';

interface ContentSummaryResponse {
  totalItems: number;
  byStatus: Record<string, number>;
}

interface ContentListItem {
  id: string;
  contentKey: string;
  title: string;
  summary: string | null;
  category: string;
  status: ContentStatus;
  locale: string;
  currentVersion: number;
  targetApplications: string[];
  targetPlatforms: string[];
  updatedAt: string;
}

interface ContentDetail extends ContentListItem {
  bodyBlocks: Array<{ type: string; text?: string; items?: string[]; url?: string }>;
  versions: Array<{
    id: string;
    versionNumber: number;
    title: string;
    actorEmail: string | null;
    createdAt: string;
  }>;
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

const STATUS_BADGE: Record<ContentStatus, string> = {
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

const CATEGORIES = [
  'ANNOUNCEMENT',
  'PRODUCT_UPDATE',
  'FEATURE_UPDATE',
  'MAINTENANCE_NOTICE',
  'SERVICE_NOTICE',
  'HELP_ARTICLE',
  'EDUCATIONAL_CONTENT',
  'NEWS',
];

export const ContentManagementPage: React.FC = () => {
  const { admin } = useCentralAuth();
  const perms = new Set(admin?.permissions ?? []);
  const canReadList = perms.has('central.content.read');
  const canCreate = perms.has('central.content.create');
  const canSubmit = perms.has('central.content.submit');
  const canApprove = perms.has('central.content.approve');
  const canPublish = perms.has('central.content.publish');
  const canPause = perms.has('central.content.pause');
  const canArchive = perms.has('central.content.archive');

  const [tab, setTab] = useState<'registry' | 'review' | 'editor'>('registry');
  const [summary, setSummary] = useState<ContentSummaryResponse | null>(null);
  const [items, setItems] = useState<ContentListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [localeFilter, setLocaleFilter] = useState('');
  const [page, setPage] = useState(0);
  const limit = 15;

  const [selected, setSelected] = useState<ContentDetail | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const [form, setForm] = useState({
    contentKey: '',
    title: '',
    summary: '',
    category: 'ANNOUNCEMENT',
    locale: 'en-IN',
    bodyText: '',
    targetApplications: ['DESKTOP'] as string[],
    targetPlatforms: ['WINDOWS', 'MACOS'] as string[],
  });
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sumRes = await centralApi.get<{ success: boolean; data: ContentSummaryResponse }>(
        '/v1/central/content/summary'
      );
      setSummary(sumRes.data);

      if (canReadList) {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (categoryFilter) params.set('category', categoryFilter);
        const effectiveStatus = tab === 'review' ? 'PENDING_REVIEW' : statusFilter;
        if (effectiveStatus) params.set('status', effectiveStatus);
        if (localeFilter.trim()) params.set('locale', localeFilter.trim());
        params.set('limit', String(limit));
        params.set('offset', String(page * limit));

        const listRes = await centralApi.get<{
          success: boolean;
          data: { items: ContentListItem[]; pagination: { total: number } };
        }>(`/v1/central/content?${params.toString()}`);
        setItems(listRes.data.items);
        setTotal(listRes.data.pagination.total);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Content Management');
    } finally {
      setLoading(false);
    }
  }, [canReadList, categoryFilter, localeFilter, page, search, statusFilter, tab]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openDetail = async (id: string) => {
    try {
      const res = await centralApi.get<{ success: boolean; data: ContentDetail }>(
        `/v1/central/content/${id}`
      );
      setSelected(res.data);
      setActionNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load content details');
    }
  };

  const runTransition = async (
    id: string,
    action: 'submit' | 'approve' | 'reject' | 'publish' | 'pause' | 'archive'
  ) => {
    setActionLoading(true);
    try {
      const res = await centralApi.post<{ success: boolean; data: ContentDetail }>(
        `/v1/central/content/${id}/${action}`,
        { note: actionNote || undefined }
      );
      setSelected(res.data);
      setActionNote('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} content`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      await centralApi.post('/v1/central/content', {
        contentKey: form.contentKey,
        title: form.title,
        summary: form.summary || null,
        category: form.category,
        locale: form.locale,
        bodyBlocks: [{ type: 'paragraph', text: form.bodyText }],
        targetApplications: form.targetApplications,
        targetPlatforms: form.targetPlatforms,
      });
      setTab('registry');
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create content');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Content Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Structured informational notices, product updates, help articles, and versioned
            review workflows.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => setTab('editor')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#F4511E] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#e04616]"
            >
              <Plus className="h-4 w-4" />
              New Content
            </button>
          )}
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {[
            { label: 'Total', value: summary.totalItems },
            { label: 'Drafts', value: summary.byStatus.DRAFT ?? 0 },
            { label: 'Pending Review', value: summary.byStatus.PENDING_REVIEW ?? 0 },
            { label: 'Approved', value: summary.byStatus.APPROVED ?? 0 },
            { label: 'Scheduled', value: summary.byStatus.SCHEDULED ?? 0 },
            { label: 'Published', value: summary.byStatus.PUBLISHED ?? 0 },
            { label: 'Expired', value: summary.byStatus.EXPIRED ?? 0 },
            { label: 'Archived', value: summary.byStatus.ARCHIVED ?? 0 },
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
          Content Registry
        </button>
        <button
          type="button"
          onClick={() => setTab('review')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
            tab === 'review'
              ? 'border-[#F4511E] text-[#F4511E]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Review Queue ({summary?.byStatus.PENDING_REVIEW ?? 0})
        </button>
        {canCreate && (
          <button
            type="button"
            onClick={() => setTab('editor')}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === 'editor'
                ? 'border-[#F4511E] text-[#F4511E]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Content Editor
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {tab !== 'editor' && (
        <div className="space-y-4">
          {!canReadList ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Your role has aggregate reporting access only (`central.content.summary.read`).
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
                    placeholder="Search content..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setPage(0);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                >
                  <option value="">All Categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {tab === 'registry' && (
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
                )}
                <input
                  type="text"
                  value={localeFilter}
                  onChange={(e) => {
                    setLocaleFilter(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Locale (e.g. en-IN)"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Title</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Locale</th>
                        <th className="px-4 py-3">Version</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loading ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                            Loading content...
                          </td>
                        </tr>
                      ) : items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                            No content items found.
                          </td>
                        </tr>
                      ) : (
                        items.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <div className="font-medium text-slate-900">{item.title}</div>
                              <div className="font-mono text-xs text-slate-500">
                                {item.contentKey}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600">{item.category}</td>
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
                              {item.locale}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-600">
                              v{item.currentVersion}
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

      {tab === 'editor' && canCreate && (
        <form
          onSubmit={handleCreateDraft}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-semibold text-slate-900">Create Content Draft</h2>
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Content Key</label>
              <input
                required
                value={form.contentKey}
                onChange={(e) => setForm({ ...form, contentKey: e.target.value })}
                placeholder="scheduled-maintenance-dec"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Title</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Scheduled Cloud Maintenance"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Locale</label>
              <input
                value={form.locale}
                onChange={(e) => setForm({ ...form, locale: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Structured Paragraph Body (No HTML/Scripts)
            </label>
            <textarea
              required
              rows={4}
              value={form.bodyText}
              onChange={(e) => setForm({ ...form, bodyText: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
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
                <h2 className="mt-2 text-xl font-semibold text-slate-900">{selected.title}</h2>
                <p className="font-mono text-xs text-slate-500">
                  {selected.contentKey} · v{selected.currentVersion} · {selected.locale}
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
                  Lifecycle Actions
                </div>
                <input
                  type="text"
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="Optional review / transition note..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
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
                      Submit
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

              <div>
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Version History ({selected.versions.length})
                </div>
                <div className="mt-2 space-y-2">
                  {selected.versions.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono font-medium text-slate-900">
                          v{v.versionNumber}
                        </span>{' '}
                        — {v.title}
                      </div>
                      <div className="text-slate-400">{v.actorEmail ?? 'system'}</div>
                    </div>
                  ))}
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

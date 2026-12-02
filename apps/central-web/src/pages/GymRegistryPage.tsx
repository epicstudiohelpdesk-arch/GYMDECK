import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';
import { CentralGymDetailResponse, CentralGymItem } from '../types/central';

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return 'Not recorded';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export const GymRegistryPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [applicationKey, setApplicationKey] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [offset, setOffset] = useState(0);
  const limit = 15;

  const [items, setItems] = useState<CentralGymItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [detail, setDetail] = useState<CentralGymDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadGyms = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await centralApi.listGyms({
        search: search.trim() || undefined,
        status: status || undefined,
        applicationKey: applicationKey || undefined,
        sortBy,
        sortOrder,
        limit,
        offset,
      });
      setItems(res.items);
      setTotal(res.pagination.total);
    } catch (err) {
      setErrorMessage(
        err instanceof CentralApiError ? err.message : 'Failed to load Gym Registry.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, status, applicationKey, sortBy, sortOrder, offset]);

  useEffect(() => {
    void loadGyms();
  }, [loadGyms]);

  const openDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await centralApi.getGymDetail(id);
      setDetail(res);
    } catch (err) {
      setErrorMessage(
        err instanceof CentralApiError ? err.message : 'Unable to load gym details.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-central-border bg-central-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-central-ink-muted" />
            <div>
              <h2 className="text-sm font-semibold text-central-ink">
                Centrally Registered Gyms
              </h2>
              <p className="text-xs text-central-ink-subtle">
                Multi-owner gym registry · Installations and sync timestamps from Central records
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                aria-label="Search gyms"
                placeholder="Search gym, ID, owner…"
                value={search}
                onChange={(e) => {
                  setOffset(0);
                  setSearch(e.target.value);
                }}
                className="w-52 rounded border border-central-border bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-central-accent focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter gym status"
              value={status}
              onChange={(e) => {
                setOffset(0);
                setStatus(e.target.value);
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>

            <select
              aria-label="Filter gym application"
              value={applicationKey}
              onChange={(e) => {
                setOffset(0);
                setApplicationKey(e.target.value);
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="">All Apps</option>
              <option value="DESKTOP">Desktop</option>
              <option value="OWNER_MOBILE">Owner Mobile</option>
              <option value="MEMBER_MOBILE">Member Mobile</option>
            </select>

            <select
              aria-label="Sort gyms"
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [by, order] = e.target.value.split(':');
                setSortBy(by || 'createdAt');
                setSortOrder((order as 'asc' | 'desc') || 'desc');
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="createdAt:desc">Registered (Newest)</option>
              <option value="createdAt:asc">Registered (Oldest)</option>
              <option value="gymName:asc">Gym Name (A–Z)</option>
              <option value="lastSyncedAt:desc">Last Sync (Newest)</option>
            </select>

            <button
              type="button"
              onClick={() => void loadGyms()}
              className="inline-flex items-center gap-1.5 rounded border border-central-border bg-white px-2.5 py-1.5 text-xs font-medium text-central-ink hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="mb-3 flex items-center gap-2 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {loading ? (
          <div className="py-10 text-center text-xs text-central-ink-subtle">
            Loading gym registry…
          </div>
        ) : items.length === 0 ? (
          <div className="rounded border border-dashed border-central-border bg-slate-50/50 py-10 text-center text-xs text-central-ink-subtle">
            No registered gyms match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-central-border text-[11px] text-central-ink-subtle">
                  <th className="pb-2 font-medium">Gym Name</th>
                  <th className="pb-2 font-medium">Central / Ext ID</th>
                  <th className="pb-2 font-medium">Primary Owner</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Apps</th>
                  <th className="pb-2 font-medium">Installs</th>
                  <th className="pb-2 font-medium">Last Sync</th>
                  <th className="pb-2 text-right font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-central-border">
                {items.map((gym) => (
                  <tr key={gym.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 font-medium text-central-ink">{gym.gymName}</td>
                    <td className="py-2.5 font-mono text-[11px] text-central-ink-muted">
                      {gym.externalGymId}
                    </td>
                    <td className="py-2.5 text-central-ink-muted">
                      {gym.primaryOwnerName ?? 'Unassigned'}
                      {gym.ownerCount > 1 ? ` (+${gym.ownerCount - 1})` : ''}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          gym.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-central-ink-muted'
                        }`}
                      >
                        {gym.status}
                      </span>
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-central-ink-muted">
                      {gym.associatedApplications.length > 0
                        ? gym.associatedApplications.join(', ')
                        : 'None'}
                    </td>
                    <td className="py-2.5 font-mono font-semibold">{gym.installationCount}</td>
                    <td className="py-2.5 text-[11px] text-central-ink-subtle">
                      {fmtTime(gym.lastSyncedAt)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void openDetail(gym.id)}
                        className="rounded border border-central-border bg-white px-2 py-1 text-[11px] font-medium text-central-ink hover:border-central-accent hover:text-central-accent"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-3 flex items-center justify-between border-t border-central-border pt-3 text-xs text-central-ink-subtle">
          <span>
            {total === 0
              ? '0 gyms'
              : `${offset + 1}–${Math.min(offset + items.length, total)} of ${total}`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset((p) => Math.max(0, p - limit))}
              aria-label="Previous gyms page"
              className="rounded border border-central-border p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={offset + items.length >= total}
              onClick={() => setOffset((p) => p + limit)}
              aria-label="Next gyms page"
              className="rounded border border-central-border p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Gym Detail Drawer */}
      {(detail || detailLoading) && (
        <div
          role="dialog"
          aria-label="Gym Detail"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/30"
        >
          <div className="h-full w-full max-w-lg overflow-y-auto border-l border-central-border bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-central-border pb-3">
              <h3 className="text-sm font-semibold text-central-ink">Gym Registry Detail</h3>
              <button
                type="button"
                aria-label="Close gym detail"
                onClick={() => setDetail(null)}
                className="rounded p-1 text-central-ink-subtle hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailLoading || !detail ? (
              <div className="py-10 text-center text-xs text-central-ink-subtle">
                Loading gym details…
              </div>
            ) : (
              <div className="space-y-5 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-md border border-central-border bg-slate-50 p-3">
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Gym Name</div>
                    <div className="font-semibold text-central-ink">{detail.gym.gymName}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Status / Plan</div>
                    <div className="font-medium">
                      {detail.gym.status} · {detail.gym.planTier ?? 'STANDARD'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Central Gym ID</div>
                    <div className="break-all font-mono text-[11px]">{detail.gym.id}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">External Gym ID</div>
                    <div className="font-mono text-[11px]">{detail.gym.externalGymId}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Registered</div>
                    <div>{fmtTime(detail.gym.createdAt)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Last Sync</div>
                    <div>{fmtTime(detail.gym.lastSyncedAt)}</div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 font-semibold text-central-ink">
                    Associated Owners ({detail.owners.length})
                  </h4>
                  {detail.owners.length === 0 ? (
                    <div className="rounded border border-dashed border-central-border p-3 text-central-ink-subtle">
                      No owners linked to this gym.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {detail.owners.map((o) => (
                        <div key={o.ownerId} className="rounded border border-central-border p-3">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-central-ink">{o.fullName}</span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">
                              {o.relationshipRole}
                              {o.isPrimary ? ' · PRIMARY' : ''}
                            </span>
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-central-ink-muted">
                            {o.email} {o.emailMasked ? '(Masked)' : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="mb-2 font-semibold text-central-ink">
                    Associated Installations ({detail.installations.length})
                  </h4>
                  {detail.installations.length === 0 ? (
                    <div className="rounded border border-dashed border-central-border p-3 text-central-ink-subtle">
                      No installations linked to this gym.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {detail.installations.map((i) => (
                        <div
                          key={i.id}
                          className="flex items-center justify-between rounded border border-central-border px-3 py-2"
                        >
                          <div>
                            <div className="font-mono text-[11px] font-medium">
                              {i.installationId}
                            </div>
                            <div className="text-central-ink-subtle">
                              {i.applicationKey} · {i.appVersion}
                            </div>
                          </div>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              i.classification === 'PRODUCTION'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {i.classification}
                          </span>
                        </div>
                      ))}
                    </div>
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

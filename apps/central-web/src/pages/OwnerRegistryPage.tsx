import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';
import { CentralOwnerDetailResponse, CentralOwnerItem } from '../types/central';

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return 'Not recorded';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export const OwnerRegistryPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [accountStatus, setAccountStatus] = useState('');
  const [sortBy, setSortBy] = useState('registeredAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [offset, setOffset] = useState(0);
  const limit = 15;

  const [items, setItems] = useState<CentralOwnerItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [detail, setDetail] = useState<CentralOwnerDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadOwners = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await centralApi.listOwners({
        search: search.trim() || undefined,
        accountStatus: accountStatus || undefined,
        sortBy,
        sortOrder,
        limit,
        offset,
      });
      setItems(res.items);
      setTotal(res.pagination.total);
    } catch (err) {
      setErrorMessage(
        err instanceof CentralApiError ? err.message : 'Failed to load Owner Registry.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, accountStatus, sortBy, sortOrder, offset]);

  useEffect(() => {
    void loadOwners();
  }, [loadOwners]);

  const openDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await centralApi.getOwnerDetail(id);
      setDetail(res);
    } catch (err) {
      setErrorMessage(
        err instanceof CentralApiError ? err.message : 'Unable to load owner details.'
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
            <Users className="h-4 w-4 text-central-ink-muted" />
            <div>
              <h2 className="text-sm font-semibold text-central-ink">
                Centrally Registered Owners
              </h2>
              <p className="text-xs text-central-ink-subtle">
                Internal account registry · Contact emails masked for roles without contact permission
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                aria-label="Search owners"
                placeholder="Search name, email, ID…"
                value={search}
                onChange={(e) => {
                  setOffset(0);
                  setSearch(e.target.value);
                }}
                className="w-52 rounded border border-central-border bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-central-accent focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter owner status"
              value={accountStatus}
              onChange={(e) => {
                setOffset(0);
                setAccountStatus(e.target.value);
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="LOCKED">LOCKED</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>

            <select
              aria-label="Sort owners"
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [by, order] = e.target.value.split(':');
                setSortBy(by || 'registeredAt');
                setSortOrder((order as 'asc' | 'desc') || 'desc');
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="registeredAt:desc">Registered (Newest)</option>
              <option value="registeredAt:asc">Registered (Oldest)</option>
              <option value="fullName:asc">Name (A–Z)</option>
              <option value="fullName:desc">Name (Z–A)</option>
            </select>

            <button
              type="button"
              onClick={() => void loadOwners()}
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
            Loading owner registry…
          </div>
        ) : items.length === 0 ? (
          <div className="rounded border border-dashed border-central-border bg-slate-50/50 py-10 text-center text-xs text-central-ink-subtle">
            No registered owner accounts match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-central-border text-[11px] text-central-ink-subtle">
                  <th className="pb-2 font-medium">Owner Name</th>
                  <th className="pb-2 font-medium">Central ID</th>
                  <th className="pb-2 font-medium">Email</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Gyms</th>
                  <th className="pb-2 font-medium">Installs</th>
                  <th className="pb-2 font-medium">Registered</th>
                  <th className="pb-2 text-right font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-central-border">
                {items.map((owner) => (
                  <tr key={owner.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 font-medium text-central-ink">{owner.fullName}</td>
                    <td className="py-2.5 font-mono text-[11px] text-central-ink-muted">
                      {owner.id.slice(0, 8)}…
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-central-ink-muted">
                      {owner.email}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          owner.accountStatus === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-central-ink-muted'
                        }`}
                      >
                        {owner.accountStatus}
                      </span>
                    </td>
                    <td className="py-2.5 font-mono font-semibold">{owner.gymCount}</td>
                    <td className="py-2.5 font-mono">{owner.installationCount}</td>
                    <td className="py-2.5 text-[11px] text-central-ink-subtle">
                      {fmtTime(owner.registeredAt)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void openDetail(owner.id)}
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
              ? '0 owners'
              : `${offset + 1}–${Math.min(offset + items.length, total)} of ${total}`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset((p) => Math.max(0, p - limit))}
              aria-label="Previous owners page"
              className="rounded border border-central-border p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={offset + items.length >= total}
              onClick={() => setOffset((p) => p + limit)}
              aria-label="Next owners page"
              className="rounded border border-central-border p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Owner Detail Drawer */}
      {(detail || detailLoading) && (
        <div
          role="dialog"
          aria-label="Owner Detail"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/30"
        >
          <div className="h-full w-full max-w-lg overflow-y-auto border-l border-central-border bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-central-border pb-3">
              <h3 className="text-sm font-semibold text-central-ink">Owner Account Detail</h3>
              <button
                type="button"
                aria-label="Close owner detail"
                onClick={() => setDetail(null)}
                className="rounded p-1 text-central-ink-subtle hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailLoading || !detail ? (
              <div className="py-10 text-center text-xs text-central-ink-subtle">
                Loading owner details…
              </div>
            ) : (
              <div className="space-y-5 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-md border border-central-border bg-slate-50 p-3">
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Full Name</div>
                    <div className="font-semibold text-central-ink">{detail.owner.fullName}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Status</div>
                    <div className="font-medium">{detail.owner.accountStatus}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Central Owner ID</div>
                    <div className="break-all font-mono text-[11px]">{detail.owner.id}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">
                      Email {detail.owner.emailMasked ? '(Masked)' : ''}
                    </div>
                    <div className="break-all font-mono text-[11px]">{detail.owner.email}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Registered At</div>
                    <div>{fmtTime(detail.owner.registeredAt)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Last Recorded Activity</div>
                    <div>{fmtTime(detail.owner.lastSeenAt)}</div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 font-semibold text-central-ink">
                    Associated Gyms ({detail.gyms.length})
                  </h4>
                  {detail.gyms.length === 0 ? (
                    <div className="rounded border border-dashed border-central-border p-3 text-central-ink-subtle">
                      No gyms linked to this owner account.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {detail.gyms.map((g) => (
                        <div key={g.linkId} className="rounded border border-central-border p-3">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-central-ink">{g.gymName}</span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">
                              {g.relationshipRole}
                              {g.isPrimary ? ' · PRIMARY' : ''}
                            </span>
                          </div>
                          <div className="mt-1 text-central-ink-subtle">
                            {g.externalGymId} · {g.city ?? 'Location unavailable'} · {g.status}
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
                      No installations linked to this owner&apos;s gyms.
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

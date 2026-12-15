import React, { useCallback, useEffect, useState } from 'react';
import { Building2, ChevronLeft, ChevronRight, Eye, RefreshCw, Search, X } from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';
import { CentralGymDetailResponse, CentralGymItem } from '../types/central';
import {
  Badge,
  Banner,
  Button,
  Card,
  DataTable,
  EmptyState,
  Select,
  Skeleton,
  TableHead,
  TableShell,
  Td,
  Th,
  Tr,
} from '../components/ui';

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
    <div className="space-y-5">
      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-central-obsidian text-white flex items-center justify-center shrink-0">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-central-ink">Centrally Registered Gyms</h2>
            <p className="text-xs text-central-muted">
              Multi-owner gym registry · Installations and sync timestamps from Central records
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-central-muted" />
            <input
              type="text"
              aria-label="Search gyms"
              placeholder="Search gym, ID, owner…"
              value={search}
              onChange={(e) => {
                setOffset(0);
                setSearch(e.target.value);
              }}
              className="central-input h-8 pl-8 w-52 text-xs"
            />
          </div>

          <Select
            ariaLabel="Filter gym status"
            value={status}
            onChange={(val) => {
              setOffset(0);
              setStatus(val);
            }}
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'ACTIVE', label: 'ACTIVE' },
              { value: 'SUSPENDED', label: 'SUSPENDED' },
              { value: 'INACTIVE', label: 'INACTIVE' },
            ]}
          />

          <Select
            ariaLabel="Filter gym application"
            value={applicationKey}
            onChange={(val) => {
              setOffset(0);
              setApplicationKey(val);
            }}
            options={[
              { value: '', label: 'All Apps' },
              { value: 'DESKTOP', label: 'Desktop' },
              { value: 'OWNER_MOBILE', label: 'Owner Mobile' },
              { value: 'MEMBER_MOBILE', label: 'Member Mobile' },
            ]}
          />

          <Select
            ariaLabel="Sort gyms"
            prefixLabel="Sort"
            value={`${sortBy}:${sortOrder}`}
            onChange={(val) => {
              const [by, order] = val.split(':');
              setSortBy(by || 'createdAt');
              setSortOrder((order as 'asc' | 'desc') || 'desc');
            }}
            options={[
              { value: 'createdAt:desc', label: 'Registered (Newest)' },
              { value: 'createdAt:asc', label: 'Registered (Oldest)' },
              { value: 'gymName:asc', label: 'Gym Name (A–Z)' },
              { value: 'lastSyncedAt:desc', label: 'Last Sync (Newest)' },
            ]}
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadGyms()}
            loading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        </div>
      </Card>

      {errorMessage && (
        <Banner tone="error" title="Gym Registry Error">
          {errorMessage}
        </Banner>
      )}

      <TableShell>
        {loading ? (
          <div className="p-5 space-y-2.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Building2 className="h-5 w-5" />}
              title="No gyms found"
              description="No registered gyms match the current filters."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <DataTable>
              <TableHead>
                <tr>
                  <Th>Gym Name</Th>
                  <Th>Central / Ext ID</Th>
                  <Th>Primary Owner</Th>
                  <Th>Status</Th>
                  <Th>Apps</Th>
                  <Th>Installs</Th>
                  <Th>Last Sync</Th>
                  <Th className="text-right">Details</Th>
                </tr>
              </TableHead>
              <tbody>
                {items.map((gym) => (
                  <Tr key={gym.id} clickable onClick={() => void openDetail(gym.id)}>
                    <Td className="font-bold">{gym.gymName}</Td>
                    <Td className="font-mono text-[11px] text-central-muted">
                      {gym.externalGymId}
                    </Td>
                    <Td className="text-central-muted">
                      {gym.primaryOwnerName ?? 'Unassigned'}
                      {gym.ownerCount > 1 ? ` (+${gym.ownerCount - 1})` : ''}
                    </Td>
                    <Td>
                      <Badge tone={gym.status === 'ACTIVE' ? 'emerald' : 'neutral'} dot>
                        {gym.status}
                      </Badge>
                    </Td>
                    <Td className="font-mono text-[11px] text-central-muted">
                      {gym.associatedApplications.length > 0
                        ? gym.associatedApplications.join(', ')
                        : 'None'}
                    </Td>
                    <Td className="font-mono font-bold tabular-nums">{gym.installationCount}</Td>
                    <Td className="text-[11px] text-central-muted font-mono">
                      {fmtTime(gym.lastSyncedAt)}
                    </Td>
                    <Td className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => void openDetail(gym.id)}
                        leftIcon={<Eye className="h-3 w-3" />}
                      >
                        Inspect
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-central-border px-4 py-3 bg-central-surface-subtle/50 text-xs text-central-muted">
          <span className="font-mono tabular-nums">
            {total === 0
              ? '0 gyms'
              : `${offset + 1}–${Math.min(offset + items.length, total)} of ${total}`}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="xs"
              disabled={offset === 0}
              onClick={() => setOffset((p) => Math.max(0, p - limit))}
              aria-label="Previous gyms page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="secondary"
              size="xs"
              disabled={offset + items.length >= total}
              onClick={() => setOffset((p) => p + limit)}
              aria-label="Next gyms page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </TableShell>

      {/* Gym Detail Drawer */}
      {(detail || detailLoading) && (
        <div
          role="dialog"
          aria-label="Gym Detail"
          className="fixed inset-0 z-50 flex justify-end bg-central-obsidian/65 backdrop-blur-xs"
          onClick={() => setDetail(null)}
        >
          <div
            className="h-full w-full max-w-lg overflow-y-auto border-l border-central-border bg-white shadow-modal flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-central-border bg-white/95 backdrop-blur-sm px-6 py-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-central-accent">
                  Gym Registry
                </div>
                <h3 className="text-base font-extrabold text-central-ink">Gym Detail</h3>
              </div>
              <button
                type="button"
                aria-label="Close gym detail"
                onClick={() => setDetail(null)}
                className="rounded-lg p-1.5 text-central-muted hover:bg-slate-100 hover:text-central-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 flex-1">
              {detailLoading || !detail ? (
                <div className="space-y-3">
                  <Skeleton className="h-28" />
                  <Skeleton className="h-24" />
                  <Skeleton className="h-24" />
                </div>
              ) : (
                <div className="space-y-6 text-xs">
                  <div className="grid grid-cols-2 gap-3.5 rounded-xl border border-central-border bg-central-surface-subtle p-4">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                        Gym Name
                      </div>
                      <div className="font-bold text-central-ink mt-0.5">{detail.gym.gymName}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                        Status / Plan
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <Badge tone={detail.gym.status === 'ACTIVE' ? 'emerald' : 'neutral'} dot>
                          {detail.gym.status}
                        </Badge>
                        <Badge tone="obsidian" mono>
                          {detail.gym.planTier ?? 'STANDARD'}
                        </Badge>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                        Central Gym ID
                      </div>
                      <div className="break-all font-mono text-[11px] mt-0.5">{detail.gym.id}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                        External Gym ID
                      </div>
                      <div className="font-mono text-[11px] mt-0.5">{detail.gym.externalGymId}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                        Registered
                      </div>
                      <div className="mt-0.5">{fmtTime(detail.gym.createdAt)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                        Last Sync
                      </div>
                      <div className="mt-0.5">{fmtTime(detail.gym.lastSyncedAt)}</div>
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-central-muted">
                      Associated Owners ({detail.owners.length})
                    </h4>
                    {detail.owners.length === 0 ? (
                      <EmptyState title="No linked owners" description="No owners linked to this gym." />
                    ) : (
                      <div className="space-y-2">
                        {detail.owners.map((o) => (
                          <div
                            key={o.ownerId}
                            className="rounded-xl border border-central-border bg-white p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-central-ink">{o.fullName}</span>
                              <Badge tone="neutral" mono>
                                {o.relationshipRole}
                                {o.isPrimary ? ' · PRIMARY' : ''}
                              </Badge>
                            </div>
                            <div className="mt-1 font-mono text-[11px] text-central-muted">
                              {o.email} {o.emailMasked ? '(Masked)' : ''}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-central-muted">
                      Associated Installations ({detail.installations.length})
                    </h4>
                    {detail.installations.length === 0 ? (
                      <EmptyState
                        title="No linked installations"
                        description="No installations linked to this gym."
                      />
                    ) : (
                      <div className="space-y-2">
                        {detail.installations.map((i) => (
                          <div
                            key={i.id}
                            className="flex items-center justify-between rounded-xl border border-central-border bg-white px-3.5 py-2.5"
                          >
                            <div>
                              <div className="font-mono text-[11px] font-bold">
                                {i.installationId}
                              </div>
                              <div className="text-central-muted">
                                {i.applicationKey} · {i.appVersion}
                              </div>
                            </div>
                            <Badge tone={i.classification === 'PRODUCTION' ? 'emerald' : 'amber'}>
                              {i.classification}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

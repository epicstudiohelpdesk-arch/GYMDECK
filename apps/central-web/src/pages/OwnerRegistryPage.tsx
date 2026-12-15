import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, RefreshCw, Search, Users, X } from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';
import { CentralOwnerDetailResponse, CentralOwnerItem } from '../types/central';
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
    <div className="space-y-5">
      {/* Filter & Search Toolbar */}
      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-central-obsidian text-white flex items-center justify-center shrink-0">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-central-ink">Centrally Registered Owners</h2>
            <p className="text-xs text-central-muted">
              Contact emails masked for roles without contact permission
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-central-muted" />
            <input
              type="text"
              aria-label="Search owners"
              placeholder="Search name, email, ID…"
              value={search}
              onChange={(e) => {
                setOffset(0);
                setSearch(e.target.value);
              }}
              className="central-input h-8 pl-8 w-52 text-xs"
            />
          </div>

          <Select
            ariaLabel="Filter owner status"
            value={accountStatus}
            onChange={(val) => {
              setOffset(0);
              setAccountStatus(val);
            }}
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'ACTIVE', label: 'ACTIVE' },
              { value: 'SUSPENDED', label: 'SUSPENDED' },
              { value: 'LOCKED', label: 'LOCKED' },
              { value: 'INACTIVE', label: 'INACTIVE' },
            ]}
          />

          <Select
            ariaLabel="Sort owners"
            prefixLabel="Sort"
            value={`${sortBy}:${sortOrder}`}
            onChange={(val) => {
              const [by, order] = val.split(':');
              setSortBy(by || 'registeredAt');
              setSortOrder((order as 'asc' | 'desc') || 'desc');
            }}
            options={[
              { value: 'registeredAt:desc', label: 'Registered (Newest)' },
              { value: 'registeredAt:asc', label: 'Registered (Oldest)' },
              { value: 'fullName:asc', label: 'Name (A–Z)' },
              { value: 'fullName:desc', label: 'Name (Z–A)' },
            ]}
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadOwners()}
            loading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        </div>
      </Card>

      {errorMessage && (
        <Banner tone="error" title="Registry Error">
          {errorMessage}
        </Banner>
      )}

      {/* Owner Table */}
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
              icon={<Users className="h-5 w-5" />}
              title="No owners found"
              description="No registered owner accounts match the current filters."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <DataTable>
              <TableHead>
                <tr>
                  <Th>Owner Name</Th>
                  <Th>Central ID</Th>
                  <Th>Email</Th>
                  <Th>Status</Th>
                  <Th>Gyms</Th>
                  <Th>Installs</Th>
                  <Th>Registered</Th>
                  <Th className="text-right">Details</Th>
                </tr>
              </TableHead>
              <tbody>
                {items.map((owner) => (
                  <Tr key={owner.id} clickable onClick={() => void openDetail(owner.id)}>
                    <Td className="font-bold">{owner.fullName}</Td>
                    <Td className="font-mono text-[11px] text-central-muted">
                      {owner.id.slice(0, 8)}…
                    </Td>
                    <Td className="font-mono text-[11px] text-central-muted">{owner.email}</Td>
                    <Td>
                      <Badge tone={owner.accountStatus === 'ACTIVE' ? 'emerald' : 'neutral'} dot>
                        {owner.accountStatus}
                      </Badge>
                    </Td>
                    <Td className="font-mono font-bold tabular-nums">{owner.gymCount}</Td>
                    <Td className="font-mono tabular-nums">{owner.installationCount}</Td>
                    <Td className="text-[11px] text-central-muted font-mono">
                      {fmtTime(owner.registeredAt)}
                    </Td>
                    <Td className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => void openDetail(owner.id)}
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
              ? '0 owners'
              : `${offset + 1}–${Math.min(offset + items.length, total)} of ${total}`}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="xs"
              disabled={offset === 0}
              onClick={() => setOffset((p) => Math.max(0, p - limit))}
              aria-label="Previous owners page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="secondary"
              size="xs"
              disabled={offset + items.length >= total}
              onClick={() => setOffset((p) => p + limit)}
              aria-label="Next owners page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </TableShell>

      {/* Owner Detail Drawer */}
      {(detail || detailLoading) && (
        <div
          role="dialog"
          aria-label="Owner Detail"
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
                  Owner Account
                </div>
                <h3 className="text-base font-extrabold text-central-ink">Account Detail</h3>
              </div>
              <button
                type="button"
                aria-label="Close owner detail"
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
                        Full Name
                      </div>
                      <div className="font-bold text-central-ink mt-0.5">
                        {detail.owner.fullName}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                        Status
                      </div>
                      <div className="mt-0.5">
                        <Badge
                          tone={detail.owner.accountStatus === 'ACTIVE' ? 'emerald' : 'neutral'}
                          dot
                        >
                          {detail.owner.accountStatus}
                        </Badge>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                        Central Owner ID
                      </div>
                      <div className="break-all font-mono text-[11px] mt-0.5">
                        {detail.owner.id}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                        Email {detail.owner.emailMasked ? '(Masked)' : ''}
                      </div>
                      <div className="break-all font-mono text-[11px] mt-0.5">
                        {detail.owner.email}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                        Registered At
                      </div>
                      <div className="mt-0.5">{fmtTime(detail.owner.registeredAt)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                        Last Recorded Activity
                      </div>
                      <div className="mt-0.5">{fmtTime(detail.owner.lastSeenAt)}</div>
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-central-muted">
                      Associated Gyms ({detail.gyms.length})
                    </h4>
                    {detail.gyms.length === 0 ? (
                      <EmptyState title="No linked gyms" description="No gyms linked to this owner account." />
                    ) : (
                      <div className="space-y-2">
                        {detail.gyms.map((g) => (
                          <div
                            key={g.linkId}
                            className="rounded-xl border border-central-border bg-white p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-central-ink">{g.gymName}</span>
                              <Badge tone="neutral" mono>
                                {g.relationshipRole}
                                {g.isPrimary ? ' · PRIMARY' : ''}
                              </Badge>
                            </div>
                            <div className="mt-1 text-central-muted font-mono text-[11px]">
                              {g.externalGymId} · {g.city ?? 'Location unavailable'} · {g.status}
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
                        description="No installations linked to this owner's gyms."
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

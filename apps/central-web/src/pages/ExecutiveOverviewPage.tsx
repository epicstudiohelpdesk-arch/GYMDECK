import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FlaskConical,
  Laptop,
  RefreshCw,
  Server,
  Smartphone,
  Users,
} from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';
import { ExecutiveOverviewData } from '../types/central';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardHeader,
  DataTable,
  EmptyState,
  ExpandableCard,
  SectionHeader,
  Select,
  Skeleton,
  StatCard,
  TableHead,
  TableShell,
  Td,
  Th,
  Tr,
} from '../components/ui';

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'No activity recorded';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

const APP_STORE_LABELS: Record<string, string> = {
  MICROSOFT_STORE: 'Microsoft Store',
  GOOGLE_PLAY: 'Google Play',
};

const APP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  DESKTOP: Laptop,
  OWNER_MOBILE: Smartphone,
  MEMBER_MOBILE: Smartphone,
};

export const ExecutiveOverviewPage: React.FC = () => {
  const [data, setData] = useState<ExecutiveOverviewData | null>(null);
  const [trendDays, setTrendDays] = useState<number>(30);
  const [activityOffset, setActivityOffset] = useState<number>(0);
  const activityLimit = 10;
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await centralApi.getExecutiveOverview({
        trendDays,
        activityLimit,
        activityOffset,
      });
      setData(res);
    } catch (err) {
      setErrorMessage(
        err instanceof CentralApiError ? err.message : 'Failed to load Executive Overview.'
      );
    } finally {
      setLoading(false);
    }
  }, [trendDays, activityOffset]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((idx) => (
            <Skeleton key={idx} className="h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <Skeleton key={idx} className="h-44" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (errorMessage && !data) {
    return (
      <Banner
        tone="error"
        title="Unable to load Executive Overview"
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadOverview()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Retry
          </Button>
        }
      >
        {errorMessage}
      </Banner>
    );
  }

  if (!data) return null;

  const { summary, applications, versionDistribution, trends, recentActivity } = data;
  const maxInstallTrend = Math.max(
    1,
    ...trends.installations.map((d) => d.testCount + d.productionCount)
  );

  return (
    <div className="space-y-7">
      {/* Telemetry Strip & Controls */}
      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-central-muted">
          <Badge tone="obsidian" dot>
            Live Snapshot
          </Badge>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-central-accent" />
            <span>{formatTimestamp(data.generatedAt)}</span>
          </span>
          <span className="hidden sm:inline text-central-border-strong">|</span>
          <span className="inline-flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 text-emerald-600" />
            <span>
              Latest heartbeat: <strong className="text-central-ink">{formatTimestamp(summary.installations.latestActivityAt)}</strong>
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Select
            ariaLabel="Trend window"
            value={String(trendDays)}
            onChange={(v) => setTrendDays(Number(v))}
            options={[
              { value: '7', label: 'Last 7 days' },
              { value: '30', label: 'Last 30 days' },
              { value: '90', label: 'Last 90 days' },
            ]}
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadOverview()}
            loading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        </div>
      </Card>

      {/* Primary KPI Summary */}
      <section aria-label="Ecosystem Summary" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          compact
          label="Registered Owners"
          value={summary.registeredOwners.toLocaleString()}
          hint="Synced owner accounts in registry"
          icon={<Users className="h-4 w-4" />}
          tone="obsidian"
        />
        <StatCard
          compact
          label="Registered Gyms"
          value={summary.registeredGyms.toLocaleString()}
          hint="Active gym locations in registry"
          icon={<Building2 className="h-4 w-4" />}
          tone="accent"
        />
        <StatCard
          compact
          label="Production Installs"
          value={summary.installations.production.toLocaleString()}
          hint="Verified PRODUCTION track only"
          icon={<Server className="h-4 w-4" />}
          tone="emerald"
        />
        <StatCard
          compact
          label="Test & Pre-Release"
          value={summary.installations.test.toLocaleString()}
          hint="Isolated from production KPIs"
          icon={<FlaskConical className="h-4 w-4" />}
          tone="amber"
        />
      </section>

      {/* Application Distribution (Store Registry) */}
      <section aria-label="Application Distribution" className="space-y-3.5">
        <SectionHeader
          eyebrow="Store Registry"
          title="Application Distribution"
          subtitle="Live central_applications registry state across distribution targets"
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {applications.map((app) => {
            const Icon = APP_ICONS[app.applicationKey] ?? Laptop;
            return (
              <Card key={app.applicationKey} interactive>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-central-obsidian text-white shrink-0">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-central-ink truncate">
                        {app.displayName}
                      </h3>
                      <p className="text-[11px] text-central-muted truncate">
                        Target: {APP_STORE_LABELS[app.primaryStore] ?? app.primaryStore}
                      </p>
                    </div>
                  </div>
                  <Badge tone="neutral" mono>
                    {app.lifecycleState}
                  </Badge>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-central-border pt-3 text-xs">
                  <span className="text-central-muted">Public Store Status</span>
                  <Badge tone={app.isPubliclyPublished ? 'emerald' : 'neutral'} dot>
                    {app.isPubliclyPublished ? 'Published' : 'Not publicly published'}
                  </Badge>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-central-border bg-central-surface-subtle px-3 py-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                      Production
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold text-central-ink tabular-nums">
                      {app.installations.production.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl border border-central-border bg-central-surface-subtle px-3 py-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-central-muted">
                      Test / Dev
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold text-central-ink tabular-nums">
                      {app.installations.test.toLocaleString()}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Trends & Version Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Installation Trend */}
        <Card>
          <CardHeader
            title={`Installation Registrations (${trendDays}d)`}
            subtitle="Daily registrations separated by test vs production"
            actions={
              <div className="flex items-center gap-3 text-[11px] font-semibold text-central-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-central-accent" />
                  Production
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" />
                  Test
                </span>
              </div>
            }
          />

          <div className="mt-5">
            {trends.installations.length === 0 ? (
              <EmptyState
                title="No registrations yet"
                description={`No installation registration events recorded in the last ${trendDays} days.`}
              />
            ) : (
              <div className="flex h-44 items-end gap-1.5 border-b border-central-border pb-2">
                {trends.installations.map((day) => {
                  const prodPct = Math.round((day.productionCount / maxInstallTrend) * 100);
                  const testPct = Math.round((day.testCount / maxInstallTrend) * 100);
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.productionCount} prod, ${day.testCount} test`}
                      className="flex flex-1 flex-col items-center justify-end gap-1"
                    >
                      <div
                        className="flex w-full max-w-[28px] flex-col justify-end overflow-hidden rounded-t-md bg-slate-100"
                        style={{ height: '140px' }}
                      >
                        {day.testCount > 0 && (
                          <div
                            className="w-full bg-slate-400 transition-all"
                            style={{ height: `${Math.max(4, testPct)}%` }}
                          />
                        )}
                        {day.productionCount > 0 && (
                          <div
                            className="w-full bg-central-accent transition-all"
                            style={{ height: `${Math.max(4, prodPct)}%` }}
                          />
                        )}
                      </div>
                      <span className="truncate font-mono text-[9px] text-central-muted">
                        {day.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        {/* Version Distribution */}
        <ExpandableCard
          defaultExpanded
          title="Application Version Distribution"
          subtitle="Observed installation versions tagged by environment"
          badge={<Badge tone="neutral" mono>{versionDistribution.length} builds</Badge>}
        >
          {versionDistribution.length === 0 ? (
            <EmptyState
              title="No version records"
              description="No installation version records exist yet."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-central-border">
              <DataTable>
                <TableHead>
                  <tr>
                    <Th>Application</Th>
                    <Th>Version</Th>
                    <Th>Environment</Th>
                    <Th className="text-right">Installs</Th>
                  </tr>
                </TableHead>
                <tbody>
                  {versionDistribution.map((row) => (
                    <Tr key={`${row.applicationKey}-${row.appVersion}-${row.isTestInstallation}`}>
                      <Td className="font-semibold">{row.applicationKey}</Td>
                      <Td className="font-mono text-central-muted">{row.appVersion}</Td>
                      <Td>
                        <Badge tone={row.isTestInstallation ? 'amber' : 'emerald'} dot>
                          {row.isTestInstallation ? 'TEST' : 'PRODUCTION'}
                        </Badge>
                      </Td>
                      <Td className="text-right font-mono font-bold tabular-nums">
                        {row.count.toLocaleString()}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </DataTable>
            </div>
          )}
        </ExpandableCard>
      </div>

      {/* Recent Ecosystem Activity (Paginated, Zero PII) */}
      <TableShell>
        <div className="px-5 py-4 border-b border-central-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-central-ink tracking-tight">
              Recent Central Activity
            </h2>
            <p className="text-xs text-central-muted mt-0.5">
              Operational audit events (non-PII summary)
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-central-muted">
            <span className="font-mono tabular-nums">
              {recentActivity.pagination.total === 0
                ? '0 events'
                : `${recentActivity.pagination.offset + 1}–${Math.min(
                    recentActivity.pagination.offset + recentActivity.items.length,
                    recentActivity.pagination.total
                  )} of ${recentActivity.pagination.total}`}
            </span>
            <Button
              variant="secondary"
              size="xs"
              disabled={activityOffset === 0}
              onClick={() => setActivityOffset((prev) => Math.max(0, prev - activityLimit))}
              aria-label="Previous activity page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="secondary"
              size="xs"
              disabled={
                activityOffset + recentActivity.items.length >= recentActivity.pagination.total
              }
              onClick={() => setActivityOffset((prev) => prev + activityLimit)}
              aria-label="Next activity page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {recentActivity.items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No Central activity recorded"
              description="Operational audit events will appear here as operators interact with Central."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <DataTable>
              <TableHead>
                <tr>
                  <Th>Action</Th>
                  <Th>Resource</Th>
                  <Th>Role</Th>
                  <Th>Outcome</Th>
                  <Th className="text-right">Timestamp</Th>
                </tr>
              </TableHead>
              <tbody>
                {recentActivity.items.map((item) => (
                  <Tr key={item.id}>
                    <Td className="font-mono text-[11px] font-semibold">{item.action}</Td>
                    <Td className="text-central-muted">{item.resourceType}</Td>
                    <Td className="font-mono text-[11px] text-central-muted">
                      {item.actorRoleKey ?? 'SYSTEM'}
                    </Td>
                    <Td>
                      <Badge tone={item.outcome === 'SUCCESS' ? 'emerald' : 'red'} dot>
                        {item.outcome}
                      </Badge>
                    </Td>
                    <Td className="text-right font-mono text-[11px] text-central-muted">
                      {formatTimestamp(item.createdAt)}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </DataTable>
          </div>
        )}
      </TableShell>
    </div>
  );
};

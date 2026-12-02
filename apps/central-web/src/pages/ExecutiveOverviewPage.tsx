import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshCw,
  AlertCircle,
  Users,
  Building2,
  Laptop,
  Smartphone,
  Clock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';
import { ExecutiveOverviewData } from '../types/central';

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
            <div
              key={idx}
              className="h-28 animate-pulse rounded-lg border border-central-border bg-central-surface p-5"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-lg border border-central-border bg-central-surface p-5" />
      </div>
    );
  }

  if (errorMessage && !data) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 text-red-600" />
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-red-900">
              Unable to load Executive Overview
            </h2>
            <p className="mt-1 text-xs text-red-700">{errorMessage}</p>
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="mt-3 inline-flex items-center gap-1.5 rounded border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { summary, applications, versionDistribution, trends, recentActivity } = data;
  const maxInstallTrend = Math.max(
    1,
    ...trends.installations.map((d) => d.testCount + d.productionCount)
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-central-ink-subtle">
          <Clock className="h-3.5 w-3.5" />
          <span>Snapshot: {formatTimestamp(data.generatedAt)}</span>
          <span className="text-slate-300">|</span>
          <span>
            Latest installation heartbeat: {formatTimestamp(summary.installations.latestActivityAt)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Trend window"
            value={trendDays}
            onChange={(e) => setTrendDays(Number(e.target.value))}
            className="rounded-md border border-central-border bg-white px-2.5 py-1.5 text-xs text-central-ink focus:border-central-accent focus:outline-none"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>

          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-central-border bg-white px-3 py-1.5 text-xs font-medium text-central-ink hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Primary KPI Summary */}
      <section aria-label="Ecosystem Summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-central-border bg-central-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-central-ink-subtle">Registered Owners</span>
            <Users className="h-4 w-4 text-central-ink-subtle" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-central-ink">
            {summary.registeredOwners.toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-central-ink-subtle">
            Synced owner accounts in Central registry
          </p>
        </div>

        <div className="rounded-lg border border-central-border bg-central-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-central-ink-subtle">Registered Gyms</span>
            <Building2 className="h-4 w-4 text-central-ink-subtle" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-central-ink">
            {summary.registeredGyms.toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-central-ink-subtle">
            Active gym locations in Central registry
          </p>
        </div>

        <div className="rounded-lg border border-central-border bg-central-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-central-ink-subtle">
              Production Installations
            </span>
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
              PROD
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-central-ink">
            {summary.installations.production.toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-central-ink-subtle">
            Verified `PRODUCTION` track only
          </p>
        </div>

        <div className="rounded-lg border border-central-border bg-central-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-central-ink-subtle">
              Test & Pre-Release Installs
            </span>
            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
              TEST
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-central-ink">
            {summary.installations.test.toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-central-ink-subtle">
            Isolated from production KPIs (`is_test_installation`)
          </p>
        </div>
      </section>

      {/* Application Distribution (Store Registry) */}
      <section aria-label="Application Distribution">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-central-ink">
            Application Distribution & Store Registry
          </h2>
          <span className="text-xs text-central-ink-subtle">
            Reflects live `central_applications` registry state
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {applications.map((app) => {
            const Icon = APP_ICONS[app.applicationKey] ?? Laptop;
            return (
              <div
                key={app.applicationKey}
                className="rounded-lg border border-central-border bg-central-surface p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded border border-central-border bg-slate-50 text-central-ink-muted">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-central-ink">{app.displayName}</h3>
                      <p className="text-[11px] text-central-ink-subtle">
                        Target: {APP_STORE_LABELS[app.primaryStore] ?? app.primaryStore}
                      </p>
                    </div>
                  </div>
                  <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-medium text-central-ink-muted">
                    {app.lifecycleState}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-central-border pt-3 text-xs">
                  <span className="text-central-ink-subtle">Public Store Status</span>
                  <span
                    className={`font-medium ${
                      app.isPubliclyPublished ? 'text-emerald-700' : 'text-central-ink-muted'
                    }`}
                  >
                    {app.isPubliclyPublished ? 'Published' : 'Not publicly published'}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded border border-central-border bg-slate-50/60 px-2.5 py-1.5">
                    <div className="text-[10px] text-central-ink-subtle">Production</div>
                    <div className="font-mono font-semibold text-central-ink">
                      {app.installations.production.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded border border-central-border bg-slate-50/60 px-2.5 py-1.5">
                    <div className="text-[10px] text-central-ink-subtle">Test / Dev</div>
                    <div className="font-mono font-semibold text-central-ink">
                      {app.installations.test.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Trends & Version Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Installation Trend */}
        <section className="rounded-lg border border-central-border bg-central-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-central-ink">
                Installation Registrations ({trendDays}d)
              </h2>
              <p className="text-xs text-central-ink-subtle">
                Daily registrations separated by test vs production
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1 text-central-ink-muted">
                <span className="h-2 w-2 rounded-sm bg-central-accent" />
                Production
              </span>
              <span className="inline-flex items-center gap-1 text-central-ink-muted">
                <span className="h-2 w-2 rounded-sm bg-slate-400" />
                Test
              </span>
            </div>
          </div>

          {trends.installations.length === 0 ? (
            <div className="flex h-44 items-center justify-center rounded-md border border-dashed border-central-border bg-slate-50/50 px-4 text-center text-xs text-central-ink-subtle">
              No installation registration events recorded in the last {trendDays} days.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex h-44 items-end gap-1.5 border-b border-central-border pb-2">
                {trends.installations.map((day) => {
                  const prodPct = Math.round((day.productionCount / maxInstallTrend) * 100);
                  const testPct = Math.round((day.testCount / maxInstallTrend) * 100);
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.productionCount} prod, ${day.testCount} test`}
                      className="flex flex-1 flex-col items-center justify-end gap-0.5"
                    >
                      <div className="flex w-full max-w-[28px] flex-col justify-end overflow-hidden rounded-t bg-slate-100" style={{ height: '140px' }}>
                        {day.testCount > 0 && (
                          <div
                            className="w-full bg-slate-400"
                            style={{ height: `${Math.max(4, testPct)}%` }}
                          />
                        )}
                        {day.productionCount > 0 && (
                          <div
                            className="w-full bg-central-accent"
                            style={{ height: `${Math.max(4, prodPct)}%` }}
                          />
                        )}
                      </div>
                      <span className="truncate font-mono text-[9px] text-central-ink-subtle">
                        {day.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Version Distribution */}
        <section className="rounded-lg border border-central-border bg-central-surface p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-central-ink">
              Application Version Distribution
            </h2>
            <p className="text-xs text-central-ink-subtle">
              Observed installation versions tagged by environment
            </p>
          </div>

          {versionDistribution.length === 0 ? (
            <div className="flex h-44 items-center justify-center rounded-md border border-dashed border-central-border bg-slate-50/50 px-4 text-center text-xs text-central-ink-subtle">
              No installation version records exist yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-central-border text-[11px] text-central-ink-subtle">
                    <th className="pb-2 font-medium">Application</th>
                    <th className="pb-2 font-medium">Version</th>
                    <th className="pb-2 font-medium">Environment</th>
                    <th className="pb-2 text-right font-medium">Installs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-central-border">
                  {versionDistribution.map((row) => (
                    <tr key={`${row.applicationKey}-${row.appVersion}-${row.isTestInstallation}`}>
                      <td className="py-2 font-medium text-central-ink">{row.applicationKey}</td>
                      <td className="py-2 font-mono text-central-ink-muted">{row.appVersion}</td>
                      <td className="py-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            row.isTestInstallation
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {row.isTestInstallation ? 'TEST' : 'PRODUCTION'}
                        </span>
                      </td>
                      <td className="py-2 text-right font-mono font-semibold text-central-ink">
                        {row.count.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Recent Ecosystem Activity (Paginated, Zero PII) */}
      <section className="rounded-lg border border-central-border bg-central-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-central-ink">Recent Central Activity</h2>
            <p className="text-xs text-central-ink-subtle">
              Operational audit events (non-PII summary)
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-central-ink-subtle">
            <span>
              {recentActivity.pagination.total === 0
                ? '0 events'
                : `${recentActivity.pagination.offset + 1}–${Math.min(
                    recentActivity.pagination.offset + recentActivity.items.length,
                    recentActivity.pagination.total
                  )} of ${recentActivity.pagination.total}`}
            </span>
            <button
              type="button"
              disabled={activityOffset === 0}
              onClick={() => setActivityOffset((prev) => Math.max(0, prev - activityLimit))}
              aria-label="Previous activity page"
              className="rounded border border-central-border p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={
                activityOffset + recentActivity.items.length >= recentActivity.pagination.total
              }
              onClick={() => setActivityOffset((prev) => prev + activityLimit)}
              aria-label="Next activity page"
              className="rounded border border-central-border p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {recentActivity.items.length === 0 ? (
          <div className="rounded-md border border-dashed border-central-border bg-slate-50/50 py-8 text-center text-xs text-central-ink-subtle">
            No Central activity events recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-central-border text-[11px] text-central-ink-subtle">
                  <th className="pb-2 font-medium">Action</th>
                  <th className="pb-2 font-medium">Resource</th>
                  <th className="pb-2 font-medium">Role</th>
                  <th className="pb-2 font-medium">Outcome</th>
                  <th className="pb-2 text-right font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-central-border">
                {recentActivity.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 font-mono text-[11px] font-medium text-central-ink">
                      {item.action}
                    </td>
                    <td className="py-2 text-central-ink-muted">{item.resourceType}</td>
                    <td className="py-2 font-mono text-[11px] text-central-ink-subtle">
                      {item.actorRoleKey ?? 'SYSTEM'}
                    </td>
                    <td className="py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          item.outcome === 'SUCCESS'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {item.outcome}
                      </span>
                    </td>
                    <td className="py-2 text-right text-[11px] text-central-ink-subtle">
                      {formatTimestamp(item.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

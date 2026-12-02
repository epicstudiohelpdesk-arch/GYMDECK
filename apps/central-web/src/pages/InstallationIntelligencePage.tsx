import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  HardDrive,
  Laptop,
  RefreshCw,
  Search,
  Smartphone,
  X,
} from 'lucide-react';
import { centralApi, CentralApiError } from '../api/centralClient';
import {
  CentralDeviceDetailResponse,
  CentralDeviceItem,
  CentralInstallationDetailResponse,
  CentralInstallationItem,
  InstallationAnalyticsData,
} from '../types/central';

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return 'Unavailable';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export const InstallationIntelligencePage: React.FC = () => {
  const [trendDays, setTrendDays] = useState(30);
  const [analytics, setAnalytics] = useState<InstallationAnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  // Installation Registry state
  const [instSearch, setInstSearch] = useState('');
  const [instApp, setInstApp] = useState('');
  const [instPlatform, setInstPlatform] = useState('');
  const [instTrack, setInstTrack] = useState('');
  const [instEnv, setInstEnv] = useState('');
  const [instVersion, setInstVersion] = useState('');
  const [instSortBy, setInstSortBy] = useState('lastHeartbeatAt');
  const [instSortOrder, setInstSortOrder] = useState<'asc' | 'desc'>('desc');
  const [instOffset, setInstOffset] = useState(0);
  const instLimit = 10;
  const [instItems, setInstItems] = useState<CentralInstallationItem[]>([]);
  const [instTotal, setInstTotal] = useState(0);
  const [instLoading, setInstLoading] = useState(true);
  const [instError, setInstError] = useState<string | null>(null);

  // Device Registry state
  const [devSearch, setDevSearch] = useState('');
  const [devApp, setDevApp] = useState('');
  const [devPlatform, setDevPlatform] = useState('');
  const [devOffset, setDevOffset] = useState(0);
  const devLimit = 10;
  const [devItems, setDevItems] = useState<CentralDeviceItem[]>([]);
  const [devTotal, setDevTotal] = useState(0);
  const [devLoading, setDevLoading] = useState(true);
  const [devError, setDevError] = useState<string | null>(null);

  // Detail drawers
  const [selectedInstall, setSelectedInstall] = useState<CentralInstallationDetailResponse | null>(
    null
  );
  const [installDetailLoading, setInstallDetailLoading] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<CentralDeviceDetailResponse | null>(null);
  const [deviceDetailLoading, setDeviceDetailLoading] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    try {
      const res = await centralApi.getInstallationAnalytics({ trendDays });
      setAnalytics(res);
    } catch (err) {
      setAnalyticsError(
        err instanceof CentralApiError ? err.message : 'Failed to load installation analytics.'
      );
    } finally {
      setAnalyticsLoading(false);
    }
  }, [trendDays]);

  const loadInstallations = useCallback(async () => {
    setInstLoading(true);
    setInstError(null);
    try {
      const res = await centralApi.listInstallations({
        search: instSearch.trim() || undefined,
        applicationKey: instApp || undefined,
        platform: instPlatform || undefined,
        releaseTrack: instTrack || undefined,
        environment: instEnv || undefined,
        appVersion: instVersion.trim() || undefined,
        sortBy: instSortBy,
        sortOrder: instSortOrder,
        limit: instLimit,
        offset: instOffset,
      });
      setInstItems(res.items);
      setInstTotal(res.pagination.total);
    } catch (err) {
      setInstError(
        err instanceof CentralApiError ? err.message : 'Failed to load installations.'
      );
    } finally {
      setInstLoading(false);
    }
  }, [instSearch, instApp, instPlatform, instTrack, instEnv, instVersion, instSortBy, instSortOrder, instOffset]);

  const loadDevices = useCallback(async () => {
    setDevLoading(true);
    setDevError(null);
    try {
      const res = await centralApi.listDevices({
        search: devSearch.trim() || undefined,
        applicationKey: devApp || undefined,
        platform: devPlatform || undefined,
        limit: devLimit,
        offset: devOffset,
      });
      setDevItems(res.items);
      setDevTotal(res.pagination.total);
    } catch (err) {
      setDevError(err instanceof CentralApiError ? err.message : 'Failed to load devices.');
    } finally {
      setDevLoading(false);
    }
  }, [devSearch, devApp, devPlatform, devOffset]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    void loadInstallations();
  }, [loadInstallations]);

  useEffect(() => {
    void loadDevices();
  }, [loadDevices]);

  const openInstallationDetail = async (id: string) => {
    setSelectedDevice(null);
    setInstallDetailLoading(true);
    try {
      const detail = await centralApi.getInstallationDetail(id);
      setSelectedInstall(detail);
    } catch (err) {
      setInstError(
        err instanceof CentralApiError ? err.message : 'Unable to load installation details.'
      );
    } finally {
      setInstallDetailLoading(false);
    }
  };

  const openDeviceDetail = async (id: string) => {
    setSelectedInstall(null);
    setDeviceDetailLoading(true);
    try {
      const detail = await centralApi.getDeviceDetail(id);
      setSelectedDevice(detail);
    } catch (err) {
      setDevError(err instanceof CentralApiError ? err.message : 'Unable to load device details.');
    } finally {
      setDeviceDetailLoading(false);
    }
  };

  const maxTrend = Math.max(
    1,
    ...(analytics?.registrationsOverTime.map((d) => d.testCount + d.productionCount) ?? [1])
  );

  return (
    <div className="space-y-6">
      {/* Scope Notice & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-central-border bg-central-surface px-4 py-3">
        <div className="text-xs text-central-ink-muted">
          <span className="font-semibold text-central-ink">Central-recorded installations:</span>{' '}
          {analytics?.dataScopeNote ??
            'Metrics reflect records reported to GymDeck Central, not public Microsoft Store or Google Play download totals.'}
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Installation trend window"
            value={trendDays}
            onChange={(e) => setTrendDays(Number(e.target.value))}
            className="rounded border border-central-border bg-white px-2.5 py-1.5 text-xs text-central-ink focus:border-central-accent focus:outline-none"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button
            type="button"
            onClick={() => {
              void loadAnalytics();
              void loadInstallations();
              void loadDevices();
            }}
            className="inline-flex items-center gap-1.5 rounded border border-central-border bg-white px-3 py-1.5 text-xs font-medium text-central-ink hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${analyticsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Analytics Error */}
      {analyticsError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{analyticsError}</span>
        </div>
      )}

      {/* 1. Summary Metrics */}
      <section aria-label="Installation Summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-lg border border-central-border bg-central-surface p-4">
          <div className="text-xs text-central-ink-subtle">Central-Recorded Installs</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-central-ink">
            {analytics ? analytics.summary.totalInstallations.toLocaleString() : '—'}
          </div>
        </div>
        <div className="rounded-lg border border-central-border bg-central-surface p-4">
          <div className="flex items-center justify-between text-xs text-central-ink-subtle">
            <span>Verified Production</span>
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
              PROD
            </span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-central-ink">
            {analytics ? analytics.summary.productionInstallations.toLocaleString() : '—'}
          </div>
        </div>
        <div className="rounded-lg border border-central-border bg-central-surface p-4">
          <div className="flex items-center justify-between text-xs text-central-ink-subtle">
            <span>Test / Pre-Release</span>
            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
              TEST
            </span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-central-ink">
            {analytics ? analytics.summary.testInstallations.toLocaleString() : '—'}
          </div>
        </div>
        <div className="rounded-lg border border-central-border bg-central-surface p-4">
          <div className="text-xs text-central-ink-subtle">Registered Devices</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-central-ink">
            {analytics ? analytics.summary.registeredDevices.toLocaleString() : '—'}
          </div>
        </div>
        <div className="rounded-lg border border-central-border bg-central-surface p-4">
          <div className="text-xs text-central-ink-subtle">Apps Represented</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-central-ink">
            {analytics ? `${analytics.summary.applicationsRepresented} / 3` : '—'}
          </div>
        </div>
      </section>

      {/* 2. Application Comparison & Version Intelligence */}
      {analytics && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {analytics.byApplication.map((app) => {
            const Icon = app.applicationKey === 'DESKTOP' ? Laptop : Smartphone;
            return (
              <div
                key={app.applicationKey}
                className="rounded-lg border border-central-border bg-central-surface p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-central-ink-muted" />
                    <div>
                      <div className="text-sm font-semibold text-central-ink">{app.displayName}</div>
                      <div className="text-[11px] text-central-ink-subtle">{app.primaryStore}</div>
                    </div>
                  </div>
                  <span className="rounded border border-central-border bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-central-ink-muted">
                    {app.lifecycleState}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-central-border pt-3 text-xs">
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Total</div>
                    <div className="font-mono font-semibold">{app.installations.total}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Prod</div>
                    <div className="font-mono font-semibold text-emerald-700">
                      {app.installations.production}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Test</div>
                    <div className="font-mono font-semibold text-amber-800">
                      {app.installations.test}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {analytics && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Version Distribution */}
          <section className="rounded-lg border border-central-border bg-central-surface p-5">
            <h2 className="mb-3 text-sm font-semibold text-central-ink">Version Distribution</h2>
            {analytics.byVersion.length === 0 ? (
              <div className="rounded border border-dashed border-central-border bg-slate-50/50 py-8 text-center text-xs text-central-ink-subtle">
                No version records available.
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                {analytics.byVersion.slice(0, 8).map((v) => (
                  <div
                    key={`${v.applicationKey}-${v.appVersion}-${v.releaseTrack}`}
                    className="flex items-center justify-between border-b border-central-border pb-1.5 last:border-0"
                  >
                    <div>
                      <span className="font-medium text-central-ink">{v.applicationKey}</span>{' '}
                      <span className="font-mono text-central-ink-muted">{v.appVersion}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          v.classification === 'PRODUCTION'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {v.releaseTrack}
                      </span>
                      <span className="font-mono font-semibold">{v.count}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Release Track & Platform Breakdown */}
          <section className="rounded-lg border border-central-border bg-central-surface p-5">
            <h2 className="mb-3 text-sm font-semibold text-central-ink">
              Tracks & Platforms
            </h2>
            {analytics.byReleaseTrack.length === 0 && analytics.byPlatform.length === 0 ? (
              <div className="rounded border border-dashed border-central-border bg-slate-50/50 py-8 text-center text-xs text-central-ink-subtle">
                No track or platform breakdowns yet.
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-central-ink-subtle">
                    By Release Track
                  </div>
                  <div className="space-y-1">
                    {analytics.byReleaseTrack.map((t) => (
                      <div key={t.releaseTrack} className="flex justify-between font-mono">
                        <span>{t.releaseTrack}</span>
                        <span>{t.total}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="border-t border-central-border pt-3">
                  <div className="mb-1.5 text-[11px] font-medium text-central-ink-subtle">
                    By Platform
                  </div>
                  <div className="space-y-1">
                    {analytics.byPlatform.map((p) => (
                      <div key={p.platform} className="flex justify-between font-mono">
                        <span>{p.platform}</span>
                        <span>{p.total}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Registrations Over Time */}
          <section className="rounded-lg border border-central-border bg-central-surface p-5">
            <h2 className="mb-3 text-sm font-semibold text-central-ink">
              Registrations ({trendDays}d)
            </h2>
            {analytics.registrationsOverTime.length === 0 ? (
              <div className="rounded border border-dashed border-central-border bg-slate-50/50 py-8 text-center text-xs text-central-ink-subtle">
                No installations recorded in the selected window.
              </div>
            ) : (
              <div className="flex h-36 items-end gap-1.5 border-b border-central-border pb-2">
                {analytics.registrationsOverTime.map((d) => {
                  const testPct = Math.round((d.testCount / maxTrend) * 100);
                  const prodPct = Math.round((d.productionCount / maxTrend) * 100);
                  return (
                    <div
                      key={d.date}
                      title={`${d.date}: ${d.productionCount} prod, ${d.testCount} test`}
                      className="flex flex-1 flex-col items-center justify-end gap-1"
                    >
                      <div
                        className="flex w-full max-w-[24px] flex-col justify-end overflow-hidden rounded-t bg-slate-100"
                        style={{ height: '108px' }}
                      >
                        {d.testCount > 0 && (
                          <div
                            className="w-full bg-slate-400"
                            style={{ height: `${Math.max(6, testPct)}%` }}
                          />
                        )}
                        {d.productionCount > 0 && (
                          <div
                            className="w-full bg-central-accent"
                            style={{ height: `${Math.max(6, prodPct)}%` }}
                          />
                        )}
                      </div>
                      <span className="font-mono text-[9px] text-central-ink-subtle">
                        {d.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 3. Installation Registry Table */}
      <section className="rounded-lg border border-central-border bg-central-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-central-ink">Installation Registry</h2>
            <p className="text-xs text-central-ink-subtle">
              Searchable, filterable Central-recorded installations
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                aria-label="Search installations"
                placeholder="Search ID, version, gym…"
                value={instSearch}
                onChange={(e) => {
                  setInstOffset(0);
                  setInstSearch(e.target.value);
                }}
                className="w-48 rounded border border-central-border bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-central-accent focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter installation application"
              value={instApp}
              onChange={(e) => {
                setInstOffset(0);
                setInstApp(e.target.value);
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="">All Apps</option>
              <option value="DESKTOP">Desktop</option>
              <option value="OWNER_MOBILE">Owner Mobile</option>
              <option value="MEMBER_MOBILE">Member Mobile</option>
            </select>

            <select
              aria-label="Filter installation platform"
              value={instPlatform}
              onChange={(e) => {
                setInstOffset(0);
                setInstPlatform(e.target.value);
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="">All Platforms</option>
              <option value="WINDOWS">Windows</option>
              <option value="MACOS">macOS</option>
              <option value="LINUX">Linux</option>
              <option value="ANDROID">Android</option>
              <option value="IOS">iOS</option>
            </select>

            <select
              aria-label="Filter installation release track"
              value={instTrack}
              onChange={(e) => {
                setInstOffset(0);
                setInstTrack(e.target.value);
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="">All Tracks</option>
              <option value="DEV">DEV</option>
              <option value="INTERNAL">INTERNAL</option>
              <option value="CLOSED_TEST">CLOSED_TEST</option>
              <option value="PRODUCTION">PRODUCTION</option>
            </select>

            <select
              aria-label="Filter installation environment"
              value={instEnv}
              onChange={(e) => {
                setInstOffset(0);
                setInstEnv(e.target.value);
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="">Test + Prod</option>
              <option value="PRODUCTION">Production only</option>
              <option value="TEST">Test only</option>
            </select>

            <input
              type="text"
              aria-label="Filter installation version"
              placeholder="Version…"
              value={instVersion}
              onChange={(e) => {
                setInstOffset(0);
                setInstVersion(e.target.value);
              }}
              className="w-24 rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            />

            <select
              aria-label="Sort installations"
              value={`${instSortBy}:${instSortOrder}`}
              onChange={(e) => {
                const [by, order] = e.target.value.split(':');
                setInstSortBy(by || 'lastHeartbeatAt');
                setInstSortOrder((order as 'asc' | 'desc') || 'desc');
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="lastHeartbeatAt:desc">Last Seen (Newest)</option>
              <option value="lastHeartbeatAt:asc">Last Seen (Oldest)</option>
              <option value="installedAt:desc">Registered (Newest)</option>
              <option value="appVersion:desc">Version (Desc)</option>
            </select>
          </div>
        </div>

        {instError && (
          <div className="mb-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {instError}
          </div>
        )}

        {instLoading ? (
          <div className="py-8 text-center text-xs text-central-ink-subtle">
            Loading installation registry…
          </div>
        ) : instItems.length === 0 ? (
          <div className="rounded border border-dashed border-central-border bg-slate-50/50 py-10 text-center text-xs text-central-ink-subtle">
            No installation records match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-central-border text-[11px] text-central-ink-subtle">
                  <th className="pb-2 font-medium">Installation ID</th>
                  <th className="pb-2 font-medium">Application</th>
                  <th className="pb-2 font-medium">Platform</th>
                  <th className="pb-2 font-medium">Version</th>
                  <th className="pb-2 font-medium">Track</th>
                  <th className="pb-2 font-medium">Environment</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Last Seen</th>
                  <th className="pb-2 text-right font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-central-border">
                {instItems.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-2 font-mono text-[11px] text-central-ink">
                      {row.installationId}
                    </td>
                    <td className="py-2 font-medium">{row.applicationKey}</td>
                    <td className="py-2 text-central-ink-muted">{row.platform}</td>
                    <td className="py-2 font-mono text-central-ink-muted">{row.appVersion}</td>
                    <td className="py-2 font-mono text-[11px]">{row.releaseTrack}</td>
                    <td className="py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          row.classification === 'PRODUCTION'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {row.classification}
                      </span>
                    </td>
                    <td className="py-2 text-central-ink-muted">{row.status}</td>
                    <td className="py-2 text-[11px] text-central-ink-subtle">
                      {fmtTime(row.lastHeartbeatAt)}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => void openInstallationDetail(row.id)}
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
            {instTotal === 0
              ? '0 installations'
              : `${instOffset + 1}–${Math.min(instOffset + instItems.length, instTotal)} of ${instTotal}`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={instOffset === 0}
              onClick={() => setInstOffset((p) => Math.max(0, p - instLimit))}
              aria-label="Previous installations page"
              className="rounded border border-central-border p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={instOffset + instItems.length >= instTotal}
              onClick={() => setInstOffset((p) => p + instLimit)}
              aria-label="Next installations page"
              className="rounded border border-central-border p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. Device Registry Table */}
      <section className="rounded-lg border border-central-border bg-central-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-central-ink-muted" />
            <div>
              <h2 className="text-sm font-semibold text-central-ink">Device Registry</h2>
              <p className="text-xs text-central-ink-subtle">
                Hardware/OS metadata without raw device fingerprint hashes
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              aria-label="Search devices"
              placeholder="Search model, OS, arch…"
              value={devSearch}
              onChange={(e) => {
                setDevOffset(0);
                setDevSearch(e.target.value);
              }}
              className="w-44 rounded border border-central-border bg-white px-2.5 py-1.5 text-xs"
            />
            <select
              aria-label="Filter device application"
              value={devApp}
              onChange={(e) => {
                setDevOffset(0);
                setDevApp(e.target.value);
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="">All Apps</option>
              <option value="DESKTOP">Desktop</option>
              <option value="OWNER_MOBILE">Owner Mobile</option>
              <option value="MEMBER_MOBILE">Member Mobile</option>
            </select>
            <select
              aria-label="Filter device platform"
              value={devPlatform}
              onChange={(e) => {
                setDevOffset(0);
                setDevPlatform(e.target.value);
              }}
              className="rounded border border-central-border bg-white px-2 py-1.5 text-xs"
            >
              <option value="">All Platforms</option>
              <option value="WINDOWS">Windows</option>
              <option value="MACOS">macOS</option>
              <option value="LINUX">Linux</option>
              <option value="ANDROID">Android</option>
              <option value="IOS">iOS</option>
            </select>
          </div>
        </div>

        {devError && (
          <div className="mb-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {devError}
          </div>
        )}

        {devLoading ? (
          <div className="py-8 text-center text-xs text-central-ink-subtle">
            Loading device registry…
          </div>
        ) : devItems.length === 0 ? (
          <div className="rounded border border-dashed border-central-border bg-slate-50/50 py-10 text-center text-xs text-central-ink-subtle">
            No device records match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-central-border text-[11px] text-central-ink-subtle">
                  <th className="pb-2 font-medium">Device ID</th>
                  <th className="pb-2 font-medium">Platform</th>
                  <th className="pb-2 font-medium">OS / Model</th>
                  <th className="pb-2 font-medium">Applications</th>
                  <th className="pb-2 font-medium">Installs</th>
                  <th className="pb-2 font-medium" title="Derived from linked installation heartbeats (24h window)">
                    Derived Status (24h)
                  </th>
                  <th className="pb-2 font-medium">Last Activity</th>
                  <th className="pb-2 text-right font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-central-border">
                {devItems.map((dev) => (
                  <tr key={dev.id} className="hover:bg-slate-50/70">
                    <td className="py-2 font-mono text-[11px] text-central-ink">
                      {dev.id.slice(0, 8)}…
                    </td>
                    <td className="py-2 font-medium">{dev.platform}</td>
                    <td className="py-2 text-central-ink-muted">
                      {dev.metadataComplete
                        ? `${dev.osVersion ?? '—'} · ${dev.deviceModel ?? '—'}`
                        : 'Incomplete metadata'}
                    </td>
                    <td className="py-2 font-mono text-[11px]">
                      {dev.associatedApplications.length > 0
                        ? dev.associatedApplications.join(', ')
                        : 'Unlinked'}
                    </td>
                    <td className="py-2 font-mono font-semibold">{dev.installationCount}</td>
                    <td className="py-2 text-central-ink-muted">{dev.derivedStatus}</td>
                    <td className="py-2 text-[11px] text-central-ink-subtle">
                      {fmtTime(dev.lastSeenAt)}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => void openDeviceDetail(dev.id)}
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
            {devTotal === 0
              ? '0 devices'
              : `${devOffset + 1}–${Math.min(devOffset + devItems.length, devTotal)} of ${devTotal}`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={devOffset === 0}
              onClick={() => setDevOffset((p) => Math.max(0, p - devLimit))}
              aria-label="Previous devices page"
              className="rounded border border-central-border p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={devOffset + devItems.length >= devTotal}
              onClick={() => setDevOffset((p) => p + devLimit)}
              aria-label="Next devices page"
              className="rounded border border-central-border p-1 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Installation Detail Drawer */}
      {(selectedInstall || installDetailLoading) && (
        <div
          role="dialog"
          aria-label="Installation Detail"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/30"
        >
          <div className="h-full w-full max-w-lg overflow-y-auto border-l border-central-border bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-central-border pb-3">
              <h3 className="text-sm font-semibold text-central-ink">Installation Detail</h3>
              <button
                type="button"
                aria-label="Close installation detail"
                onClick={() => setSelectedInstall(null)}
                className="rounded p-1 text-central-ink-subtle hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {installDetailLoading || !selectedInstall ? (
              <div className="py-10 text-center text-xs text-central-ink-subtle">
                Loading installation detail…
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-md border border-central-border bg-slate-50 p-3">
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Installation ID</div>
                    <div className="break-all font-mono font-medium">
                      {selectedInstall.installation.installationId}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Environment</div>
                    <div className="font-semibold">{selectedInstall.installation.classification}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Application</div>
                    <div>{selectedInstall.installation.applicationKey}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Version / Track</div>
                    <div className="font-mono">
                      {selectedInstall.installation.appVersion} ({selectedInstall.installation.releaseTrack})
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Registered</div>
                    <div>{fmtTime(selectedInstall.installation.installedAt)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Last Heartbeat</div>
                    <div>{fmtTime(selectedInstall.installation.lastHeartbeatAt)}</div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-1.5 font-semibold text-central-ink">Associated Device</h4>
                  {selectedInstall.device ? (
                    <div className="rounded-md border border-central-border p-3">
                      <div className="font-mono text-[11px]">{selectedInstall.device.id}</div>
                      <div className="mt-1 text-central-ink-muted">
                        {selectedInstall.device.platform} ·{' '}
                        {selectedInstall.device.osVersion ?? 'OS unavailable'} ·{' '}
                        {selectedInstall.device.deviceModel ?? 'Model unavailable'}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded border border-dashed border-central-border p-3 text-central-ink-subtle">
                      No device metadata linked to this installation.
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="mb-1.5 font-semibold text-central-ink">
                    Recent Telemetry Events ({selectedInstall.recentEvents.length})
                  </h4>
                  {selectedInstall.recentEvents.length === 0 ? (
                    <div className="rounded border border-dashed border-central-border p-3 text-central-ink-subtle">
                      No telemetry events recorded for this installation.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedInstall.recentEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-center justify-between rounded border border-central-border px-2.5 py-1.5"
                        >
                          <span className="font-mono text-[11px]">{ev.eventType}</span>
                          <span className="text-[11px] text-central-ink-subtle">
                            {fmtTime(ev.occurredAt)}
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

      {/* Device Detail Drawer */}
      {(selectedDevice || deviceDetailLoading) && (
        <div
          role="dialog"
          aria-label="Device Detail"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/30"
        >
          <div className="h-full w-full max-w-lg overflow-y-auto border-l border-central-border bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-central-border pb-3">
              <h3 className="text-sm font-semibold text-central-ink">Device Detail</h3>
              <button
                type="button"
                aria-label="Close device detail"
                onClick={() => setSelectedDevice(null)}
                className="rounded p-1 text-central-ink-subtle hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {deviceDetailLoading || !selectedDevice ? (
              <div className="py-10 text-center text-xs text-central-ink-subtle">
                Loading device detail…
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-md border border-central-border bg-slate-50 p-3">
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Device ID</div>
                    <div className="break-all font-mono font-medium">
                      {selectedDevice.device.id}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Platform / Arch</div>
                    <div>
                      {selectedDevice.device.platform} /{' '}
                      {selectedDevice.device.architecture ?? 'Unavailable'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">OS Version</div>
                    <div>{selectedDevice.device.osVersion ?? 'Unavailable'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Device Model</div>
                    <div>{selectedDevice.device.deviceModel ?? 'Unavailable'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">First Seen</div>
                    <div>{fmtTime(selectedDevice.device.firstSeenAt)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-central-ink-subtle">Last Activity</div>
                    <div>{fmtTime(selectedDevice.device.lastSeenAt)}</div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-1.5 font-semibold text-central-ink">
                    Associated Installations ({selectedDevice.installations.length})
                  </h4>
                  {selectedDevice.installations.length === 0 ? (
                    <div className="rounded border border-dashed border-central-border p-3 text-central-ink-subtle">
                      No installations linked to this device.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedDevice.installations.map((inst) => (
                        <div
                          key={inst.id}
                          className="rounded border border-central-border px-3 py-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[11px] font-medium">
                              {inst.installationId}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                inst.classification === 'PRODUCTION'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {inst.classification}
                            </span>
                          </div>
                          <div className="mt-1 text-central-ink-subtle">
                            {inst.applicationKey} · {inst.appVersion} ({inst.releaseTrack})
                          </div>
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

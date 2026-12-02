import React, { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw, Server, Settings, ShieldAlert } from 'lucide-react';
import { centralApi } from '../api/centralClient';
import { useCentralAuth } from '../auth/AuthContext';

interface EngineeringOverview {
  checkedAt: string;
  components: {
    backendApi: { status: string };
    centralDatabase: { status: string; latencyMs: number | null; appliedMigrations: number };
    distributionSigning: { status: string };
    objectStorage: { status: string };
    backgroundWorker: { status: string };
  };
  installations: {
    total: number;
    active: number;
    inactive: number;
    testCount: number;
    prodCount: number;
  };
  modules: {
    campaignsCount: number;
    distributionsCount: number;
    contentItemsCount: number;
  };
}

interface EngineeringConfig {
  environment: string;
  centralDatabaseConfigured: boolean;
  ed25519SigningConfigured: boolean;
  activePublicSigningKeys: number;
  objectStorageProvider: string;
  emailProvider: string;
  backgroundWorker: string;
}

const STATUS_STYLE: Record<string, string> = {
  HEALTHY: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  DEGRADED: 'bg-amber-50 text-amber-800 border-amber-200',
  UNAVAILABLE: 'bg-red-50 text-red-700 border-red-200',
  NOT_CONFIGURED: 'bg-slate-100 text-slate-600 border-slate-200',
  UNKNOWN: 'bg-slate-100 text-slate-500 border-slate-200',
};

export const EngineeringHealthPage: React.FC = () => {
  const { admin } = useCentralAuth();
  const perms = new Set(admin?.permissions ?? []);
  const canReleases = perms.has('central.engineering.releases.read');
  const canEvents = perms.has('central.engineering.events.read');
  const canConfig = perms.has('central.engineering.configuration.read');

  const [tab, setTab] = useState<'overview' | 'releases' | 'events' | 'config'>('overview');
  const [overview, setOverview] = useState<EngineeringOverview | null>(null);
  const [releases, setReleases] = useState<{ applications: any[]; releases: any[] } | null>(null);
  const [events, setEvents] = useState<{ telemetryEvents: any[]; securityAuditEvents: any[] } | null>(
    null
  );
  const [config, setConfig] = useState<EngineeringConfig | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const ov = await centralApi.get<{ success: boolean; data: EngineeringOverview }>(
        '/v1/central/engineering/overview'
      );
      setOverview(ov.data);

      if (canReleases) {
        const rel = await centralApi.get<{ success: boolean; data: any }>(
          '/v1/central/engineering/releases'
        );
        setReleases(rel.data);
      }
      if (canEvents) {
        const ev = await centralApi.get<{ success: boolean; data: any }>(
          '/v1/central/engineering/events'
        );
        setEvents(ev.data);
      }
      if (canConfig) {
        const cfg = await centralApi.get<{ success: boolean; data: EngineeringConfig }>(
          '/v1/central/engineering/configuration'
        );
        setConfig(cfg.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Engineering & System Health');
    }
  }, [canConfig, canEvents, canReleases]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Engineering & System Health
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live database health, application release intelligence, operational events, and
            redacted configuration status.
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

      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('overview')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
            tab === 'overview'
              ? 'border-[#F4511E] text-[#F4511E]'
              : 'border-transparent text-slate-500'
          }`}
        >
          System Overview
        </button>
        {canReleases && (
          <button
            type="button"
            onClick={() => setTab('releases')}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === 'releases'
                ? 'border-[#F4511E] text-[#F4511E]'
                : 'border-transparent text-slate-500'
            }`}
          >
            Applications & Releases
          </button>
        )}
        {canEvents && (
          <button
            type="button"
            onClick={() => setTab('events')}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === 'events'
                ? 'border-[#F4511E] text-[#F4511E]'
                : 'border-transparent text-slate-500'
            }`}
          >
            Operational Events
          </button>
        )}
        {canConfig && (
          <button
            type="button"
            onClick={() => setTab('config')}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === 'config'
                ? 'border-[#F4511E] text-[#F4511E]'
                : 'border-transparent text-slate-500'
            }`}
          >
            Configuration Status
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {tab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {Object.entries(overview.components).map(([key, val]) => (
              <div key={key} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-medium text-slate-500">{key}</div>
                <span
                  className={`mt-2 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    STATUS_STYLE[val.status] ?? STATUS_STYLE.UNKNOWN
                  }`}
                >
                  {val.status}
                </span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Total Installations</div>
              <div className="mt-1 text-2xl font-semibold">{overview.installations.total}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Active</div>
              <div className="mt-1 text-2xl font-semibold">{overview.installations.active}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Production</div>
              <div className="mt-1 text-2xl font-semibold">{overview.installations.prodCount}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Test</div>
              <div className="mt-1 text-2xl font-semibold">{overview.installations.testCount}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Applied Migrations</div>
              <div className="mt-1 text-2xl font-semibold">
                {overview.components.centralDatabase.appliedMigrations}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'releases' && releases && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Application</th>
                <th className="px-4 py-3">Primary Store</th>
                <th className="px-4 py-3">Publication Status</th>
                <th className="px-4 py-3">Current Version</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {releases.applications.map((app) => (
                <tr key={app.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{app.displayName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{app.primaryStore}</td>
                  <td className="px-4 py-3 text-xs font-medium">{app.publicationStatus}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {app.currentVersion ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'events' && events && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Resource</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.securityAuditEvents.map((ev) => (
                <tr key={ev.id}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-900">{ev.action}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{ev.resourceType}</td>
                  <td className="px-4 py-3 text-xs font-medium">{ev.outcome}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(ev.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'config' && config && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {Object.entries(config).map(([k, v]) => (
            <div
              key={k}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4"
            >
              <span className="font-mono text-xs text-slate-600">{k}</span>
              <span className="text-sm font-medium text-slate-900">{String(v)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

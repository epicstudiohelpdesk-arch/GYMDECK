import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Shield, UserPlus, XCircle } from 'lucide-react';
import { centralApi } from '../api/centralClient';
import { useCentralAuth } from '../auth/AuthContext';

interface AdminItem {
  id: string;
  email: string;
  fullName: string;
  roleKey: string;
  status: string;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export const CompanyAdministrationPage: React.FC = () => {
  const { admin } = useCentralAuth();
  const perms = new Set(admin?.permissions ?? []);
  const canInvite = perms.has('central.company.admins.invite');
  const canSuspend = perms.has('central.company.admins.suspend');
  const canRoles = perms.has('central.company.roles.read');
  const canSessions = perms.has('central.company.sessions.read');
  const canRevokeSession = perms.has('central.company.sessions.revoke');
  const canAudit = perms.has('central.company.audit.read');

  const [tab, setTab] = useState<'admins' | 'roles' | 'sessions' | 'audit'>('admins');
  const [admins, setAdmins] = useState<AdminItem[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [audits, setAudits] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('ANALYST');

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const ad = await centralApi.get<{ success: boolean; data: { items: AdminItem[] } }>(
        '/v1/central/company/admins'
      );
      setAdmins(ad.data.items);
      if (canRoles) {
        const r = await centralApi.get<{ success: boolean; data: any[] }>(
          '/v1/central/company/roles'
        );
        setRoles(r.data);
      }
      if (canSessions) {
        const s = await centralApi.get<{ success: boolean; data: any[] }>(
          '/v1/central/company/sessions'
        );
        setSessions(s.data);
      }
      if (canAudit) {
        const a = await centralApi.get<{ success: boolean; data: any[] }>(
          '/v1/central/company/audit'
        );
        setAudits(a.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Company Administration');
    }
  }, [canAudit, canRoles, canSessions]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await centralApi.post('/v1/central/company/admins/invite', {
        email: inviteEmail,
        fullName: inviteName,
        roleKey: inviteRole,
      });
      setInviteEmail('');
      setInviteName('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to invite administrator');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Company Administration
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Internal GymDeck Central administrators, RBAC role matrix, active sessions, and
            immutable audit history.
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
          onClick={() => setTab('admins')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
            tab === 'admins'
              ? 'border-[#F4511E] text-[#F4511E]'
              : 'border-transparent text-slate-500'
          }`}
        >
          Administrators ({admins.length})
        </button>
        {canRoles && (
          <button
            type="button"
            onClick={() => setTab('roles')}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === 'roles'
                ? 'border-[#F4511E] text-[#F4511E]'
                : 'border-transparent text-slate-500'
            }`}
          >
            Roles & Permissions
          </button>
        )}
        {canSessions && (
          <button
            type="button"
            onClick={() => setTab('sessions')}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === 'sessions'
                ? 'border-[#F4511E] text-[#F4511E]'
                : 'border-transparent text-slate-500'
            }`}
          >
            Sessions ({sessions.length})
          </button>
        )}
        {canAudit && (
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === 'audit'
                ? 'border-[#F4511E] text-[#F4511E]'
                : 'border-transparent text-slate-500'
            }`}
          >
            Audit History
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {tab === 'admins' && (
        <div className="space-y-4">
          {canInvite && (
            <form
              onSubmit={handleInvite}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4"
            >
              <input
                required
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="admin@gymdeck.internal"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Full Name"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="ANALYST">ANALYST</option>
                <option value="CUSTOMER_OPERATIONS">CUSTOMER_OPERATIONS</option>
                <option value="MARKETING_ADMIN">MARKETING_ADMIN</option>
                <option value="ENGINEERING_ADMIN">ENGINEERING_ADMIN</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F4511E] px-4 py-2 text-sm font-medium text-white"
              >
                <UserPlus className="h-4 w-4" />
                Create Invite
              </button>
            </form>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Administrator</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">MFA</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {admins.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{a.fullName}</div>
                      <div className="text-xs text-slate-500">{a.email}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{a.roleKey}</td>
                    <td className="px-4 py-3 text-xs font-medium">{a.status}</td>
                    <td className="px-4 py-3 text-xs">{a.mfaEnabled ? 'Enabled' : 'Pending'}</td>
                    <td className="px-4 py-3 text-right">
                      {canSuspend && a.id !== admin?.id && (
                        <button
                          type="button"
                          onClick={async () => {
                            await centralApi.post(
                              `/v1/central/company/admins/${a.id}/${
                                a.status === 'SUSPENDED' ? 'reactivate' : 'suspend'
                              }`,
                              {}
                            );
                            await loadData();
                          }}
                          className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {a.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'roles' && (
        <div className="space-y-3">
          {roles.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <Shield className="h-4 w-4 text-[#F4511E]" />
                {r.roleKey}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(r.permissions ?? []).map((p: string) => (
                  <span
                    key={p}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'sessions' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">MFA</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 text-xs">{s.adminEmail}</td>
                  <td className="px-4 py-3 text-xs">
                    {s.mfaVerifiedAt ? 'Verified' : 'Unverified'}
                  </td>
                  <td className="px-4 py-3 text-xs">{s.revokedAt ? 'Revoked' : 'Active'}</td>
                  <td className="px-4 py-3 text-right">
                    {canRevokeSession && !s.revokedAt && (
                      <button
                        type="button"
                        onClick={async () => {
                          await centralApi.post(`/v1/central/company/sessions/${s.id}/revoke`, {});
                          await loadData();
                        }}
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs text-red-700"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Revoke
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'audit' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {audits.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-mono text-xs">{a.action}</td>
                  <td className="px-4 py-3 text-xs">{a.actorEmail ?? a.actorRoleKey}</td>
                  <td className="px-4 py-3 text-xs">{a.outcome}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(a.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

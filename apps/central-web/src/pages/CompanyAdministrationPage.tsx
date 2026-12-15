import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Shield, UserPlus, XCircle } from 'lucide-react';
import { centralApi } from '../api/centralClient';
import { useCentralAuth } from '../auth/AuthContext';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardHeader,
  DataTable,
  EmptyState,
  Select,
  TableHead,
  TableShell,
  Tabs,
  Td,
  Th,
  Tr,
} from '../components/ui';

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
  const [loading, setLoading] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('ANALYST');

  const loadData = useCallback(async () => {
    setError(null);
    setLoading(true);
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
    } finally {
      setLoading(false);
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

  const tabItems = [
    { id: 'admins' as const, label: 'Administrators', count: admins.length },
    ...(canRoles ? [{ id: 'roles' as const, label: 'Roles & Permissions', count: roles.length }] : []),
    ...(canSessions ? [{ id: 'sessions' as const, label: 'Sessions', count: sessions.length }] : []),
    ...(canAudit ? [{ id: 'audit' as const, label: 'Audit History', count: audits.length }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs items={tabItems} value={tab} onChange={setTab} />
        <Button
          variant="secondary"
          size="sm"
          loading={loading}
          onClick={() => void loadData()}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh
        </Button>
      </div>

      {error && (
        <Banner tone="error" title="Administration Error">
          {error}
        </Banner>
      )}

      {tab === 'admins' && (
        <div className="space-y-4">
          {canInvite && (
            <Card padding="sm">
              <form
                onSubmit={handleInvite}
                className="grid grid-cols-1 gap-3 sm:grid-cols-4"
              >
                <input
                  required
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="admin@gymdeck.internal"
                  className="central-input"
                />
                <input
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Full Name"
                  className="central-input"
                />
                <Select
                  size="md"
                  className="w-full"
                  value={inviteRole}
                  onChange={setInviteRole}
                  options={[
                    { value: 'ANALYST', label: 'ANALYST' },
                    { value: 'CUSTOMER_OPERATIONS', label: 'CUSTOMER_OPERATIONS' },
                    { value: 'MARKETING_ADMIN', label: 'MARKETING_ADMIN' },
                    { value: 'ENGINEERING_ADMIN', label: 'ENGINEERING_ADMIN' },
                    { value: 'SUPER_ADMIN', label: 'SUPER_ADMIN' },
                  ]}
                />
                <Button
                  type="submit"
                  variant="primary"
                  leftIcon={<UserPlus className="h-4 w-4" />}
                >
                  Create Invite
                </Button>
              </form>
            </Card>
          )}

          <TableShell>
            {admins.length === 0 ? (
              <div className="p-6">
                <EmptyState title="No administrators" description="Invite an operator to get started." />
              </div>
            ) : (
              <DataTable>
                <TableHead>
                  <tr>
                    <Th>Administrator</Th>
                    <Th>Role</Th>
                    <Th>Status</Th>
                    <Th>MFA</Th>
                    <Th className="text-right">Action</Th>
                  </tr>
                </TableHead>
                <tbody>
                  {admins.map((a) => (
                    <Tr key={a.id}>
                      <Td>
                        <div className="font-bold text-central-ink">{a.fullName}</div>
                        <div className="text-[11px] font-mono text-central-muted">{a.email}</div>
                      </Td>
                      <Td>
                        <Badge tone="obsidian" mono>
                          {a.roleKey}
                        </Badge>
                      </Td>
                      <Td>
                        <Badge tone={a.status === 'ACTIVE' ? 'emerald' : 'amber'} dot>
                          {a.status}
                        </Badge>
                      </Td>
                      <Td>
                        <Badge tone={a.mfaEnabled ? 'emerald' : 'amber'}>
                          {a.mfaEnabled ? 'Enabled' : 'Pending'}
                        </Badge>
                      </Td>
                      <Td className="text-right">
                        {canSuspend && a.id !== admin?.id && (
                          <Button
                            variant="secondary"
                            size="xs"
                            onClick={async () => {
                              await centralApi.post(
                                `/v1/central/company/admins/${a.id}/${
                                  a.status === 'SUSPENDED' ? 'reactivate' : 'suspend'
                                }`,
                                {}
                              );
                              await loadData();
                            }}
                          >
                            {a.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
                          </Button>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </DataTable>
            )}
          </TableShell>
        </div>
      )}

      {tab === 'roles' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {roles.map((r) => (
            <Card key={r.id}>
              <CardHeader
                icon={<Shield className="h-4 w-4 text-central-accent" />}
                title={<span className="font-mono">{r.roleKey}</span>}
                subtitle={`${(r.permissions ?? []).length} assigned capabilities`}
              />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(r.permissions ?? []).map((p: string) => (
                  <Badge key={p} tone="neutral" mono>
                    {p}
                  </Badge>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'sessions' && (
        <TableShell>
          {sessions.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No sessions" description="No active or recent admin sessions." />
            </div>
          ) : (
            <DataTable>
              <TableHead>
                <tr>
                  <Th>Admin</Th>
                  <Th>MFA</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </TableHead>
              <tbody>
                {sessions.map((s) => (
                  <Tr key={s.id}>
                    <Td className="font-mono text-xs">{s.adminEmail}</Td>
                    <Td>
                      <Badge tone={s.mfaVerifiedAt ? 'emerald' : 'amber'}>
                        {s.mfaVerifiedAt ? 'Verified' : 'Unverified'}
                      </Badge>
                    </Td>
                    <Td>
                      <Badge tone={s.revokedAt ? 'red' : 'emerald'} dot>
                        {s.revokedAt ? 'Revoked' : 'Active'}
                      </Badge>
                    </Td>
                    <Td className="text-right">
                      {canRevokeSession && !s.revokedAt && (
                        <Button
                          variant="danger"
                          size="xs"
                          leftIcon={<XCircle className="h-3.5 w-3.5" />}
                          onClick={async () => {
                            await centralApi.post(`/v1/central/company/sessions/${s.id}/revoke`, {});
                            await loadData();
                          }}
                        >
                          Revoke
                        </Button>
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </TableShell>
      )}

      {tab === 'audit' && (
        <TableShell>
          {audits.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No audit history" description="No administrative audit events recorded." />
            </div>
          ) : (
            <DataTable>
              <TableHead>
                <tr>
                  <Th>Action</Th>
                  <Th>Actor</Th>
                  <Th>Outcome</Th>
                  <Th className="text-right">Timestamp</Th>
                </tr>
              </TableHead>
              <tbody>
                {audits.map((a) => (
                  <Tr key={a.id}>
                    <Td className="font-mono text-xs font-semibold">{a.action}</Td>
                    <Td className="text-xs text-central-muted">{a.actorEmail ?? a.actorRoleKey}</Td>
                    <Td>
                      <Badge tone={a.outcome === 'SUCCESS' ? 'emerald' : 'red'} dot>
                        {a.outcome}
                      </Badge>
                    </Td>
                    <Td className="text-right font-mono text-xs text-central-muted">
                      {new Date(a.createdAt).toLocaleString()}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </TableShell>
      )}
    </div>
  );
};

import React from 'react';
import {
  Activity,
  AppWindow,
  Building2,
  FileText,
  LayoutDashboard,
  Megaphone,
  Send,
  Shield,
  LogOut,
  ShieldCheck,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { CentralModuleId, CentralNavItem, getVisibleNavItems } from '../auth/permissions';
import { useCentralAuth } from '../auth/AuthContext';

const MODULE_ICONS: Record<CentralModuleId, React.ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  installations: AppWindow,
  owners: Users,
  gyms: Building2,
  consents: ShieldCheck,
  'ad-studio': Megaphone,
  marketplace: ShoppingBag,
  distribution: Send,
  content: FileText,
  engineering: Activity,
  administration: Shield,
};

const GROUP_LABELS: Record<CentralNavItem['group'], string> = {
  ECOSYSTEM: 'Ecosystem',
  GROWTH: 'Growth & Content',
  OPERATIONS: 'Engineering & Admin',
};

interface CentralShellProps {
  activeModule: CentralModuleId;
  onSelectModule: (id: CentralModuleId) => void;
  pageTitle: string;
  pageSubtitle?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export const CentralShell: React.FC<CentralShellProps> = ({
  activeModule,
  onSelectModule,
  pageTitle,
  pageSubtitle,
  headerActions,
  children,
}) => {
  const { admin, logout } = useCentralAuth();
  const visibleItems = getVisibleNavItems(admin?.permissions ?? []);

  const groups: Array<CentralNavItem['group']> = ['ECOSYSTEM', 'GROWTH', 'OPERATIONS'];

  return (
    <div className="flex min-h-screen bg-central-bg text-central-ink">
      {/* Persistent Sidebar */}
      <aside className="flex w-64 shrink-0 flex-col border-r border-central-border bg-central-surface">
        <div className="flex h-16 items-center gap-2.5 border-b border-central-border px-5">
          <div className="h-2.5 w-2.5 rounded-sm bg-central-accent" />
          <div>
            <div className="text-sm font-semibold tracking-tight text-central-ink">
              GymDeck Central
            </div>
            <div className="text-[11px] text-central-ink-subtle">Internal Control Centre</div>
          </div>
        </div>

        <nav aria-label="GymDeck Central Navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {groups.map((group) => {
            const items = visibleItems.filter((item) => item.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group}>
                <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-central-ink-subtle">
                  {GROUP_LABELS[group]}
                </div>
                <ul className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = MODULE_ICONS[item.id];
                    const isActive = item.id === activeModule;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => onSelectModule(item.id)}
                          className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                            isActive
                              ? 'bg-central-accent-soft text-central-accent'
                              : 'text-central-ink-muted hover:bg-slate-50 hover:text-central-ink'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0" />
                            <span>{item.label}</span>
                          </span>
                          {!item.implemented && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-normal text-central-ink-subtle">
                              {item.plannedPhase}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Session-aware account footer */}
        <div className="border-t border-central-border p-3">
          <div className="mb-2.5 rounded-md border border-central-border bg-slate-50/70 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-medium text-central-ink">
                {admin?.fullName}
              </span>
              <span
                title="MFA Verified Session"
                className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700"
              >
                <ShieldCheck className="h-3 w-3" />
                MFA
              </span>
            </div>
            <div className="truncate text-[11px] text-central-ink-subtle">{admin?.email}</div>
            <div className="mt-1 font-mono text-[10px] text-central-ink-muted">
              {admin?.roleKey}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-central-border bg-white px-3 py-1.5 text-xs font-medium text-central-ink-muted transition-colors hover:bg-slate-50 hover:text-central-ink"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-4 border-b border-central-border bg-central-surface px-8 py-3">
          <div>
            <h1 className="text-base font-semibold tracking-tight text-central-ink">
              {pageTitle}
            </h1>
            {pageSubtitle && (
              <p className="text-xs text-central-ink-subtle">{pageSubtitle}</p>
            )}
          </div>
          {headerActions && <div className="flex items-center gap-3">{headerActions}</div>}
        </header>

        <main className="flex-1 p-8">{children}</main>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  ChevronLeft,
  ChevronRight,
  Command,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Search,
  Server,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  CentralModuleId,
  CentralNavItem,
  getVisibleNavItems,
} from '../auth/permissions';
import { useCentralAuth } from '../auth/AuthContext';

const MODULE_ICONS: Record<CentralModuleId, React.ReactNode> = {
  overview: <LayoutDashboard className="w-4 h-4" />,
  installations: <Server className="w-4 h-4" />,
  owners: <Users className="w-4 h-4" />,
  gyms: <Building2 className="w-4 h-4" />,
  consents: <ShieldCheck className="w-4 h-4" />,
  'ad-studio': <Megaphone className="w-4 h-4" />,
  'shop-studio': <Package className="w-4 h-4" />,
  logistics: <Truck className="w-4 h-4" />,
  marketplace: <ShoppingBag className="w-4 h-4" />,
  distribution: <Store className="w-4 h-4" />,
  content: <FileText className="w-4 h-4" />,
  engineering: <Activity className="w-4 h-4" />,
  administration: <Lock className="w-4 h-4" />,
};

const GROUP_LABELS: Record<CentralNavItem['group'], string> = {
  ECOSYSTEM: 'Ecosystem',
  GROWTH: 'Growth & Brand',
  OPERATIONS: 'Operations & Sec',
};

interface CentralShellProps {
  activeModule: CentralModuleId;
  onSelectModule: (id: CentralModuleId) => void;
  pageTitle: string;
  pageSubtitle?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export function CentralShell({
  activeModule,
  onSelectModule,
  pageTitle,
  pageSubtitle,
  headerActions,
  children,
}: CentralShellProps) {
  const { admin, logout } = useCentralAuth();
  const visibleItems = useMemo(
    () => getVisibleNavItems(admin?.permissions ?? []),
    [admin?.permissions],
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const paletteInputRef = useRef<HTMLInputElement>(null);

  const grouped = useMemo(() => {
    const groups: Record<CentralNavItem['group'], CentralNavItem[]> = {
      ECOSYSTEM: [],
      GROWTH: [],
      OPERATIONS: [],
    };
    for (const item of visibleItems) {
      groups[item.group].push(item);
    }
    return groups;
  }, [visibleItems]);

  const filteredItems = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    if (!q) return visibleItems;
    return visibleItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        GROUP_LABELS[item.group].toLowerCase().includes(q),
    );
  }, [paletteQuery, visibleItems]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (paletteOpen) {
      setPaletteQuery('');
      setTimeout(() => paletteInputRef.current?.focus(), 20);
    }
  }, [paletteOpen]);

  const handleSelect = (id: CentralModuleId) => {
    onSelectModule(id);
    setMobileOpen(false);
    setPaletteOpen(false);
  };

  const renderNavContent = (collapsed: boolean) => (
    <>
      <div
        className={`border-b border-central-obsidian-border flex items-center ${
          collapsed ? 'justify-center px-2 py-4' : 'justify-between px-4 py-4'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-central-accent to-orange-600 text-white font-extrabold flex items-center justify-center text-sm shadow-sm shrink-0">
            GD
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-white tracking-tight truncate">
                GymDeck Central
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Control Centre
              </div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          className="hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-central-obsidian-elevated border border-central-obsidian-border text-xs text-slate-400 hover:text-white hover:border-slate-600 transition"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span>Quick jump...</span>
            </span>
            <kbd className="inline-flex items-center gap-0.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-slate-300">
              ⌘K
            </kbd>
          </button>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {(Object.keys(grouped) as CentralNavItem['group'][]).map((groupKey) => {
          const items = grouped[groupKey];
          if (items.length === 0) return null;
          return (
            <div key={groupKey}>
              {!collapsed && (
                <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  {GROUP_LABELS[groupKey]}
                </div>
              )}
              <div className="space-y-1">
                {items.map((item) => {
                  const isActive = item.id === activeModule;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      title={collapsed ? item.label : undefined}
                      className={[
                        'group relative w-full flex items-center rounded-xl text-left text-xs font-semibold transition-all duration-150',
                        collapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2.5',
                        isActive
                          ? 'bg-central-accent text-white shadow-sm'
                          : 'text-slate-300 hover:bg-white/[0.07] hover:text-white',
                      ].join(' ')}
                    >
                      <span
                        className={`shrink-0 ${
                          isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
                        }`}
                      >
                        {MODULE_ICONS[item.id]}
                      </span>
                      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                      {!collapsed && !item.implemented && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {item.plannedPhase}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-central-obsidian-border p-3 bg-central-obsidian-elevated/60">
        {!collapsed && admin && (
          <div className="flex items-center gap-2.5 px-2 py-1.5 mb-2">
            <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center text-xs font-extrabold text-white shrink-0">
              {(admin.fullName || admin.email || 'A').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">{admin.fullName}</div>
              <div className="text-[11px] text-slate-400 truncate">{admin.email}</div>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => void logout()}
          title="Sign out"
          className={`w-full flex items-center justify-center gap-2 rounded-xl border border-central-obsidian-border bg-white/[0.04] hover:bg-white/[0.1] text-slate-200 text-xs font-semibold transition ${
            collapsed ? 'p-2.5' : 'px-3 py-2'
          }`}
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex bg-central-canvas text-central-ink">
      {/* Desktop Obsidian Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-central-obsidian border-r border-central-obsidian-border transition-all duration-200 sticky top-0 h-screen ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderNavContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-central-obsidian/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-central-obsidian flex flex-col h-full shadow-modal">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3.5 right-3 rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
            {renderNavContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-central-border px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-central-border bg-white text-central-ink hover:bg-central-surface-subtle"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-central-ink truncate">
                  {pageTitle}
                </h1>
              </div>
              {pageSubtitle && (
                <p className="text-xs text-central-muted truncate mt-0.5">{pageSubtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-central-border bg-central-surface-subtle/80 hover:bg-white hover:border-central-border-strong text-xs font-semibold text-central-muted hover:text-central-ink transition"
            >
              <Command className="w-3.5 h-3.5" />
              <span>Jump</span>
              <kbd className="rounded bg-white border border-central-border px-1.5 py-0.5 text-[10px] font-mono text-central-muted">
                ⌘K
              </kbd>
            </button>
            {headerActions}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Quick Jump Command Palette */}
      {paletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-central-obsidian/70 backdrop-blur-xs"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-central-border shadow-modal overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-central-border">
              <Search className="w-4 h-4 text-central-muted shrink-0" />
              <input
                ref={paletteInputRef}
                type="text"
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                onKeyDown={(e) => {
                  const first = filteredItems[0];
                  if (e.key === 'Enter' && first) {
                    handleSelect(first.id);
                  }
                }}
                placeholder="Jump to a Central module..."
                className="flex-1 bg-transparent text-sm text-central-ink placeholder:text-central-muted focus:outline-none"
              />
              <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
                ESC
              </kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {filteredItems.length === 0 ? (
                <div className="py-8 text-center text-xs text-central-muted">
                  No matching modules for &ldquo;{paletteQuery}&rdquo;.
                </div>
              ) : (
                filteredItems.map((item) => {
                  const active = item.id === activeModule;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={[
                        'w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition',
                        active
                          ? 'bg-orange-50 text-central-ink border border-orange-200'
                          : 'hover:bg-central-surface-subtle text-central-ink',
                      ].join(' ')}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-central-accent text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {MODULE_ICONS[item.id]}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{item.label}</div>
                          <div className="text-[11px] text-central-muted truncate">
                            {item.summary}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-central-muted shrink-0">
                        {GROUP_LABELS[item.group]}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

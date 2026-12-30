import { useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import * as Icons from 'lucide-react';
import { ChevronLeft, ChevronRight, Keyboard, Loader2, LogOut, Menu, Moon, Plus, Search, Sun, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { getFyStartYear } from '../../utils/period';
import CommandPalette from './CommandPalette';
import ShortcutsModal from './ShortcutsModal';

const NAV_SHORTCUT_BY_PATH = {
  '/': 'Alt+1',
  '/sales': 'Alt+2',
  '/estimates': 'Alt+3',
  '/purchases': 'Alt+4',
  '/payments': 'Alt+5',
  '/expenses': 'Alt+6',
  '/parties': 'Alt+7',
  '/items': 'Alt+8',
  '/reports': 'Alt+9',
};

export default function AppShell() {
  const { user, logout, loggingOut, can } = useAuth();
  const { siteSettings, setSiteSettings, publicBusiness } = useSettings();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
    setQuickMenuOpen(false);
  }, [location.pathname]);

  const visibleItems = useMemo(() => {
    const LEGACY_SETTINGS_IDS = new Set(['business-settings', 'site-settings', 'rbac']);
    const rawItems = siteSettings?.sidebarItems || [];
    const normalized = [];
    let addedUnifiedSettings = false;
    let hasTaxItem = false;
    for (const item of rawItems) {
      if (item.id === 'tax') {
        hasTaxItem = true;
        normalized.push(item);
      } else if (item.id === 'settings' || LEGACY_SETTINGS_IDS.has(item.id)) {
        if (!addedUnifiedSettings) {
          addedUnifiedSettings = true;
          normalized.push(
            item.id === 'settings'
              ? item
              : {
                  id: 'settings',
                  label: 'Settings',
                  path: '/settings',
                  icon: 'Settings',
                  group: item.group || 'Administration',
                  permissionModule: 'settings',
                  visible: true,
                  order: item.order ?? 17,
                }
          );
        }
      } else {
        normalized.push(item);
      }
    }
    if (!hasTaxItem && normalized.length > 0) {
      const sIdx = normalized.findIndex((i) => i.id === 'settings');
      const taxItem = {
        id: 'tax',
        label: 'Tax Overview',
        path: '/tax',
        icon: 'Landmark',
        group: 'Reports',
        permissionModule: 'reports',
        visible: true,
        order: 16,
        requiresTaxCenter: true,
      };
      if (sIdx >= 0) normalized.splice(sIdx, 0, taxItem);
      else normalized.push(taxItem);
    }
    return normalized
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .filter((item) => {
        if (!item.visible) return false;
        if (item.requiresMultiWarehouse && !publicBusiness?.enableMultiWarehouse) return false;
        if (item.requiresTaxCenter && publicBusiness?.enableTaxCenter === false) return false;
        if (item.permissionModule === 'settings') {
          return can('businessSettings', 'view') || can('siteSettings', 'view') || can('rbac', 'view');
        }
        return can(item.permissionModule, 'view');
      })
      .map((item) => ({ ...item, shortcut: NAV_SHORTCUT_BY_PATH[item.path] || '' }));
  }, [siteSettings, publicBusiness, can]);

  const quickActions = useMemo(
    () =>
      [
        { label: 'Sales Invoice', path: '/sales?new=1', perm: 'sales', shortcut: 'Alt+S', key: 's' },
        { label: 'Purchase Bill', path: '/purchases?new=1', perm: 'purchases', shortcut: 'Alt+P', key: 'p' },
        { label: 'Estimate / Quote', path: '/estimates?new=1', perm: 'estimates', shortcut: 'Alt+E', key: 'e' },
        { label: 'Credit Note', path: '/credit-notes?new=1', perm: 'creditNotes', shortcut: 'Alt+C', key: 'c' },
        { label: 'Debit Note', path: '/debit-notes?new=1', perm: 'debitNotes', shortcut: 'Alt+D', key: 'd' },
        { label: 'Payment In / Out', path: '/payments?new=1', perm: 'payments', shortcut: 'Alt+R', key: 'r' },
        { label: 'Expense Entry', path: '/expenses?new=1', perm: 'expenses', shortcut: 'Alt+X', key: 'x' },
      ].filter((q) => can(q.perm, 'create')),
    [can]
  );

  const toggleQuickMode = useCallback(() => {
    if (!siteSettings) return;
    const nextMode = siteSettings.colorMode === 'dark' ? 'light' : 'dark';
    setSiteSettings({ ...siteSettings, colorMode: nextMode });
  }, [siteSettings, setSiteSettings]);

  useEffect(() => {
    const onKey = (e) => {
      const k = e.key.toLowerCase();
      const target = e.target;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      const openDialog = document.querySelector('dialog[open]');

      // Global Command Palette: Ctrl+K (or Cmd+K)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && k === 'k') {
        e.preventDefault();
        setShortcutsOpen(false);
        setPaletteOpen((v) => !v);
        return;
      }

      // Form Save Shortcut inside Modal or Settings Pages: Ctrl+S or Ctrl+Enter
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === 's' || e.key === 'Enter')) {
        const scope = openDialog || document.querySelector('main');
        const submitBtn = scope?.querySelector('form button[type="submit"]:not(:disabled)');
        if (submitBtn && (openDialog || k === 's')) {
          e.preventDefault();
          submitBtn.click();
          return;
        }
      }

      // Help modal: F1 or '?' (when not typing)
      if (e.key === 'F1' || (e.key === '?' && !isTyping && !openDialog && !e.ctrlKey && !e.metaKey)) {
        e.preventDefault();
        setPaletteOpen(false);
        setShortcutsOpen((v) => !v);
        return;
      }

      // '/' opens Command Palette when not typing
      if (e.key === '/' && !isTyping && !openDialog && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setPaletteOpen(true);
        return;
      }

      if (!e.altKey || e.ctrlKey || e.metaKey) return;

      // Alt+M: Toggle Light/Dark mode, Alt+B: Toggle Sidebar
      if (k === 'm') {
        e.preventDefault();
        toggleQuickMode();
        return;
      }
      if (k === 'b') {
        e.preventDefault();
        setCollapsed((v) => !v);
        return;
      }

      if (openDialog) return;

      // Alt+F: Focus SheetGrid Search input
      if (k === 'f') {
        const searchEl = document.querySelector('main [data-sheet-search="true"]');
        if (searchEl) {
          e.preventDefault();
          searchEl.focus();
          searchEl.select?.();
        }
        return;
      }

      // Alt+N: Trigger primary Create/New button on current page
      if (k === 'n') {
        const newBtn = document.querySelector('main [data-shortcut-new="true"]:not(:disabled)');
        if (newBtn) {
          e.preventDefault();
          newBtn.click();
        }
        return;
      }

      // Alt+1..9: Jump to module
      if (/^[1-9]$/.test(e.key)) {
        const dest = Object.entries(NAV_SHORTCUT_BY_PATH).find(([, sc]) => sc === `Alt+${e.key}`)?.[0];
        if (dest && visibleItems.some((it) => it.path === dest)) {
          e.preventDefault();
          navigate(dest);
        }
        return;
      }

      // Alt+S / P / E / C / D / R / X: Quick Create Voucher/Entry
      const qaMatch = quickActions.find((q) => q.key === k);
      if (qaMatch) {
        e.preventDefault();
        navigate(qaMatch.path);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, quickActions, toggleQuickMode, visibleItems]);

  const currentNavItem = useMemo(
    () =>
      visibleItems.find((i) =>
        i.path === '/settings' ? location.pathname.startsWith('/settings') : i.path === location.pathname
      ) || visibleItems[0],
    [visibleItems, location.pathname]
  );

  const groupedItems = useMemo(() => {
    const groups = [];
    const map = new Map();
    for (const item of visibleItems) {
      if (!map.has(item.group)) {
        const g = { name: item.group, items: [] };
        map.set(item.group, g);
        groups.push(g);
      }
      map.get(item.group).items.push(item);
    }
    return groups;
  }, [visibleItems]);

  const initials = (user?.name || 'U')
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();

  const renderSidebarContent = (isMobile = false) => {
    const isExpanded = !collapsed || isMobile;
    return (
      <div className="sidebar-shell flex flex-col h-full select-none">
        {/* Brand Header */}
        <div className={`flex items-center ${isExpanded ? 'justify-between px-4' : 'justify-center px-2'} h-15 border-b border-white/[0.08] shrink-0`}>
          <div className="flex items-center gap-3 min-w-0">
            {siteSettings?.logoDataUrl ? (
              <img
                src={siteSettings.logoDataUrl}
                alt="Logo"
                className="w-9 h-9 rounded-xl object-contain bg-white/10 ring-1 ring-white/15 p-1 shrink-0 shadow-sm"
              />
            ) : (
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm text-white shrink-0 ring-1 ring-white/20 shadow-md"
                style={{
                  background: 'linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 65%, #000))',
                }}
              >
                {(siteSettings?.appName || 'L')[0]}
              </div>
            )}
            {isExpanded && (
              <div className="min-w-0">
                <p className="font-bold text-[13.5px] truncate tracking-tight leading-tight">
                  {siteSettings?.appName || 'LedgerSheet ERP'}
                </p>
                <p className="text-[10.5px] opacity-60 truncate mt-0.5">
                  {siteSettings?.appSubtitle || 'Tally + GST'}
                </p>
              </div>
            )}
          </div>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer transition-colors"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          ) : isExpanded ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/15 border border-white/10 cursor-pointer hidden lg:inline-flex opacity-75 hover:opacity-100 transition-all"
              title="Collapse sidebar (Alt+B)"
              aria-label="Toggle sidebar"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>

        {/* Expand button + Quick Search inside sidebar */}
        <div className="px-3 pt-3 pb-1 shrink-0 space-y-2">
          {!isExpanded && !isMobile && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="w-full py-2 rounded-xl bg-white/[0.05] hover:bg-white/15 border border-white/10 flex items-center justify-center cursor-pointer transition-all"
              title="Expand sidebar (Alt+B)"
              aria-label="Expand sidebar"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (isMobile) setMobileOpen(false);
              setPaletteOpen(true);
            }}
            title="Quick Jump (Ctrl+K)"
            className={`w-full flex items-center ${
              isExpanded ? 'justify-between px-3 py-2' : 'justify-center p-2'
            } rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs transition-all cursor-pointer`}
          >
            <span className="flex items-center gap-2 opacity-75">
              <Search className="w-3.5 h-3.5 shrink-0" />
              {isExpanded && <span>Quick jump...</span>}
            </span>
            {isExpanded && (
              <kbd className="px-1.5 py-0.5 text-[9.5px] font-mono rounded bg-black/25 border border-white/10 opacity-75">
                Ctrl+K
              </kbd>
            )}
          </button>
        </div>

        {/* Grouped Navigation Links */}
        <nav className="sidebar-scroll flex-1 overflow-y-auto px-2.5 py-2 space-y-3.5">
          {groupedItems.map((group, gIdx) => (
            <div key={group.name}>
              {isExpanded ? (
                <div className="flex items-center gap-2 px-2.5 mb-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] opacity-45 shrink-0">
                    {group.name}
                  </span>
                  <span className="h-px flex-1 bg-white/[0.06]" />
                </div>
              ) : (
                gIdx > 0 && <div className="mx-2 my-2 border-t border-white/[0.08]" />
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const IconComp = Icons[item.icon] || Icons.Circle;
                  return (
                    <NavLink
                      key={item.id}
                      to={item.path}
                      end={item.path === '/'}
                      title={!isExpanded ? `${item.label}${item.shortcut ? ` (${item.shortcut})` : ''}` : undefined}
                      className={({ isActive }) =>
                        `group relative flex items-center ${
                          isExpanded ? 'justify-between px-2.5' : 'justify-center px-2'
                        } py-2 text-[12.5px] font-medium rounded-xl transition-all duration-150 ${
                          isActive
                            ? 'sidebar-link-active'
                            : 'opacity-75 hover:opacity-100 hover:bg-white/[0.08]'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && isExpanded && (
                            <span
                              aria-hidden="true"
                              className="absolute left-1 top-1/2 -translate-y-1/2 w-1 h-4 rounded-full bg-white/90"
                            />
                          )}
                          <span className={`flex items-center gap-2.5 min-w-0 ${isActive && isExpanded ? 'pl-1.5' : ''}`}>
                            <IconComp
                              className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                                isActive ? 'scale-105' : 'group-hover:scale-105'
                              }`}
                            />
                            {isExpanded && <span className="truncate">{item.label}</span>}
                          </span>
                          {isExpanded && item.shortcut && (
                            <kbd
                              className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded transition-opacity ${
                                isActive
                                  ? 'bg-white/20 text-white opacity-95'
                                  : 'bg-white/[0.06] opacity-0 group-hover:opacity-70'
                              }`}
                            >
                              {item.shortcut}
                            </kbd>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User Profile Footer Card */}
        <div className="p-2.5 border-t border-white/[0.08] shrink-0">
          <div
            className={`flex items-center ${
              isExpanded ? 'justify-between gap-2 px-2.5 py-2' : 'flex-col gap-2 py-2'
            } rounded-xl bg-white/[0.05] border border-white/[0.08]`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold text-white ring-1 ring-white/15"
                  style={{
                    background: 'linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 55%, #1e293b))',
                  }}
                >
                  {initials}
                </div>
                <span
                  title="Online"
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-900"
                />
              </div>
              {isExpanded && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate leading-tight">{user?.name}</p>
                  <p className="text-[10px] opacity-65 truncate mt-0.5">{user?.role?.name}</p>
                </div>
              )}
            </div>
            <button
              type="button"
              disabled={loggingOut}
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-300 hover:text-red-200 cursor-pointer shrink-0 transition-colors disabled:opacity-60"
            >
              {loggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex">
      <aside className={`hidden lg:block shrink-0 transition-all duration-200 no-print ${collapsed ? 'w-[74px]' : 'w-64'}`}>
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{renderSidebarContent(true)}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b flex items-center justify-between gap-3 no-print backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-header-bg) 92%, transparent)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="p-2 rounded-lg lg:hidden hover:bg-slate-500/10 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium hidden sm:inline" style={{ color: 'var(--color-text-muted)' }}>
                  {currentNavItem?.group || 'Workspace'}
                </span>
                <span className="text-xs opacity-40 hidden sm:inline">/</span>
                <span className="text-sm font-bold truncate">{currentNavItem?.label || publicBusiness?.companyName}</span>
              </div>
              <p className="text-[11px] truncate" style={{ color: 'var(--color-text-muted)' }}>
                {publicBusiness?.companyName}
                {publicBusiness?.enableGst
                  ? (() => {
                      const fy = getFyStartYear(new Date());
                      return ` • GST (${publicBusiness.stateName} • FY ${fy}-${String((fy + 1) % 100).padStart(2, '0')})`;
                    })()
                  : ''}
                {publicBusiness?.enableMultiWarehouse ? ' • Multi-Warehouse' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {quickActions.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setQuickMenuOpen((v) => !v)}
                  className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Quick Create</span>
                </button>
                {quickMenuOpen && (
                  <div
                    className="absolute right-0 mt-1.5 w-56 p-1.5 border rounded-lg shadow-xl z-50"
                    style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
                  >
                    {quickActions.map((qa) => (
                      <button
                        key={qa.path}
                        type="button"
                        onClick={() => {
                          setQuickMenuOpen(false);
                          navigate(qa.path);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-md hover:bg-slate-500/10 text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Plus className="w-3.5 h-3.5 opacity-60" />
                          {qa.label}
                        </span>
                        <kbd className="text-[10px] font-mono opacity-60">{qa.shortcut}</kbd>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs border rounded-lg cursor-pointer hover:bg-slate-500/10"
              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-muted)' }}
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Jump</span>
              <kbd className="hidden lg:inline px-1.5 py-0.5 text-[10px] border rounded">Ctrl+K</kbd>
            </button>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              title="Keyboard Shortcuts (? / F1)"
              aria-label="Keyboard Shortcuts"
              className="p-2 rounded-lg border hover:bg-slate-500/10 cursor-pointer"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <Keyboard className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleQuickMode}
              title="Toggle Light / Dark mode (Alt+M)"
              className="p-2 rounded-lg border hover:bg-slate-500/10 cursor-pointer"
              style={{ borderColor: 'var(--color-border)' }}
            >
              {siteSettings?.colorMode === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 min-w-0 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navItems={visibleItems}
        quickShortcuts={quickActions}
        onOpenHelp={() => setShortcutsOpen(true)}
      />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}

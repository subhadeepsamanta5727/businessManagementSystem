import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Hash,
  Image as ImageIcon,
  Landmark,
  Palette,
  PanelLeft,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Stamp,
  Type,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import SiteSettingsPage from './SiteSettingsPage';
import BusinessSettingsPage from './BusinessSettingsPage';
import RbacPage from './RbacPage';
import { BUSINESS_TYPE_LABELS } from '../utils/period';

const CATEGORIES = [
  {
    id: 'site',
    title: 'Site & Appearance',
    subtitle: 'App branding, logo & favicon, theme colors, fonts & sidebar',
    icon: Palette,
    iconBg: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
    perm: 'siteSettings',
  },
  {
    id: 'business',
    title: 'Business & Accounting',
    subtitle: 'Company GST profile, FY/prefixes, warehouse ON/OFF, bank/UPI & stamp',
    icon: Building2,
    iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    perm: 'businessSettings',
  },
  {
    id: 'security',
    title: 'Security & Access',
    subtitle: 'Staff users, custom roles & module permission matrix',
    icon: ShieldCheck,
    iconBg: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
    perm: 'rbac',
    directSection: 'rbac',
  },
];

const SETTINGS_SECTIONS = [
  {
    id: 'branding',
    categoryId: 'site',
    title: 'Branding & Icons',
    description: 'Application name, subtitle, app logo & browser favicon',
    icon: ImageIcon,
    iconBg: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
    perm: 'siteSettings',
    kind: 'site',
    subKey: 'branding',
  },
  {
    id: 'theme',
    categoryId: 'site',
    title: 'Theme & Colors',
    description: 'Light / Dark mode, theme presets & custom color palette',
    icon: Palette,
    iconBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    perm: 'siteSettings',
    kind: 'site',
    subKey: 'theme',
  },
  {
    id: 'typography',
    categoryId: 'site',
    title: 'Typography & Layout',
    description: 'Font family, corner style & default sheet density',
    icon: Type,
    iconBg: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
    perm: 'siteSettings',
    kind: 'site',
    subKey: 'typography',
  },
  {
    id: 'sidebar',
    categoryId: 'site',
    title: 'Sidebar & Navigation',
    description: 'Reorder, rename, group & show/hide sidebar links',
    icon: PanelLeft,
    iconBg: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
    perm: 'siteSettings',
    kind: 'site',
    subKey: 'sidebar',
  },
  {
    id: 'company',
    categoryId: 'business',
    title: 'Company & GST Profile',
    description: 'Legal name, trade name, GSTIN, PAN, state & address',
    icon: Building2,
    iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    perm: 'businessSettings',
    kind: 'business',
    subKey: 'company',
  },
  {
    id: 'modules',
    categoryId: 'business',
    title: 'Modules, GST & Period Lock',
    description: 'Multi-Warehouse ON/OFF, GST engine, copies & period lock',
    icon: Sliders,
    iconBg: 'bg-teal-500/15 text-teal-600 dark:text-teal-400',
    perm: 'businessSettings',
    kind: 'business',
    subKey: 'modules',
  },
  {
    id: 'prefixes',
    categoryId: 'business',
    title: 'Voucher Prefixes & FY Settings',
    description: 'Numbering prefixes, financial year dates, currency & default terms',
    icon: Hash,
    iconBg: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
    perm: 'businessSettings',
    kind: 'business',
    subKey: 'prefixes',
  },
  {
    id: 'banks',
    categoryId: 'business',
    title: 'Bank Accounts & UPI QR',
    description: 'Business bank accounts & UPI ID for invoice & receipt QR',
    icon: Landmark,
    iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    perm: 'businessSettings',
    kind: 'business',
    subKey: 'banks',
  },
  {
    id: 'assets',
    categoryId: 'business',
    title: 'Stamp, Seal & Signature',
    description: 'Upload company logo, authorized signature & seal',
    icon: Stamp,
    iconBg: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
    perm: 'businessSettings',
    kind: 'business',
    subKey: 'assets',
  },
  {
    id: 'rbac',
    categoryId: 'security',
    title: 'Roles & Access Control',
    description: 'Manage users, roles & module-level permissions',
    icon: ShieldCheck,
    iconBg: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
    perm: 'rbac',
    kind: 'rbac',
    subKey: 'rbac',
  },
];

export default function SettingsHubPage({ initialCategory = '', initialSection = '' }) {
  const { can } = useAuth();
  const { siteSettings, publicBusiness, refreshPublicSettings } = useSettings();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const canEditBiz = can('businessSettings', 'edit');

  const toggleQuickSetting = async (endpoint, nextVal, label) => {
    if (!canEditBiz) return;
    try {
      await api.patch(endpoint, { enabled: nextVal });
      await refreshPublicSettings();
      pushToast(`${label} turned ${nextVal ? 'ON' : 'OFF'}`);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const allowedCategories = useMemo(
    () => CATEGORIES.filter((c) => can(c.perm, 'view')),
    [can]
  );

  const allowedSections = useMemo(
    () => SETTINGS_SECTIONS.filter((s) => can(s.perm, 'view')),
    [can]
  );

  const sectionParam = searchParams.get('section') || initialSection || '';
  const categoryParam = searchParams.get('category') || initialCategory || '';

  const activeSection = allowedSections.find((s) => s.id === sectionParam) || null;
  const activeCategory =
    (activeSection && allowedCategories.find((c) => c.id === activeSection.categoryId)) ||
    allowedCategories.find((c) => c.id === categoryParam) ||
    null;

  const setRoute = (params) => {
    setQuery('');
    if (window.location.pathname !== '/settings') {
      const qs = new URLSearchParams(params).toString();
      navigate(qs ? `/settings?${qs}` : '/settings');
    } else {
      setSearchParams(params);
    }
  };

  if (allowedCategories.length === 0) {
    return (
      <div className="p-8 border rounded-lg text-center space-y-2" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}>
        <h2 className="text-base font-bold text-red-500">Access Restricted (403)</h2>
        <p className="text-xs opacity-70">Your role does not have permission to view Settings.</p>
      </div>
    );
  }

  const getCategoryBadge = (catId) => {
    if (catId === 'site') return siteSettings?.colorMode === 'dark' ? 'Dark' : 'Light';
    if (catId === 'business') return publicBusiness?.enableMultiWarehouse ? 'Warehouse ON' : 'GST Active';
    if (catId === 'security') return 'RBAC';
    return '';
  };

  const getSectionBadge = (secId) => {
    if (secId === 'branding') return siteSettings?.appName || '';
    if (secId === 'theme') return siteSettings?.colorMode || '';
    if (secId === 'typography') return siteSettings?.theme?.fontFamily || '';
    if (secId === 'modules') return publicBusiness?.enableTaxCenter !== false ? 'Tax ON' : 'Tax OFF';
    if (secId === 'prefixes') return `${publicBusiness?.currencySymbol || '₹'} / FY`;
    if (secId === 'company') return BUSINESS_TYPE_LABELS[publicBusiness?.businessType] || publicBusiness?.stateName || '';
    return '';
  };

  // LEVEL 3: Specific Setting Screen
  if (activeSection) {
    const parentCat = allowedCategories.find((c) => c.id === activeSection.categoryId);
    const backTarget = parentCat && !parentCat.directSection
      ? { label: parentCat.title, params: { category: parentCat.id } }
      : { label: 'Settings', params: {} };

    return (
      <div className="space-y-4 max-w-5xl">
        <div className="flex flex-wrap items-center gap-2.5 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <button
            type="button"
            onClick={() => setRoute(backTarget.params)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border rounded-lg hover:bg-slate-500/10 cursor-pointer"
            style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{backTarget.label}</span>
          </button>
          <span className="text-xs opacity-45">/</span>
          <span className="text-xs font-bold">{activeSection.title}</span>
        </div>

        {activeSection.kind === 'site' && (
          <SiteSettingsPage activeSection={activeSection.subKey} embedded />
        )}
        {activeSection.kind === 'business' && (
          <BusinessSettingsPage activeSection={activeSection.subKey} embedded />
        )}
        {activeSection.kind === 'rbac' && (
          <RbacPage embedded />
        )}
      </div>
    );
  }

  // LEVEL 2: Sub-Menu Cards inside a Category (Site & Appearance OR Business & Accounting)
  if (activeCategory && !activeCategory.directSection) {
    const subItems = allowedSections.filter((s) => s.categoryId === activeCategory.id);
    const CatIcon = activeCategory.icon;
    return (
      <div className="space-y-4 max-w-5xl">
        <div className="flex items-center gap-2.5 pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <button
            type="button"
            onClick={() => setRoute({})}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border rounded-lg hover:bg-slate-500/10 cursor-pointer"
            style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Settings</span>
          </button>
          <span className="text-xs opacity-45">/</span>
          <div className="flex items-center gap-2">
            <span className={`w-6 h-6 rounded-md flex items-center justify-center ${activeCategory.iconBg}`}>
              <CatIcon className="w-3.5 h-3.5" />
            </span>
            <h1 className="text-base font-bold">{activeCategory.title}</h1>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {subItems.map((sec) => {
            const IconComp = sec.icon;
            const badge = getSectionBadge(sec.id);
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setRoute({ section: sec.id })}
                className="erp-card erp-card-hover p-4 text-left flex flex-col justify-between gap-3 cursor-pointer group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${sec.iconBg}`}>
                      <IconComp className="w-4.5 h-4.5" />
                    </span>
                    <ChevronRight className="w-4 h-4 opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold leading-snug">{sec.title}</p>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
                      {sec.description}
                    </p>
                  </div>
                </div>
                {badge && (
                  <div>
                    <span
                      className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize border"
                      style={{ backgroundColor: 'var(--color-surface-bg)', borderColor: 'var(--color-border)', color: 'var(--color-text-muted)' }}
                    >
                      {badge}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // LEVEL 1: Card-Style Main Settings Menu (3 Options)
  const trimmedQ = query.trim().toLowerCase();
  const searchMatches = trimmedQ
    ? allowedSections.filter(
        (s) => s.title.toLowerCase().includes(trimmedQ) || s.description.toLowerCase().includes(trimmedQ)
      )
    : [];

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Settings className="w-5 h-5" style={{ color: 'var(--color-primary)' }} />
            Settings
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
            Select a settings category card to configure
          </p>
        </div>

        {/* Quick Settings Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-45" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search settings (Logo, Favicon, GST...)"
            aria-label="Search settings"
            className="w-full pl-9 pr-3 py-2 text-xs border rounded-xl outline-none focus:ring-2"
            style={{
              backgroundColor: 'var(--color-card-bg)',
              borderColor: 'var(--color-border)',
              '--tw-ring-color': 'var(--color-primary)',
            }}
          />
        </div>
      </div>

      {trimmedQ ? (
        searchMatches.length === 0 ? (
          <div className="erp-card p-8 text-center text-xs" style={{ color: 'var(--color-text-muted)' }}>
            No matching settings found for "{query}".
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {searchMatches.map((sec) => {
              const IconComp = sec.icon;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setRoute({ section: sec.id })}
                  className="erp-card erp-card-hover p-4 text-left flex flex-col justify-between gap-2.5 cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${sec.iconBg}`}>
                      <IconComp className="w-4.5 h-4.5" />
                    </span>
                    <ChevronRight className="w-4 h-4 opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">{sec.title}</p>
                    <p className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
                      {sec.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {allowedCategories.map((cat, idx) => {
              const IconComp = cat.icon;
              const badge = getCategoryBadge(cat.id);
              const count = allowedSections.filter((s) => s.categoryId === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    cat.directSection ? setRoute({ section: cat.directSection }) : setRoute({ category: cat.id })
                  }
                  className="erp-card erp-card-hover p-5 text-left flex flex-col justify-between gap-4 cursor-pointer group relative overflow-hidden"
                >
                  <div
                    aria-hidden="true"
                    className="absolute top-0 inset-x-0 h-[3px] opacity-80 group-hover:opacity-100 transition-opacity"
                    style={{
                      background:
                        cat.id === 'site'
                          ? 'linear-gradient(90deg, #3b82f6, transparent 80%)'
                          : cat.id === 'business'
                          ? 'linear-gradient(90deg, #10b981, transparent 80%)'
                          : 'linear-gradient(90deg, #8b5cf6, transparent 80%)',
                    }}
                  />
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${cat.iconBg}`}>
                        <IconComp className="w-5.5 h-5.5" />
                      </span>
                      {badge && (
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
                          style={{ backgroundColor: 'var(--color-surface-bg)', borderColor: 'var(--color-border)', color: 'var(--color-text-muted)' }}
                        >
                          {badge}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-base font-extrabold tracking-tight">
                        {idx + 1}. {cat.title}
                      </p>
                      <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
                        {cat.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 border-t text-xs font-bold" style={{ borderColor: 'var(--color-border)', color: 'var(--color-primary)' }}>
                    <span>{cat.directSection ? 'Users & Roles' : `${count} Settings`}</span>
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </button>
              );
            })}
          </div>

          {can('businessSettings', 'view') && (
            <div className="erp-card p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                Quick Module Switches
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {[
                  {
                    label: 'Tax Overview (Sidebar)',
                    desc: 'Show Tax Overview section in sidebar',
                    enabled: publicBusiness?.enableTaxCenter !== false,
                    endpoint: '/api/settings/business/tax-center',
                  },
                  {
                    label: 'Indian GST Engine',
                    desc: 'CGST / SGST / IGST tax calculation',
                    enabled: publicBusiness?.enableGst !== false,
                    endpoint: '/api/settings/business/gst',
                  },
                  {
                    label: 'Multi-Warehouse',
                    desc: 'Godown stock splits & transfers',
                    enabled: Boolean(publicBusiness?.enableMultiWarehouse),
                    endpoint: '/api/settings/business/multi-warehouse',
                  },
                ].map((sw) => (
                  <div key={sw.label} className="flex items-center justify-between gap-2 p-3 border rounded-xl" style={{ borderColor: 'var(--color-border)' }}>
                    <div className="min-w-0">
                      <p className="font-bold truncate">{sw.label}</p>
                      <p className="text-[11px] truncate opacity-70">{sw.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={sw.enabled}
                      disabled={!canEditBiz}
                      onClick={() => toggleQuickSetting(sw.endpoint, !sw.enabled, sw.label)}
                      className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                        sw.enabled
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-500/20 text-slate-600 dark:text-slate-300'
                      } disabled:opacity-50`}
                    >
                      {sw.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

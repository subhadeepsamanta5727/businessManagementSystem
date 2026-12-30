import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Globe, Image as ImageIcon, Palette, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import { PageLoader } from '../components/Common/LoadingScreen';

const ICON_OPTIONS = [
  'LayoutDashboard', 'Receipt', 'FileSpreadsheet', 'FileMinus2', 'ShoppingCart',
  'FilePlus2', 'Wallet', 'ArrowLeftRight', 'Users', 'Package', 'Warehouse',
  'UserCheck', 'Banknote', 'Printer', 'BarChart3', 'Building2', 'Palette', 'ShieldCheck', 'Settings', 'Landmark', 'Percent',
];

const THEME_PRESETS = [
  {
    name: 'Cobalt Pro',
    colorMode: 'light',
    theme: { primaryColor: '#2563eb', secondaryColor: '#0f172a', accentColor: '#10b981', sidebarBg: '#0f172a', sidebarText: '#e2e8f0', headerBg: '#ffffff', surfaceBg: '#f1f5f9' },
  },
  {
    name: 'Tally Emerald',
    colorMode: 'light',
    theme: { primaryColor: '#059669', secondaryColor: '#064e3b', accentColor: '#0ea5e9', sidebarBg: '#064e3b', sidebarText: '#ecfdf5', headerBg: '#ffffff', surfaceBg: '#f0fdf4' },
  },
  {
    name: 'Royal Indigo',
    colorMode: 'light',
    theme: { primaryColor: '#6366f1', secondaryColor: '#1e1b4b', accentColor: '#ec4899', sidebarBg: '#1e1b4b', sidebarText: '#e0e7ff', headerBg: '#ffffff', surfaceBg: '#f5f3ff' },
  },
  {
    name: 'Midnight Slate (Dark)',
    colorMode: 'dark',
    theme: { primaryColor: '#3b82f6', secondaryColor: '#1e293b', accentColor: '#10b981', sidebarBg: '#090d16', sidebarText: '#cbd5e1', headerBg: '#0f172a', surfaceBg: '#020617' },
  },
  {
    name: 'Terracotta Craft',
    colorMode: 'light',
    theme: { primaryColor: '#ea580c', secondaryColor: '#292524', accentColor: '#0d9488', sidebarBg: '#1c1917', sidebarText: '#f5f5f4', headerBg: '#ffffff', surfaceBg: '#fafaf9' },
  },
];

export default function SiteSettingsPage({ activeSection = 'all', embedded = false }) {
  const { can } = useAuth();
  const { setSiteSettings, publicBusiness, refreshPublicSettings } = useSettings();
  const { pushToast } = useToast();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const canEdit = can('siteSettings', 'edit');
  const canEditBiz = can('businessSettings', 'edit');

  const toggleMultiWarehouse = async () => {
    if (!canEditBiz) return;
    const nextVal = !Boolean(publicBusiness?.enableMultiWarehouse);
    try {
      const res = await api.patch('/api/settings/business/multi-warehouse', { enabled: nextVal });
      await refreshPublicSettings();
      pushToast(`Multi-Warehouse turned ${res.enableMultiWarehouse ? 'ON' : 'OFF'}`);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const toggleTaxCenter = async () => {
    if (!canEditBiz) return;
    const nextVal = publicBusiness?.enableTaxCenter === false;
    try {
      const res = await api.patch('/api/settings/business/tax-center', { enabled: nextVal });
      await refreshPublicSettings();
      pushToast(`Tax Overview turned ${res.enableTaxCenter ? 'ON' : 'OFF'}`);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  useEffect(() => {
    api.get('/api/settings/site').then((res) => setForm(res.siteSettings)).catch((err) => pushToast(err.message, 'error'));
  }, [pushToast]);

  const applyPreset = (preset) => {
    const next = {
      ...form,
      colorMode: preset.colorMode,
      theme: { ...form.theme, ...preset.theme },
    };
    setForm(next);
    setSiteSettings(next);
  };

  const updateTheme = (key, value) => {
    const next = { ...form, theme: { ...form.theme, [key]: value } };
    setForm(next);
    setSiteSettings(next);
  };

  const moveNav = (idx, dir) => {
    const sorted = [...form.sidebarItems].sort((a, b) => a.order - b.order);
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    const tmp = sorted[idx];
    sorted[idx] = sorted[targetIdx];
    sorted[targetIdx] = tmp;
    const reordered = sorted.map((it, i) => ({ ...it, order: i + 1 }));
    const next = { ...form, sidebarItems: reordered };
    setForm(next);
    setSiteSettings(next);
  };

  const updateNavItem = (id, key, value) => {
    const nextItems = form.sidebarItems.map((it) => (it.id === id ? { ...it, [key]: value } : it));
    const next = { ...form, sidebarItems: nextItems };
    setForm(next);
    setSiteSettings(next);
  };

  const handleBrandImageUpload = (field, file, maxBytes, label) => {
    if (!file) return;
    if (file.size > maxBytes) {
      return pushToast(`${label} must be under ${Math.round(maxBytes / 1024)} KB`, 'error');
    }
    const reader = new FileReader();
    reader.onload = () => {
      const next = { ...form, [field]: reader.result };
      setForm(next);
      setSiteSettings(next);
    };
    reader.readAsDataURL(file);
  };

  const clearBrandImage = (field) => {
    const next = { ...form, [field]: '' };
    setForm(next);
    setSiteSettings(next);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/api/settings/site', {
        appName: form.appName,
        appSubtitle: form.appSubtitle,
        logoDataUrl: form.logoDataUrl || '',
        faviconDataUrl: form.faviconDataUrl || '',
        colorMode: form.colorMode,
        theme: form.theme,
        sidebarItems: form.sidebarItems,
      });
      setForm(res.siteSettings);
      setSiteSettings(res.siteSettings);
      pushToast('Dynamic Site Settings & Navigation saved');
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Reset Site Name, Colors & Sidebar arrangement to defaults?')) return;
    try {
      const res = await api.post('/api/settings/site/reset');
      setForm(res.siteSettings);
      setSiteSettings(res.siteSettings);
      await refreshPublicSettings();
      pushToast('Site settings reset');
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  if (!form) return <PageLoader label="Loading site settings..." />;

  const sortedNav = [...(form.sidebarItems || [])].sort((a, b) => a.order - b.order);
  const showBranding = activeSection === 'all' || activeSection === 'branding';
  const showTheme = activeSection === 'all' || activeSection === 'theme';
  const showTypography = activeSection === 'all' || activeSection === 'typography';
  const showSidebar = activeSection === 'all' || activeSection === 'sidebar';

  const sectionMeta = {
    branding: { title: 'Branding & Icons', subtitle: 'Customize Application Name, Tagline, App Logo & Browser Tab Favicon' },
    theme: { title: 'Theme & Colors', subtitle: 'Switch Light/Dark mode, apply curated presets, or customize colors' },
    typography: { title: 'Typography & Layout', subtitle: 'Choose global font family, border corner style & table density' },
    sidebar: { title: 'Sidebar & Navigation', subtitle: 'Reorder, rename, group, show/hide sidebar items & toggle Multi-Warehouse' },
  }[activeSection] || {
    title: 'Dynamic Site Settings & Navigation Builder',
    subtitle: 'Live customize Application Name, Theme Presets, Colors, Typography & Side Navbar arrangement',
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          {embedded ? (
            <h2 className="text-base font-bold">{sectionMeta.title}</h2>
          ) : (
            <h1 className="text-xl font-bold">{sectionMeta.title}</h1>
          )}
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            {sectionMeta.subtitle}
          </p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <button type="button" onClick={handleReset} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border rounded-lg cursor-pointer hover:bg-slate-500/10" style={{ borderColor: 'var(--color-border)' }}>
              <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
            </button>
            <button type="submit" disabled={saving} className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer">
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Site Settings'}
            </button>
          </div>
        )}
      </div>

      {/* 1-Click Theme Presets */}
      {showTheme && (
      <div className="erp-card p-5 space-y-3">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Palette className="w-4 h-4" style={{ color: 'var(--color-primary)' }} /> 1-Click Curated Theme Presets
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {THEME_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => applyPreset(p)}
              className="p-2.5 border rounded-lg text-left hover:shadow-md transition-all cursor-pointer"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="w-4 h-4 rounded-full border border-white/20" style={{ backgroundColor: p.theme.primaryColor }} />
                <span className="w-4 h-4 rounded-full border border-white/20" style={{ backgroundColor: p.theme.sidebarBg }} />
                <span className="w-4 h-4 rounded-full border border-white/20" style={{ backgroundColor: p.theme.accentColor }} />
              </div>
              <p className="text-xs font-bold truncate">{p.name}</p>
            </button>
          ))}
        </div>
      </div>
      )}

      {/* App Identity & Theme Colors */}
      {(showBranding || showTheme || showTypography) && (
      <div className="erp-card p-5 space-y-4">
        <h2 className="text-sm font-bold border-b pb-2" style={{ borderColor: 'var(--color-border)' }}>
          {activeSection === 'branding'
            ? 'App Name, Logo & Favicon'
            : activeSection === 'theme'
            ? 'Color Scheme & Palette'
            : activeSection === 'typography'
            ? 'Fonts, Corners & Sheet Density'
            : 'Application Branding & Custom Colors'}
        </h2>
        {showBranding && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Application Name</label>
            <input
              value={form.appName}
              onChange={(e) => {
                const next = { ...form, appName: e.target.value };
                setForm(next);
                setSiteSettings(next);
              }}
              className="w-full px-2.5 py-1.5 border rounded-lg bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Subtitle / Tagline</label>
            <input
              value={form.appSubtitle || ''}
              onChange={(e) => {
                const next = { ...form, appSubtitle: e.target.value };
                setForm(next);
                setSiteSettings(next);
              }}
              className="w-full px-2.5 py-1.5 border rounded-lg bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
        </div>
        )}

        {showTheme && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Color Scheme Mode</label>
            <select
              value={form.colorMode}
              onChange={(e) => {
                const next = { ...form, colorMode: e.target.value };
                setForm(next);
                setSiteSettings(next);
              }}
              className="w-full px-2.5 py-1.5 border rounded-lg"
              style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
              <option value="system">Follow OS Preference</option>
            </select>
          </div>
        </div>
        )}

        {/* Application Logo & Browser Favicon Upload */}
        {showBranding && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 text-xs">
          <div className="p-3.5 border rounded-xl flex items-center justify-between gap-3" style={{ borderColor: 'var(--color-border)' }}>
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-12 h-12 rounded-xl border flex items-center justify-center overflow-hidden shrink-0"
                style={{ backgroundColor: form.theme?.sidebarBg || '#0f172a', borderColor: 'var(--color-border)' }}
              >
                {form.logoDataUrl ? (
                  <img src={form.logoDataUrl} alt="Application Logo" className="w-full h-full object-contain p-1" />
                ) : (
                  <ImageIcon className="w-5 h-5 text-white/60" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-bold">Application Logo</p>
                <p className="text-[11px] opacity-70">Shown in sidebar header &amp; login screen (PNG/JPG/WEBP, max 1.2 MB)</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 border rounded-lg font-semibold cursor-pointer hover:bg-slate-500/10" style={{ borderColor: 'var(--color-border)' }}>
                <Upload className="w-3.5 h-3.5" />
                <span>{form.logoDataUrl ? 'Change' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    handleBrandImageUpload('logoDataUrl', e.target.files?.[0], 1_200_000, 'Application logo');
                    e.target.value = '';
                  }}
                />
              </label>
              {form.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => clearBrandImage('logoDataUrl')}
                  title="Remove logo"
                  aria-label="Remove application logo"
                  className="p-1.5 border rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="p-3.5 border rounded-xl flex items-center justify-between gap-3" style={{ borderColor: 'var(--color-border)' }}>
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex flex-col items-center gap-1 shrink-0">
                <div
                  className="w-12 h-12 rounded-xl border flex items-center justify-center overflow-hidden"
                  style={{ backgroundColor: 'var(--color-surface-bg)', borderColor: 'var(--color-border)' }}
                >
                  {form.faviconDataUrl ? (
                    <img src={form.faviconDataUrl} alt="Browser Favicon" className="w-7 h-7 object-contain" />
                  ) : (
                    <Globe className="w-5 h-5 opacity-45" />
                  )}
                </div>
              </div>
              <div className="min-w-0">
                <p className="font-bold">Favicon Icon</p>
                <p className="text-[11px] opacity-70">Shown on browser tab &amp; bookmarks (ICO/PNG/WEBP, max 512 KB)</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 border rounded-lg font-semibold cursor-pointer hover:bg-slate-500/10" style={{ borderColor: 'var(--color-border)' }}>
                <Upload className="w-3.5 h-3.5" />
                <span>{form.faviconDataUrl ? 'Change' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/x-icon,.ico"
                  className="hidden"
                  onChange={(e) => {
                    handleBrandImageUpload('faviconDataUrl', e.target.files?.[0], 512_000, 'Favicon icon');
                    e.target.value = '';
                  }}
                />
              </label>
              {form.faviconDataUrl && (
                <button
                  type="button"
                  onClick={() => clearBrandImage('faviconDataUrl')}
                  title="Remove favicon"
                  aria-label="Remove favicon icon"
                  className="p-1.5 border rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
        )}

        {showTheme && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
          {[
            ['primaryColor', 'Primary'],
            ['secondaryColor', 'Secondary'],
            ['accentColor', 'Accent'],
            ['sidebarBg', 'Sidebar Bg'],
            ['sidebarText', 'Sidebar Text'],
            ['headerBg', 'Header Bg'],
            ['surfaceBg', 'Page Bg'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="block font-semibold mb-1">{label}</label>
              <div className="flex items-center gap-1.5">
                <input type="color" value={form.theme?.[key] || '#2563eb'} onChange={(e) => updateTheme(key, e.target.value)} className="w-9 h-8 rounded cursor-pointer" />
                <span className="font-mono text-[10px] opacity-75">{form.theme?.[key]}</span>
              </div>
            </div>
          ))}
        </div>
        )}

        {showTypography && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Font Family</label>
            <select value={form.theme?.fontFamily || 'Inter'} onChange={(e) => updateTheme('fontFamily', e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}>
              <option value="Inter">Inter</option>
              <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
              <option value="Roboto">Roboto</option>
              <option value="JetBrains Mono">JetBrains Mono</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Corner Style</label>
            <select value={form.theme?.borderRadius || 'rounded'} onChange={(e) => updateTheme('borderRadius', e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}>
              <option value="sharp">Sharp (Spreadsheet)</option>
              <option value="rounded">Modern Rounded</option>
              <option value="pill">Soft Pill</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Default Sheet Density</label>
            <select value={form.theme?.tableDensity || 'compact'} onChange={(e) => updateTheme('tableDensity', e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}>
              <option value="compact">Compact (Google Sheets)</option>
              <option value="normal">Normal</option>
              <option value="comfortable">Comfortable</option>
            </select>
          </div>
        </div>
        )}
      </div>
      )}

      {/* Dynamic Sidebar Arranger */}
      {showSidebar && (
      <div className="erp-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2" style={{ borderColor: 'var(--color-border)' }}>
          <h2 className="text-sm font-bold">
            Dynamic Side Navbar Arranger (Reorder, Rename, Group, Show/Hide)
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="opacity-75">Warehouse:</span>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(publicBusiness?.enableMultiWarehouse)}
                disabled={!canEditBiz}
                onClick={toggleMultiWarehouse}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                  publicBusiness?.enableMultiWarehouse
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-500/20 text-slate-600 dark:text-slate-300'
                } disabled:opacity-50`}
              >
                {publicBusiness?.enableMultiWarehouse ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="opacity-75">Tax Overview:</span>
              <button
                type="button"
                role="switch"
                aria-checked={publicBusiness?.enableTaxCenter !== false}
                disabled={!canEditBiz}
                onClick={toggleTaxCenter}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                  publicBusiness?.enableTaxCenter !== false
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-500/20 text-slate-600 dark:text-slate-300'
                } disabled:opacity-50`}
              >
                {publicBusiness?.enableTaxCenter !== false ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        </div>
        <div className="space-y-1.5 text-xs">
          {sortedNav.map((item, idx) => (
            <div key={item.id} className="grid grid-cols-12 gap-2 items-center p-2 border rounded-lg" style={{ borderColor: 'var(--color-border)' }}>
              <div className="col-span-1 flex items-center justify-center">
                <input type="checkbox" checked={item.visible} onChange={(e) => updateNavItem(item.id, 'visible', e.target.checked)} title="Show/Hide in Sidebar" />
              </div>
              <div className="col-span-4 sm:col-span-3 flex items-center gap-1.5">
                <input value={item.label} onChange={(e) => updateNavItem(item.id, 'label', e.target.value)} className="w-full px-2 py-1 border rounded bg-transparent font-medium" style={{ borderColor: 'var(--color-border)' }} />
                {((item.requiresMultiWarehouse && !publicBusiness?.enableMultiWarehouse) ||
                  (item.requiresTaxCenter && publicBusiness?.enableTaxCenter === false)) && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 shrink-0">OFF</span>
                )}
              </div>
              <div className="col-span-3">
                <input value={item.group} onChange={(e) => updateNavItem(item.id, 'group', e.target.value)} className="w-full px-2 py-1 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
              </div>
              <div className="col-span-3 hidden sm:block">
                <select value={item.icon} onChange={(e) => updateNavItem(item.id, 'icon', e.target.value)} className="w-full px-2 py-1 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
                  {ICON_OPTIONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
                </select>
              </div>
              <div className="col-span-4 sm:col-span-2 flex justify-end gap-1">
                <button type="button" onClick={() => moveNav(idx, -1)} className="p-1 border rounded hover:bg-slate-500/10 cursor-pointer" style={{ borderColor: 'var(--color-border)' }}>
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => moveNav(idx, 1)} className="p-1 border rounded hover:bg-slate-500/10 cursor-pointer" style={{ borderColor: 'var(--color-border)' }}>
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      )}
    </form>
  );
}

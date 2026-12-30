import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';

const SettingsContext = createContext(null);
const PUBLIC_SETTINGS_CACHE_KEY = 'bms_public_settings_v1';

function readCachedPublicSettings() {
  try {
    const raw = localStorage.getItem(PUBLIC_SETTINGS_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const RADIUS_MAP = {
  sharp: '0.2rem',
  rounded: '0.55rem',
  pill: '0.9rem',
};

function applyThemeToDom(siteSettings) {
  if (!siteSettings) return;
  const root = document.documentElement;
  const theme = siteSettings.theme || {};

  if (siteSettings.appName) {
    document.title = siteSettings.appName;
  }

  let faviconLink = document.getElementById('app-dynamic-favicon');
  if (siteSettings.faviconDataUrl) {
    if (!faviconLink) {
      faviconLink = document.createElement('link');
      faviconLink.id = 'app-dynamic-favicon';
      faviconLink.rel = 'icon';
      document.head.appendChild(faviconLink);
    }
    faviconLink.href = siteSettings.faviconDataUrl;
  } else if (faviconLink) {
    faviconLink.remove();
  }

  root.style.setProperty('--color-primary', theme.primaryColor || '#2563eb');
  root.style.setProperty('--color-secondary', theme.secondaryColor || '#0f172a');
  root.style.setProperty('--color-accent', theme.accentColor || '#10b981');
  root.style.setProperty('--color-sidebar-bg', theme.sidebarBg || '#0f172a');
  root.style.setProperty('--color-sidebar-text', theme.sidebarText || '#e2e8f0');
  root.style.setProperty('--radius-base', RADIUS_MAP[theme.borderRadius] || '0.55rem');
  root.style.setProperty('--font-base', `'${theme.fontFamily || 'Inter'}', system-ui, sans-serif`);

  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const effectiveDark = siteSettings.colorMode === 'dark' || (siteSettings.colorMode === 'system' && prefersDark);

  root.setAttribute('data-theme', effectiveDark ? 'dark' : 'light');
  if (!effectiveDark) {
    root.style.setProperty('--color-header-bg', theme.headerBg || '#ffffff');
    root.style.setProperty('--color-surface-bg', theme.surfaceBg || '#f8fafc');
  } else {
    root.style.removeProperty('--color-header-bg');
    root.style.removeProperty('--color-surface-bg');
  }
}

export function SettingsProvider({ children }) {
  const initialCache = readCachedPublicSettings();
  const [siteSettings, setSiteSettings] = useState(() => initialCache?.siteSettings || null);
  const [publicBusiness, setPublicBusiness] = useState(
    () =>
      initialCache?.publicBusiness || {
        companyName: 'My Business',
        businessType: 'pvt_ltd',
        currencySymbol: '₹',
        enableGst: true,
        enableMultiWarehouse: false,
        enableTaxCenter: true,
        stateCode: '27',
        stateName: 'Maharashtra',
      }
  );
  const [states, setStates] = useState(() => initialCache?.states || []);

  useEffect(() => {
    if (initialCache?.siteSettings) {
      applyThemeToDom(initialCache.siteSettings);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshPublicSettings = useCallback(async () => {
    try {
      const data = await api.get('/api/settings/public');
      if (data.siteSettings) {
        setSiteSettings(data.siteSettings);
        applyThemeToDom(data.siteSettings);
      }
      if (data.publicBusiness) setPublicBusiness(data.publicBusiness);
      if (data.states) setStates(data.states);
      try {
        localStorage.setItem(
          PUBLIC_SETTINGS_CACHE_KEY,
          JSON.stringify({
            siteSettings: data.siteSettings || null,
            publicBusiness: data.publicBusiness || null,
            states: data.states || [],
          })
        );
      } catch {
        // ignore quota errors
      }
    } catch {
      // keep defaults if server not reachable yet
    }
  }, []);

  useEffect(() => {
    refreshPublicSettings();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => siteSettings && applyThemeToDom(siteSettings);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [refreshPublicSettings]);

  return (
    <SettingsContext.Provider
      value={{
        siteSettings,
        setSiteSettings: (next) => {
          setSiteSettings(next);
          applyThemeToDom(next);
        },
        publicBusiness,
        setPublicBusiness,
        states,
        refreshPublicSettings,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}

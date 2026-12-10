import { useState, useEffect } from 'react';
import type { LibraryLayoutMode } from '@/types/game';
import { setHapticsEnabled } from './haptics';

export type ThemeMode = 'dark' | 'light' | 'system';
export type PrimaryColor = 'indigo' | 'emerald' | 'blue' | 'rose' | 'amber' | 'fuchsia';
export type WrappedTheme = 'dark' | 'brand' | 'retro16bit';
export type WrappedTopCount = 3 | 5 | 10;
export type DefaultStartView = 'home' | 'library' | 'radar';
export type AppLanguage = 'fr' | 'en' | 'system';

export interface AppSettings {
  theme: ThemeMode;
  primaryColor: PrimaryColor;
  language: AppLanguage;
  defaultPlatform: string;
  enableHaptics: boolean;
  showDelta: boolean;
  defaultRadarSort: 'hypes' | 'date';
  libraryLayout: LibraryLayoutMode;
  radarLayout: LibraryLayoutMode;
  wrappedTheme: WrappedTheme;
  unlockedRetroSkin: boolean;
  wrappedShowHours: boolean;
  wrappedShowPlatform: boolean;
  wrappedShowDelta: boolean;
  wrappedShowArchetype: boolean;
  wrappedShowGoty: boolean;
  wrappedShowPlaying: boolean;
  wrappedTopCount: WrappedTopCount;
  defaultStartView: DefaultStartView;
  enableTgaModule: boolean;
}

const STORAGE_KEY = 'stagecleared-settings-v1';

export const PRIMARY_PALETTES: Array<{
  id: PrimaryColor;
  label: string;
  colorHex: string;
  gradient: string;
  description: string;
}> = [
  {
    id: 'indigo',
    label: 'Indigo RPG',
    colorHex: '#6366f1',
    gradient: 'from-indigo-500 via-indigo-600 to-purple-600',
    description: 'Ambiance néo-gaming signature & Twitch',
  },
  {
    id: 'emerald',
    label: 'Cyber Matrix',
    colorHex: '#10b981',
    gradient: 'from-emerald-500 via-emerald-600 to-teal-600',
    description: 'Ambiance Xbox & rétro cyberpunk',
  },
  {
    id: 'blue',
    label: 'Cobalt PlayStation',
    colorHex: '#2563eb',
    gradient: 'from-blue-500 via-blue-600 to-indigo-600',
    description: 'Ambiance PlayStation & Next-Gen',
  },
  {
    id: 'rose',
    label: 'Ruby Arcade',
    colorHex: '#f43f5e',
    gradient: 'from-rose-500 via-rose-600 to-pink-600',
    description: 'Énergie Nintendo & borne d\'arcade',
  },
  {
    id: 'amber',
    label: 'Trophy Hunter',
    colorHex: '#f59e0b',
    gradient: 'from-amber-500 via-amber-600 to-orange-600',
    description: 'Prestige The Game Awards & Trophées Platine',
  },
  {
    id: 'fuchsia',
    label: 'Synthwave Neon',
    colorHex: '#d946ef',
    gradient: 'from-fuchsia-500 via-fuchsia-600 to-purple-600',
    description: 'Vibes néon rétro-futuristes',
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  primaryColor: 'indigo',
  language: 'system',
  defaultPlatform: 'Aucune',
  enableHaptics: true,
  showDelta: true,
  defaultRadarSort: 'hypes',
  libraryLayout: 'grid',
  radarLayout: 'grid',
  wrappedTheme: 'dark',
  unlockedRetroSkin: false,
  wrappedShowHours: true,
  wrappedShowPlatform: true,
  wrappedShowDelta: true,
  wrappedShowArchetype: true,
  wrappedShowGoty: true,
  wrappedShowPlaying: true,
  wrappedTopCount: 5,
  defaultStartView: 'home',
  enableTgaModule: true,
};

/**
 * Récupère les paramètres enregistrés dans le localStorage
 */
export function getStoredSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/**
 * Détermine le thème effectif (sombre ou clair) en résolvant l'option 'system'
 * via la Media Query prefers-color-scheme native du navigateur / OS.
 */
export function getResolvedTheme(theme: ThemeMode): 'dark' | 'light' {
  if (theme === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark'; // Fallback par défaut
  }
  return theme;
}

/**
 * Applique le thème et la couleur primaire au niveau du document HTML
 */
export function applyThemeToDom(theme: ThemeMode, primaryColor: PrimaryColor): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const resolved = getResolvedTheme(theme);

  // 1. Classe Dark / Light
  if (resolved === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
  }

  // 2. Attribut data-primary pour les variables CSS dynamiques
  root.setAttribute('data-primary', primaryColor);
}

/**
 * Enregistre les paramètres dans le localStorage et applique les styles
 */
export function saveSettings(partial: Partial<AppSettings>): AppSettings {
  const current = getStoredSettings();
  const updated: AppSettings = { ...current, ...partial };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn('[Theme] Échec sauvegarde paramètres:', e);
    }
  }

  setHapticsEnabled(updated.enableHaptics);
  applyThemeToDom(updated.theme, updated.primaryColor);
  window.dispatchEvent(new CustomEvent('stagecleared-settings-changed', { detail: updated }));
  return updated;
}

/**
 * Hook React réactif pour consommer et modifier les paramètres de l'application
 */
export function useAppSettings() {
  const [settings, setSettings] = useState<AppSettings>(getStoredSettings);

  // Synchronise le thème initial et écoute les changements système si mode 'system'
  useEffect(() => {
    applyThemeToDom(settings.theme, settings.primaryColor);

    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleSystemChange = () => {
      if (settings.theme === 'system') {
        applyThemeToDom('system', settings.primaryColor);
        // Déclenche une réactivité locale
        setSettings((prev) => ({ ...prev }));
      }
    };

    mediaQuery.addEventListener('change', handleSystemChange);
    return () => mediaQuery.removeEventListener('change', handleSystemChange);
  }, [settings.theme, settings.primaryColor]);

  useEffect(() => {
    const handleSettingsChanged = (e: Event) => {
      const customEvent = e as CustomEvent<AppSettings>;
      if (customEvent.detail) {
        setSettings(customEvent.detail);
      }
    };

    window.addEventListener('stagecleared-settings-changed', handleSettingsChanged);
    return () => window.removeEventListener('stagecleared-settings-changed', handleSettingsChanged);
  }, []);

  const updateSettings = (partial: Partial<AppSettings>) => {
    const updated = saveSettings(partial);
    setSettings(updated);
  };

  const resolvedTheme = getResolvedTheme(settings.theme);

  return {
    settings,
    updateSettings,
    resolvedTheme,
    isDark: resolvedTheme === 'dark',
  };
}

const MIGRATION_EXPORTED_KEY = 'stagecleared_domain_migration_exported_at';
const MIGRATION_COLLAPSED_KEY = 'stagecleared_domain_migration_collapsed';
const DEV_PREVIEW_FALLBACK_URL = 'https://stagecleared.example.com';

export interface DomainMigrationInfo {
  /** Origine HTTPS cible normalisée (ex: "https://stagecleared.arkhworks.com") */
  targetOrigin: string;
  /** Nom d'hôte cible affiché à l'utilisateur (ex: "stagecleared.arkhworks.com") */
  targetHostname: string;
  /** URL complète avec raccourci ouvrant directement l'import JSON sur le nouveau domaine */
  importUrl: string;
  /** Indique un aperçu manuel local (?previewMigration=1 en mode dev) */
  isPreview: boolean;
}

interface ParsedOrigin {
  origin: string;
  hostname: string;
}

function isLocalOrVercelHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '[::1]' ||
    lower.endsWith('.local') ||
    lower.endsWith('.vercel.app')
  );
}

/**
 * Valide qu'une URL cible est une origine HTTPS personnalisée (hors localhost / *.vercel.app).
 * Tant que VITE_APP_URL n'est pas configuré vers un domaine personnalisé HTTPS, retourne null
 * afin de garder le bandeau de migration totalement dormant.
 */
export function parseCustomTargetOrigin(rawUrl: string | undefined): ParsedOrigin | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || isLocalOrVercelHost(parsed.hostname)) return null;
    return {
      origin: parsed.origin,
      hostname: parsed.hostname,
    };
  } catch {
    return null;
  }
}

/**
 * Détermine si l'instance courante tourne sur une ancienne URL *.vercel.app alors qu'un
 * domaine personnalisé HTTPS est configuré via VITE_APP_URL.
 * En développement local uniquement, `?previewMigration=1` permet de prévisualiser le bandeau.
 */
export function getDomainMigrationInfo(): DomainMigrationInfo | null {
  if (typeof window === 'undefined') return null;

  const configuredTarget = parseCustomTargetOrigin(import.meta.env.VITE_APP_URL);
  const params = new URLSearchParams(window.location.search);

  if (import.meta.env.DEV && params.get('previewMigration') === '1') {
    const previewTarget = configuredTarget ?? parseCustomTargetOrigin(DEV_PREVIEW_FALLBACK_URL)!;
    return {
      targetOrigin: previewTarget.origin,
      targetHostname: previewTarget.hostname,
      importUrl: `${previewTarget.origin}/?migrate=import`,
      isPreview: true,
    };
  }

  if (!configuredTarget) return null;

  const currentHost = window.location.hostname.toLowerCase();
  if (!currentHost.endsWith('.vercel.app')) return null;
  if (currentHost === configuredTarget.hostname.toLowerCase()) return null;

  return {
    targetOrigin: configuredTarget.origin,
    targetHostname: configuredTarget.hostname,
    importUrl: `${configuredTarget.origin}/?migrate=import`,
    isPreview: false,
  };
}

/** Indique si l'utilisateur arrive sur le nouveau domaine via le lien `?migrate=import`. */
export function isMigrationImportLanding(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('migrate') === 'import';
}

export function hasMigrationBackupExported(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.localStorage.getItem(MIGRATION_EXPORTED_KEY));
  } catch {
    return false;
  }
}

export function markMigrationBackupExported(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MIGRATION_EXPORTED_KEY, String(Date.now()));
  } catch {
    // Ignore si localStorage indisponible
  }
}

export function isMigrationBannerCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(MIGRATION_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMigrationBannerCollapsed(collapsed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (collapsed) {
      window.sessionStorage.setItem(MIGRATION_COLLAPSED_KEY, '1');
    } else {
      window.sessionStorage.removeItem(MIGRATION_COLLAPSED_KEY);
    }
  } catch {
    // Ignore si sessionStorage indisponible
  }
}

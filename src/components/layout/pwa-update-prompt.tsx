import { useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { APP_CHANGELOG } from '@/data/changelog';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';
import { useTranslation } from '@/lib/i18n';
import { RefreshCw, Sparkles, X, Loader2 } from 'lucide-react';

const LAST_SEEN_VERSION_KEY = 'stagecleared_last_seen_version';
const DISMISSED_SW_AT_KEY = 'stagecleared_pwa_dismissed_at';
const DISMISSED_VERSION_KEY = 'stagecleared_pwa_dismissed_version';
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000; // 1 heure
const VISIBILITY_THROTTLE_MS = 15 * 60 * 1000; // 15 minutes
const DISMISS_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 heures

interface RemoteVersionManifest {
  version?: string;
}

async function fetchRemoteAppVersion(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  try {
    const response = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as RemoteVersionManifest;
    return typeof data.version === 'string' && data.version.trim() ? data.version.trim() : null;
  } catch {
    return null;
  }
}

function isVersionDismissed(remoteVersion: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const rawAt = window.localStorage.getItem(DISMISSED_SW_AT_KEY);
    if (!rawAt) return false;
    const dismissedAt = Number(rawAt);
    if (!Number.isFinite(dismissedAt) || Date.now() - dismissedAt >= DISMISS_COOLDOWN_MS) {
      return false;
    }
    const dismissedVersion = window.localStorage.getItem(DISMISSED_VERSION_KEY) || '';
    if (dismissedVersion && dismissedVersion !== remoteVersion) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function clearDismissedUpdate(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DISMISSED_SW_AT_KEY);
    window.localStorage.removeItem(DISMISSED_VERSION_KEY);
  } catch {
    // Ignore si localStorage indisponible
  }
}

interface PwaUpdatePromptProps {
  onOpenReleaseNotes?: () => void;
}

/**
 * Gère le cycle de vie des mises à jour PWA (mode `prompt`) :
 * - Vérifie régulièrement la disponibilité d'un nouveau Service Worker (intervalle + retour au premier plan).
 * - Vérifie `/version.json` avant d'afficher le bandeau : un redéploiement technique sans changement de `__APP_VERSION__`
 *   (ex. sync TGA ou rebuild Vercel) ne dérange plus l'utilisateur et s'applique silencieusement au prochain démarrage.
 * - Signale discrètement la nouvelle version après rafraîchissement via un toast relié aux notes de version.
 */
export function PwaUpdatePrompt({ onOpenReleaseNotes }: PwaUpdatePromptProps) {
  const { t } = useTranslation();
  const [isUpdating, setIsUpdating] = useState(false);
  const [verifiedRemoteVersion, setVerifiedRemoteVersion] = useState<string | null>(null);

  const cleanupSwListenersRef = useRef<(() => void) | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const lastCheckAtRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);
  const onOpenReleaseNotesRef = useRef(onOpenReleaseNotes);
  const translationRef = useRef(t.pwaUpdate);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    onOpenReleaseNotesRef.current = onOpenReleaseNotes;
  }, [onOpenReleaseNotes]);

  useEffect(() => {
    translationRef.current = t.pwaUpdate;
  }, [t.pwaUpdate]);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onNeedRefresh() {
      void verifyAndPromptIfNewVersion();
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      registrationRef.current = registration;

      // Si un Service Worker est déjà en attente au lancement, on vérifie `/version.json`
      // avant de décider s'il s'agit d'une véritable nouvelle version applicative.
      if (registration.waiting) {
        void verifyAndPromptIfNewVersion();
      }

      const checkForUpdate = () => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) return;
        const now = Date.now();
        if (now - lastCheckAtRef.current < VISIBILITY_THROTTLE_MS) return;
        lastCheckAtRef.current = now;
        registration.update().catch(() => {
          // Mode hors-ligne ou erreur réseau transitoire : ignoré silencieusement
        });
      };

      // Vérification immédiate au démarrage (utile lors d'un lancement à froid en PWA mobile)
      checkForUpdate();

      const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          checkForUpdate();
        }
      };

      const intervalId = window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('focus', checkForUpdate);

      cleanupSwListenersRef.current?.();
      cleanupSwListenersRef.current = () => {
        window.clearInterval(intervalId);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('focus', checkForUpdate);
      };
    },
  });

  async function verifyAndPromptIfNewVersion(): Promise<void> {
    const remoteVersion = await fetchRemoteAppVersion();
    if (!isMountedRef.current) return;

    // Même version applicative (ou hors-ligne) : pas de bandeau intrusif
    if (!remoteVersion || remoteVersion === __APP_VERSION__) {
      setVerifiedRemoteVersion(null);
      setNeedRefresh(false);
      return;
    }

    if (isVersionDismissed(remoteVersion)) {
      setVerifiedRemoteVersion(null);
      setNeedRefresh(false);
      return;
    }

    setVerifiedRemoteVersion(remoteVersion);
    setNeedRefresh(true);
  }

  useEffect(() => {
    return () => {
      cleanupSwListenersRef.current?.();
    };
  }, []);

  // Détecte une montée de version effective (APP_VERSION + entrée présente dans APP_CHANGELOG) après rechargement
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const currentVersion = __APP_VERSION__;
      const rawPrevious = window.localStorage.getItem(LAST_SEEN_VERSION_KEY);
      // Normalise les anciens empreintes "<version>+<sha>" pour ne pas déclencher de faux toast lors de la migration
      const previousVersion = rawPrevious ? rawPrevious.split('+')[0] : null;
      window.localStorage.setItem(LAST_SEEN_VERSION_KEY, currentVersion);

      const hasReleaseNotes = APP_CHANGELOG.some((entry) => entry.version === currentVersion);

      if (previousVersion && previousVersion !== currentVersion && hasReleaseNotes) {
        const copy = translationRef.current;
        toast.info(copy.updatedToastTitle(currentVersion), {
          description: copy.updatedToastDesc,
          duration: 6000,
          action: onOpenReleaseNotesRef.current
            ? {
                label: copy.viewChangelog,
                onClick: () => {
                  onOpenReleaseNotesRef.current?.();
                },
              }
            : undefined,
        });
      }
    } catch {
      // Ignore si localStorage indisponible
    }
  }, []);

  if (!needRefresh || !verifiedRemoteVersion) return null;

  const handleRefresh = async () => {
    setIsUpdating(true);
    clearDismissedUpdate();

    let reloaded = false;
    const triggerReload = () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', triggerReload, { once: true });
    }

    // Filet de sécurité élargi (3,5 s) pour laisser aux mobiles le temps de finaliser `SKIP_WAITING`
    const fallbackTimer = window.setTimeout(triggerReload, 3500);

    try {
      await updateServiceWorker(true);
      const waitingWorker = registrationRef.current?.waiting;
      if (waitingWorker) {
        waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      }
    } catch {
      window.clearTimeout(fallbackTimer);
      triggerReload();
    }
  };

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(DISMISSED_SW_AT_KEY, String(Date.now()));
      if (verifiedRemoteVersion) {
        window.localStorage.setItem(DISMISSED_VERSION_KEY, verifiedRemoteVersion);
      }
    } catch {
      // Ignore si localStorage indisponible
    }
    setVerifiedRemoteVersion(null);
    setNeedRefresh(false);
  };

  return (
    <aside
      role="status"
      aria-live="polite"
      className="fixed z-[9998] bottom-[calc(4.8rem+env(safe-area-inset-bottom))] inset-x-3 sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[24rem] animate-in slide-in-from-bottom-4 fade-in duration-300"
    >
      <div className="rounded-2xl border border-brand/40 bg-card/95 backdrop-blur-2xl p-3.5 shadow-2xl ring-1 ring-brand/20 flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-brand/15 border border-brand/30 flex items-center justify-center shrink-0 mt-0.5">
          <Sparkles className="w-4 h-4 text-brand" />
        </div>

        <div className="flex-1 min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand">
            {t.pwaUpdate.badge}
          </span>
          <h4 className="font-bold text-sm text-card-foreground leading-snug mt-0.5">
            {t.pwaUpdate.title}
          </h4>
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {t.pwaUpdate.description}
          </p>

          <div className="mt-2.5 flex items-center gap-2">
            <Button
              size="xs"
              disabled={isUpdating}
              onClick={handleRefresh}
              className="h-7 px-3 rounded-lg bg-brand hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              {isUpdating ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              <span>{isUpdating ? t.pwaUpdate.updating : t.pwaUpdate.refreshNow}</span>
            </Button>

            <Button
              size="xs"
              variant="ghost"
              disabled={isUpdating}
              onClick={handleDismiss}
              className="h-7 px-2.5 rounded-lg text-xs text-muted-foreground hover:text-foreground"
            >
              {t.pwaUpdate.later}
            </Button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t.pwaUpdate.later}
          className="text-muted-foreground hover:text-foreground transition-colors p-1 -m-1 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}


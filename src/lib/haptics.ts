/**
 * Système de retours haptiques - StageCleared 🎮
 *
 * Déclenche des vibrations physiques sur smartphone (Android / iOS)
 * uniquement sur les interactions clés (notation, vote TGA, ajout/suppression, export HD)
 * et dans le respect strict du réglage utilisateur `enableHaptics`.
 * Dégrade silencieusement si l'API navigator.vibrate n'est pas disponible.
 */

const SETTINGS_STORAGE_KEY = 'stagecleared-settings-v1';

let cachedHapticsEnabled: boolean | null = null;
let listenersBound = false;

function readHapticsSettingFromStorage(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as { enableHaptics?: unknown };
    return parsed.enableHaptics !== false;
  } catch {
    return true;
  }
}

function ensureSettingListeners(): void {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;

  window.addEventListener('stagecleared-settings-changed', (event: Event) => {
    const detail = (event as CustomEvent<{ enableHaptics?: unknown }>).detail;
    if (detail && typeof detail.enableHaptics === 'boolean') {
      setHapticsEnabled(detail.enableHaptics);
    } else {
      cachedHapticsEnabled = readHapticsSettingFromStorage();
    }
  });

  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key === SETTINGS_STORAGE_KEY) {
      setHapticsEnabled(readHapticsSettingFromStorage());
    }
  });
}

/**
 * Met à jour immédiatement l'état haptique en mémoire et stoppe toute vibration en cours si désactivé.
 */
export function setHapticsEnabled(enabled: boolean): void {
  cachedHapticsEnabled = enabled;
  if (
    !enabled &&
    typeof window !== 'undefined' &&
    'navigator' in window &&
    typeof navigator.vibrate === 'function'
  ) {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignoré
    }
  }
}

/**
 * Indique si les retours haptiques sont actuellement autorisés par les préférences utilisateur.
 */
export function isHapticsEnabled(): boolean {
  ensureSettingListeners();
  if (cachedHapticsEnabled === null) {
    cachedHapticsEnabled = readHapticsSettingFromStorage();
  }
  return cachedHapticsEnabled;
}

function trigger(pattern: number | number[]): void {
  if (!isHapticsEnabled()) return;
  if (
    typeof window !== 'undefined' &&
    'navigator' in window &&
    typeof navigator.vibrate === 'function'
  ) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignoré si le navigateur bloque les vibrations non initiées directement par l'utilisateur
    }
  }
}

export const haptics = {
  /**
   * Micro-impulsion légère pour sélection ciblée (classement podium, pas de compteur, touche pad) (8ms)
   */
  selection: () => trigger(8),

  /**
   * Déplacement du curseur / slider de notation centésimale (10ms)
   */
  slider: () => trigger(10),

  /**
   * Bascule d'un état booléen (Switch, présélection GOTY) (12ms)
   */
  toggle: () => trigger(12),

  /**
   * Validation d'un vote The Game Awards : double pulsation rythmée [15ms, pause 40ms, 20ms]
   */
  vote: () => trigger([15, 40, 20]),

  /**
   * Succès d'opération (Ajout de jeu, export réussi, sauvegarde importée) : [10ms, pause 50ms, 15ms]
   */
  success: () => trigger([10, 50, 15]),

  /**
   * Avertissement ou suppression d'un élément : [25ms, pause 40ms, 25ms]
   */
  warning: () => trigger([25, 40, 25]),
};


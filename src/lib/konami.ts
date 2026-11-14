export type KonamiInput = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'B' | 'A';

export const KONAMI_SEQUENCE: readonly KonamiInput[] = [
  'UP',
  'UP',
  'DOWN',
  'DOWN',
  'LEFT',
  'RIGHT',
  'LEFT',
  'RIGHT',
  'B',
  'A',
];

export const KONAMI_OPEN_PAD_EVENT = 'stagecleared:open-konami-pad';

/**
 * Ouvre la manette tactile rétro (utilisée sur mobile via les 7 taps sur la version).
 */
export function openKonamiPad(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(KONAMI_OPEN_PAD_EVENT));
}

/**
 * Convertit un événement clavier en entrée Konami normalisée (compatible AZERTY/QWERTY).
 */
export function mapKeyboardEventToKonami(e: KeyboardEvent): KonamiInput | null {
  switch (e.code) {
    case 'ArrowUp':
      return 'UP';
    case 'ArrowDown':
      return 'DOWN';
    case 'ArrowLeft':
      return 'LEFT';
    case 'ArrowRight':
      return 'RIGHT';
    default:
      break;
  }

  const key = e.key.toLowerCase();
  if (key === 'b') return 'B';
  if (key === 'a') return 'A';
  return null;
}


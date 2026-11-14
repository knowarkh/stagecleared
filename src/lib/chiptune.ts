/**
 * Synthétiseur chiptune minimaliste 100 % Web Audio API (zéro ressource externe, compatible offline PWA).
 * Produit des sons rétro 8/16-bit uniquement sur geste utilisateur.
 */

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

function createAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    return new AudioCtx();
  } catch {
    return null;
  }
}

/**
 * Petit bip tactile rétro lors de la saisie d'une touche sur la manette Konami.
 */
export function playKonamiStepTone(stepIndex: number): void {
  const ctx = createAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // Fréquence légèrement montante au fil des 10 entrées
    const baseFreq = 330 + stepIndex * 35;
    osc.type = 'square';
    osc.frequency.setValueAtTime(baseFreq, now);

    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.07);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    void ctx.close().catch(() => {});
  }
}

/**
 * Fanfare arcade 4 notes (Do5 -> Mi5 -> Sol5 -> Do6) jouée au déblocage "STAGE CLEARED !".
 */
export function playStageClearedJingle(): void {
  const ctx = createAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, start: 0, duration: 0.09 },    // C5
      { freq: 659.25, start: 0.095, duration: 0.09 }, // E5
      { freq: 783.99, start: 0.19, duration: 0.09 },  // G5
      { freq: 1046.5, start: 0.285, duration: 0.34 }, // C6
    ];

    notes.forEach((note) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.001, now + note.start);
      gain.gain.linearRampToValueAtTime(0.07, now + note.start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.start + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.01);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
  } catch {
    void ctx.close().catch(() => {});
  }
}


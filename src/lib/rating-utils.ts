/**
 * Logique métier et helpers de notation centésimale (0 à 100)
 * et calcul de l'Indice de Divergence Critique (Delta Δ = Note Joueur - Note Presse)
 * Réf: docs/Spécification - Système de Notation StageCleared.pdf
 */

export type RatingTier = 'emerald' | 'amber' | 'rose';

export interface RatingColorConfig {
  tier: RatingTier;
  text: string;
  bg: string;
  border: string;
  progressBg: string;
  badgeClass: string;
  label: string;
}

/**
 * Retourne la configuration de couleur en fonction du palier centésimal
 * - 75 à 100 : Vert Émeraude (Jeu acclamé, recommandation prioritaire, GOTY)
 * - 50 à 74 : Ambre / Doré (Accueil mitigé ou réservé aux initiés)
 * - 0 à 49 : Rose / Rouge (Déception ou désintérêt prononcé)
 */
export function getRatingTier(rating: number): RatingColorConfig {
  if (rating >= 75) {
    return {
      tier: 'emerald',
      text: 'text-emerald-400',
      bg: 'bg-emerald-950/40',
      border: 'border-emerald-800/40',
      progressBg: 'bg-emerald-500',
      badgeClass: 'bg-emerald-950 text-emerald-400 border-emerald-800/50',
      label: 'Acclamé / Prétendant GOTY',
    };
  }

  if (rating >= 50) {
    return {
      tier: 'amber',
      text: 'text-amber-400',
      bg: 'bg-amber-950/40',
      border: 'border-amber-800/40',
      progressBg: 'bg-amber-500',
      badgeClass: 'bg-amber-950 text-amber-400 border-amber-800/50',
      label: 'Mitigé / Joueurs avertis',
    };
  }

  return {
    tier: 'rose',
    text: 'text-rose-400',
    bg: 'bg-rose-950/40',
    border: 'border-rose-800/40',
    progressBg: 'bg-rose-500',
    badgeClass: 'bg-rose-950 text-rose-400 border-rose-800/50',
    label: 'Déception critique',
  };
}

export type DeltaType =
  | 'marginal_favorite' // Delta > +10 (Coup de cœur marginal)
  | 'enthusiastic'      // +6 <= Delta <= +10
  | 'aligned'           // -5 <= Delta <= +5 (Alignement parfait)
  | 'severe'            // -10 <= Delta <= -6
  | 'disillusion';      // Delta < -10 (La désillusion / Regard sévère)

export interface DeltaInfo {
  delta: number;
  formattedDelta: string;
  type: DeltaType;
  title: string;
  description: string;
  badgeClass: string;
}

/**
 * Calcule l'Indice de Divergence Critique : Δ = Note Joueur - Note Presse
 */
export function calculateCriticDelta(
  playerRating: number,
  criticRating?: number
): DeltaInfo | null {
  if (playerRating <= 0 || criticRating === undefined || criticRating <= 0) {
    return null;
  }

  const delta = playerRating - criticRating;
  const formattedDelta = delta > 0 ? `+${delta} pts` : `${delta} pts`;

  if (delta > 10) {
    return {
      delta,
      formattedDelta,
      type: 'marginal_favorite',
      title: 'Coup de Cœur Marginal',
      description: 'Nettement plus enthousiaste que la presse',
      badgeClass: 'bg-emerald-950/80 text-emerald-400 border-emerald-800',
    };
  }

  if (delta >= 6) {
    return {
      delta,
      formattedDelta,
      type: 'enthusiastic',
      title: 'Regard Favorable',
      description: 'Plus enthousiaste que le consensus',
      badgeClass: 'bg-emerald-950/60 text-emerald-400 border-emerald-800/60',
    };
  }

  if (delta >= -5) {
    return {
      delta,
      formattedDelta,
      type: 'aligned',
      title: 'Alignement Parfait',
      description: 'En accord complet avec la presse',
      badgeClass: 'bg-neutral-900 text-neutral-300 border-neutral-700',
    };
  }

  if (delta >= -10) {
    return {
      delta,
      formattedDelta,
      type: 'severe',
      title: 'Regard Sévère',
      description: 'Plus critique que le consensus',
      badgeClass: 'bg-amber-950/60 text-amber-400 border-amber-800/60',
    };
  }

  return {
    delta,
    formattedDelta,
    type: 'disillusion',
    title: 'La Désillusion',
    description: 'Nettement plus critique que la presse',
    badgeClass: 'bg-rose-950/80 text-rose-400 border-rose-800',
  };
}

/**
 * Déclenche une vibration haptique légère sur smartphone tactile (10 ms)
 */
export function triggerHapticFeedback(durationMs = 10): void {
  if (typeof window !== 'undefined' && 'navigator' in window && navigator.vibrate) {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Ignoré si le navigateur bloque les vibrations non déclenchées par l'utilisateur
    }
  }
}


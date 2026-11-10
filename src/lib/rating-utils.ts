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
export function getRatingTier(rating: number, locale: 'fr' | 'en' = 'fr'): RatingColorConfig {
  if (rating >= 75) {
    return {
      tier: 'emerald',
      text: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-500/10 dark:bg-emerald-950/40',
      border: 'border-emerald-500/20 dark:border-emerald-800/40',
      progressBg: 'bg-emerald-500',
      badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      label: locale === 'en' ? 'Acclaimed / GOTY Contender' : 'Acclamé / Prétendant GOTY',
    };
  }

  if (rating >= 50) {
    return {
      tier: 'amber',
      text: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-amber-500/10 dark:bg-amber-950/40',
      border: 'border-amber-500/20 dark:border-amber-800/40',
      progressBg: 'bg-amber-500',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
      label: locale === 'en' ? 'Mixed / Seasoned Players' : 'Mitigé / Joueurs avertis',
    };
  }

  return {
    tier: 'rose',
    text: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-500/10 dark:bg-rose-950/40',
    border: 'border-rose-500/20 dark:border-rose-800/40',
    progressBg: 'bg-rose-500',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    label: locale === 'en' ? 'Critical Letdown' : 'Déception critique',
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
  criticRating?: number,
  locale: 'fr' | 'en' = 'fr'
): DeltaInfo | null {
  if (playerRating <= 0 || criticRating === undefined || criticRating <= 0) {
    return null;
  }

  const isEn = locale === 'en';
  const delta = playerRating - criticRating;
  const formattedDelta = delta > 0 ? `+${delta} pts` : `${delta} pts`;

  if (delta > 10) {
    return {
      delta,
      formattedDelta,
      type: 'marginal_favorite',
      title: isEn ? 'Sleeper Hit' : 'Coup de Cœur Marginal',
      description: isEn ? 'Significantly higher than critic consensus' : 'Nettement plus enthousiaste que la presse',
      badgeClass: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
    };
  }

  if (delta >= 6) {
    return {
      delta,
      formattedDelta,
      type: 'enthusiastic',
      title: isEn ? 'Favorable Stance' : 'Regard Favorable',
      description: isEn ? 'Higher than critic consensus' : 'Plus enthousiaste que le consensus',
      badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    };
  }

  if (delta >= -5) {
    return {
      delta,
      formattedDelta,
      type: 'aligned',
      title: isEn ? 'Perfect Alignment' : 'Alignement Parfait',
      description: isEn ? 'In complete agreement with critics' : 'En accord complet avec la presse',
      badgeClass: 'bg-muted text-foreground border-border',
    };
  }

  if (delta >= -10) {
    return {
      delta,
      formattedDelta,
      type: 'severe',
      title: isEn ? 'Critical View' : 'Regard Sévère',
      description: isEn ? 'More critical than consensus' : 'Plus critique que le consensus',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
    };
  }

  return {
    delta,
    formattedDelta,
    type: 'disillusion',
    title: isEn ? 'The Disillusion' : 'La Désillusion',
    description: isEn ? 'Significantly lower than critic consensus' : 'Nettement plus critique que la presse',
    badgeClass: 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40',
  };
}

import { haptics } from './haptics';

export { haptics };

/**
 * Déclenche une vibration haptique légère sur smartphone tactile (10 ms)
 * Rétrocompatibilité : utilise le module centralisé haptics.
 */
export function triggerHapticFeedback(durationMs = 10): void {
  if (durationMs <= 10) {
    haptics.slider();
  } else {
    haptics.selection();
  }
}


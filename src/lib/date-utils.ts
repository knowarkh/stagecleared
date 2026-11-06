/**
 * Utilitaires pour le calcul des comptes à rebours et l'ordonnancement temporel
 * Réf: docs/Cahier des Charges - StageCleared PWA.pdf (Section 4.3)
 */

export interface CountdownInfo {
  text: string;
  diffDays: number;
  isUrgent: boolean;    // Moins de 7 jours
  isReleased: boolean;  // Déjà paru
  badgeClass: string;
}

/**
 * Calcule le compte à rebours dynamique jusqu'à la date de sortie
 */
export function getReleaseCountdown(releaseDateUnix?: number): CountdownInfo {
  if (!releaseDateUnix) {
    return {
      text: 'Date TBD',
      diffDays: 9999,
      isUrgent: false,
      isReleased: false,
      badgeClass: 'bg-neutral-900 text-neutral-400 border-neutral-800',
    };
  }

  const now = Date.now();
  const diffMs = releaseDateUnix - now;
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      text: 'Disponible',
      diffDays,
      isUrgent: false,
      isReleased: true,
      badgeClass: 'bg-neutral-900 text-neutral-400 border-neutral-800',
    };
  }

  if (diffDays === 0) {
    return {
      text: 'Sortie aujourd’hui !',
      diffDays: 0,
      isUrgent: true,
      isReleased: true,
      badgeClass: 'bg-emerald-950 text-emerald-300 border-emerald-700 animate-pulse',
    };
  }

  if (diffDays === 1) {
    return {
      text: 'Sortie demain !',
      diffDays: 1,
      isUrgent: true,
      isReleased: false,
      badgeClass: 'bg-indigo-950 text-indigo-300 border-indigo-700',
    };
  }

  if (diffDays <= 7) {
    return {
      text: `Dans ${diffDays} jours`,
      diffDays,
      isUrgent: true,
      isReleased: false,
      badgeClass: 'bg-indigo-950/80 text-indigo-400 border-indigo-800/80 font-bold',
    };
  }

  if (diffDays <= 30) {
    return {
      text: `Dans ${diffDays} jours`,
      diffDays,
      isUrgent: false,
      isReleased: false,
      badgeClass: 'bg-neutral-900 text-neutral-300 border-neutral-800',
    };
  }

  const months = Math.floor(diffDays / 30);
  return {
    text: `Dans ~${months} mois`,
    diffDays,
    isUrgent: false,
    isReleased: false,
    badgeClass: 'bg-neutral-900/60 text-neutral-400 border-neutral-800',
  };
}

/**
 * Formate un timestamp Unix en date française lisible (ex: "18 novembre 2026")
 */
export function formatReadableDate(timestampUnix?: number): string {
  if (!timestampUnix) return 'Date non précisée';
  const date = new Date(timestampUnix);
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

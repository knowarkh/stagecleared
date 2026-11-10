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
export function getReleaseCountdown(releaseDateUnix?: number, locale: 'fr' | 'en' = 'fr'): CountdownInfo {
  const isEn = locale === 'en';

  if (!releaseDateUnix) {
    return {
      text: isEn ? 'TBD Date' : 'Date TBD',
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
      text: isEn ? 'Available' : 'Disponible',
      diffDays,
      isUrgent: false,
      isReleased: true,
      badgeClass: 'bg-neutral-900 text-neutral-400 border-neutral-800',
    };
  }

  if (diffDays === 0) {
    return {
      text: isEn ? 'Out today!' : 'Sortie aujourd’hui !',
      diffDays: 0,
      isUrgent: true,
      isReleased: true,
      badgeClass: 'bg-emerald-950 text-emerald-300 border-emerald-700 animate-pulse',
    };
  }

  if (diffDays === 1) {
    return {
      text: isEn ? 'Out tomorrow!' : 'Sortie demain !',
      diffDays: 1,
      isUrgent: true,
      isReleased: false,
      badgeClass: 'bg-indigo-950 text-indigo-300 border-indigo-700',
    };
  }

  if (diffDays <= 7) {
    return {
      text: isEn ? `In ${diffDays} days` : `Dans ${diffDays} jours`,
      diffDays,
      isUrgent: true,
      isReleased: false,
      badgeClass: 'bg-indigo-950/80 text-indigo-400 border-indigo-800/80 font-bold',
    };
  }

  if (diffDays <= 30) {
    return {
      text: isEn ? `In ${diffDays} days` : `Dans ${diffDays} jours`,
      diffDays,
      isUrgent: false,
      isReleased: false,
      badgeClass: 'bg-neutral-900 text-neutral-300 border-neutral-800',
    };
  }

  const months = Math.floor(diffDays / 30);
  return {
    text: isEn ? `In ~${months} mo.` : `Dans ~${months} mois`,
    diffDays,
    isUrgent: false,
    isReleased: false,
    badgeClass: 'bg-neutral-900/60 text-neutral-400 border-neutral-800',
  };
}

/**
 * Formate un timestamp Unix en date lisible (ex: "18 novembre 2026" ou "November 18, 2026")
 */
export function formatReadableDate(timestampUnix?: number, locale: 'fr' | 'en' = 'fr'): string {
  if (!timestampUnix) return locale === 'en' ? 'Unspecified date' : 'Date non précisée';
  const date = new Date(timestampUnix);
  return date.toLocaleDateString(locale === 'en' ? 'en-US' : 'fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Formate une date ISO (YYYY-MM-DD) en date concise (ex: "18 nov. 2026" ou "Nov 18, 2026")
 */
export function formatCompletedDate(isoDate?: string, locale: 'fr' | 'en' = 'fr'): string {
  if (!isoDate) return '';
  try {
    const parts = isoDate.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const day = parts[2] ? parseInt(parts[2], 10) : undefined;

    if (isNaN(year) || isNaN(month)) return isoDate;

    const date = new Date(year, month - 1, day || 1);
    return date.toLocaleDateString(locale === 'en' ? 'en-US' : 'fr-FR', {
      day: day ? 'numeric' : undefined,
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoDate;
  }
}


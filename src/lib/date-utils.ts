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
  if (!timestampUnix) return locale === 'en' ? 'Unspecified' : 'Non précisé';
  const date = new Date(timestampUnix);
  return date.toLocaleDateString(locale === 'en' ? 'en-US' : 'fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Formate une date ISO flexible (YYYY, YYYY-MM ou YYYY-MM-DD) en format concis
 * Ex: "2026" -> "2026", "2026-11" -> "nov. 2026", "2026-11-16" -> "16 nov. 2026"
 */
export function formatCompletedDate(isoDate?: string, locale: 'fr' | 'en' = 'fr'): string {
  if (!isoDate) return '';
  try {
    const parts = isoDate.split('-');
    const year = parseInt(parts[0], 10);
    if (isNaN(year)) return isoDate;

    const month = parts[1] ? parseInt(parts[1], 10) : undefined;
    const day = parts[2] ? parseInt(parts[2], 10) : undefined;

    // 1. Année seule (ex: "2026")
    if (month === undefined || isNaN(month)) {
      return `${year}`;
    }

    // 2. Année + Mois (ex: "2026-11") ou Date complète (ex: "2026-11-16")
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

/**
 * Formate une date ISO flexible en affichage noble complet (ex: "Novembre 2026", "2026", "16 novembre 2026")
 * Spécialement conçu pour la fiche jeu complète
 */
export function formatFlexibleCompletedDate(isoDate?: string, locale: 'fr' | 'en' = 'fr'): string {
  if (!isoDate) return '';
  const isEn = locale === 'en';
  try {
    const parts = isoDate.split('-');
    const year = parseInt(parts[0], 10);
    if (isNaN(year)) return isoDate;

    const month = parts[1] ? parseInt(parts[1], 10) : undefined;
    const day = parts[2] ? parseInt(parts[2], 10) : undefined;

    // 1. Année seule (ex: "2026")
    if (month === undefined || isNaN(month)) {
      return `${year}`;
    }

    // 2. Année + Mois sans jour (ex: "2026-11" -> "Novembre 2026")
    if (day === undefined || isNaN(day)) {
      const dummyDate = new Date(year, month - 1, 1);
      const rawMonth = dummyDate.toLocaleDateString(isEn ? 'en-US' : 'fr-FR', {
        month: 'long',
      });
      const capitalized = rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1);
      return `${capitalized} ${year}`;
    }

    // 3. Date complète avec jour (rétrocompatibilité "2026-11-16" -> "16 novembre 2026")
    const fullDate = new Date(year, month - 1, day);
    return fullDate.toLocaleDateString(isEn ? 'en-US' : 'fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

/**
 * Décompose une chaîne de complétion ISO ("YYYY", "YYYY-MM", "YYYY-MM-DD")
 * pour alimenter les sélecteurs souples d'année et de mois
 */
export function parseFlexibleCompletedDate(val?: string): { year: string; month: string } {
  if (!val) return { year: '', month: '' };
  const parts = val.split('-');
  const year = parts[0] || '';
  const month = parts[1] ? parts[1].padStart(2, '0') : '';
  return { year, month };
}

/**
 * Reconstruit la chaîne ISO souple à partir de l'année et du mois optionnel
 * Si aucun mois: "YYYY", si mois fourni: "YYYY-MM"
 */
export function buildFlexibleCompletedDate(year: string, month: string): string | undefined {
  const cleanYear = year.trim();
  if (!cleanYear) return undefined;
  const cleanMonth = month.trim();
  if (!cleanMonth) return cleanYear;
  return `${cleanYear}-${cleanMonth.padStart(2, '0')}`;
}

/**
 * Liste ordonnée des 12 mois traduits pour les menus déroulants
 */
export function getMonthsList(locale: 'fr' | 'en' = 'fr'): Array<{ value: string; label: string }> {
  const isEn = locale === 'en';
  return Array.from({ length: 12 }, (_, i) => {
    const monthNum = i + 1;
    const dummyDate = new Date(2026, i, 1);
    const monthName = dummyDate.toLocaleDateString(isEn ? 'en-US' : 'fr-FR', {
      month: 'long',
    });
    const label = monthName.charAt(0).toUpperCase() + monthName.slice(1);
    return {
      value: String(monthNum).padStart(2, '0'),
      label: `${String(monthNum).padStart(2, '0')} - ${label}`,
    };
  });
}


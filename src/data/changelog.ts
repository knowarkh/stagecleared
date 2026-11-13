export type ReleaseChannel = 'alpha' | 'beta' | 'rc' | 'stable';

export type ChangelogChangeType = 'feat' | 'fix' | 'perf' | 'docs';

export interface ChangelogItem {
  type: ChangelogChangeType;
  fr: string;
  en: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  channel: ReleaseChannel;
  title: {
    fr: string;
    en: string;
  };
  changes: ChangelogItem[];
}

/**
 * Déduit automatiquement le canal de publication à partir du numéro SemVer.
 */
export function getReleaseChannel(version: string): ReleaseChannel {
  const normalized = version.toLowerCase();
  if (normalized.includes('-alpha')) return 'alpha';
  if (normalized.includes('-beta')) return 'beta';
  if (normalized.includes('-rc')) return 'rc';
  return 'stable';
}

/**
 * Journal des versions embarqué dans l'application (classé de la plus récente à la plus ancienne).
 * Permet un affichage 100 % hors ligne dans l'onglet À propos.
 */
export const APP_CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.0.0-beta.1',
    date: '2026-11-13',
    channel: 'beta',
    title: {
      fr: 'Bêta Publique Technique — Socle Local-First Complet',
      en: 'Public Beta Milestone — Complete Local-First Foundation',
    },
    changes: [
      {
        type: 'feat',
        fr: 'Ludothèque souveraine IndexedDB (Dexie.js) avec 6 statuts, notation /100, double jauge Δ presse et sauvegarde/restauration JSON.',
        en: 'Sovereign IndexedDB library (Dexie.js) with 6 statuses, 100-point rating, critic Δ dual gauge, and JSON backup/restore.',
      },
      {
        type: 'feat',
        fr: 'Recherche IGDB v4 via proxy sécurisé /api/games, Radar de sorties et calendrier Wishlist avec compte à rebours.',
        en: 'IGDB v4 search via secure /api/games proxy, Release Radar, and Wishlist countdown calendar.',
      },
      {
        type: 'feat',
        fr: 'Module The Game Awards (prétendants GOTY, votes et archives) et Bilan Annuel « Game Wrapped » exportable en HD Retina côté client.',
        en: 'The Game Awards module (GOTY contenders, predictions & archives) and Annual « Game Wrapped » with client-side Retina HD export.',
      },
      {
        type: 'feat',
        fr: 'Guide rapide « ? » dans l’en-tête, onglet À propos dynamique relié au build et support bilingue FR/EN.',
        en: 'Quick help « ? » header dialog, build-driven dynamic About tab, and full FR/EN localization.',
      },
    ],
  },
];


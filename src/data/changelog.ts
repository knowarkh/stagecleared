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
    version: '1.0.0',
    date: '2026-12-10',
    channel: 'stable',
    title: {
      fr: 'Version 1.0.0 — Sortie Publique Stable & Socle stagecleared.arkhworks.com',
      en: 'Version 1.0.0 — Public Stable Release & stagecleared.arkhworks.com Launch',
    },
    changes: [
      {
        type: 'feat',
        fr: 'Ouverture publique officielle : activation des liens GitHub Issues dans Paramètres → À propos et suivi des performances Web Vitals via Vercel Speed Insights.',
        en: 'Official public launch: enabled GitHub Issues links in Settings → About and Web Vitals monitoring via Vercel Speed Insights.',
      },
      {
        type: 'feat',
        fr: 'Watermarks des exports HD (Game Wrapped, Grille TGA, Hall of Fame, Podium Top 3) alignés sur stagecleared.arkhworks.com et publication automatisée des GitHub Releases.',
        en: 'HD export watermarks (Game Wrapped, TGA Grid, Hall of Fame, Top 3 Podium) aligned to stagecleared.arkhworks.com with automated GitHub Releases.',
      },
      {
        type: 'fix',
        fr: 'Durcissement sécurité et robustesse : validation stricte des entrées du proxy IGDB (échappement APICalypse, timeouts réseau) et assainissement complet des sauvegardes JSON avant import IndexedDB.',
        en: 'Security and robustness hardening: strict IGDB proxy input validation (APICalypse escaping, network timeouts) and full JSON backup sanitization before IndexedDB import.',
      },
    ],
  },
  {
    version: '1.0.0-beta.4',
    date: '2026-12-10',
    channel: 'beta',
    title: {
      fr: 'Bêta 4 — Game Wrapped Stories, Cockpit KPIs, Migration Domaine & Socle SEO',
      en: 'Beta 4 — Game Wrapped Stories, Cockpit KPIs, Domain Migration & SEO Foundation',
    },
    changes: [
      {
        type: 'feat',
        fr: 'Game Wrapped enrichi : mode Stories interactif, archétypes gamer, top genres, récapitulatif GOTY TGA et suivi des jeux en cours.',
        en: 'Enhanced Game Wrapped: interactive Stories mode, gamer archetypes, top genres, TGA GOTY recap, and currently playing showcase.',
      },
      {
        type: 'feat',
        fr: 'Cockpit d’accueil : ajout des KPIs « Jeux finis sur l’année courante » et « Backlog » pour un suivi instantané.',
        en: 'Home Cockpit: added « Finished this year » and « Backlog » KPIs for instant progress tracking.',
      },
      {
        type: 'feat',
        fr: 'Préparation de la migration vers stagecleared.arkhworks.com : bandeau guidé d’export/import JSON avec raccourci ?migrate=import, socle SEO complet (OpenGraph, JSON-LD, sitemap) et en-têtes HTTP durcis.',
        en: 'Domain migration readiness for stagecleared.arkhworks.com: guided JSON export/import banner with ?migrate=import shortcut, full SEO foundation (OpenGraph, JSON-LD, sitemap), and hardened HTTP headers.',
      },
      {
        type: 'fix',
        fr: 'Ergonomie mobile uniformisée sur l’ensemble des vues, formulaire d’édition de jeu réordonné chronologiquement et filtrage fiable du bandeau de mise à jour PWA via /version.json.',
        en: 'Unified mobile layout across all views, chronologically reordered game edit form, and reliable PWA update banner filtering via /version.json.',
      },
    ],
  },
  {
    version: '1.0.0-beta.3',
    date: '2026-11-26',
    channel: 'beta',
    title: {
      fr: 'Bêta 3 — Synchronisation IGDB, Fiabilisation TGA & Télémétrie Privée',
      en: 'Beta 3 — IGDB Sync, TGA Reliability & Privacy-First Telemetry',
    },
    changes: [
      {
        type: 'feat',
        fr: 'Enrichissement IGDB intelligent : mise à jour silencieuse lors du passage Wishlist → Ludothèque et bouton « Synchroniser IGDB » étendu aux notes presse et dates de sortie manquantes.',
        en: 'Smart IGDB enrichment: silent metadata sync on Wishlist → Library transitions and expanded « Sync with IGDB » button for missing press scores and release dates.',
      },
      {
        type: 'feat',
        fr: 'Formulaire de contact Web3Forms opérationnel avec contexte technique automatique (version, langue, thème), validation e-mail et double vérification du cooldown.',
        en: 'Operational Web3Forms contact form with automatic technical context (version, language, theme), email validation, and cooldown double-check.',
      },
      {
        type: 'feat',
        fr: 'Intégration de Vercel Web Analytics sans cookies tiers avec exclusion dédiée des routes /_vercel/ dans le routage SPA et Workbox.',
        en: 'Cookieless Vercel Web Analytics integration with dedicated /_vercel/ exclusions in SPA rewrites and Workbox.',
      },
      {
        type: 'fix',
        fr: 'Module TGA : sélecteur visuel de jeux pour les pronostics, restauration Game of the Year, détection stricte des lauréats, statut pré-cérémonie corrigé et export mobile débloqué.',
        en: 'TGA module: visual game picker for predictions, Game of the Year restoration, strict winner detection, fixed pre-ceremony status, and unlocked mobile export.',
      },
      {
        type: 'fix',
        fr: 'Navigation fluide sans redirections forcées, badges compteur sur le Radar, boutons d’ajout desktop et cycle de mise à jour PWA affiné (report 24 h et toast ciblé par version).',
        en: 'Smooth navigation without forced redirects, Radar counter badges, desktop add buttons, and refined PWA update flow (24h snooze and version-scoped toast).',
      },
    ],
  },
  {
    version: '1.0.0-beta.2',
    date: '2026-11-16',
    channel: 'beta',
    title: {
      fr: 'Bêta 2 — Ergonomie Mobile, Moteur PWA & Expérience Tactile',
      en: 'Beta 2 — Mobile Ergonomics, PWA Engine & Tactile Experience',
    },
    changes: [
      {
        type: 'feat',
        fr: 'Cycle de vie PWA : bandeau de notification de mise à jour instantanée avec rechargement à chaud et toast post-livraison présentant les nouveautés.',
        en: 'PWA lifecycle: instant update notification banner with hot reload and post-delivery toast highlighting new features.',
      },
      {
        type: 'feat',
        fr: 'Bouton d’action flottant (FAB) mobile étendu rétractable au défilement, avec rendu bimodal adapté (néon vibrant en thème sombre, badge émail laqué en thème clair).',
        en: 'Extended mobile floating action button (FAB) that collapses on scroll, with adaptive dual-theme styling (vibrant neon in dark mode, lacquered enamel badge in light mode).',
      },
      {
        type: 'feat',
        fr: 'Hall of Fame GOTY rétrospectif multi-années avec podium Top 3, statistiques de complétion et exportation visuelle mobile avec Web Share natif.',
        en: 'Multi-year retrospective GOTY Hall of Fame with Top 3 podium, completion stats, and mobile visual export with native Web Share.',
      },
      {
        type: 'feat',
        fr: 'Formulaire de contact privé et sécurisé (Web3Forms) avec protection anti-spam triple niveau (honeypot, time-trap et rate-limit sans captcha intrusif).',
        en: 'Secure private contact form (Web3Forms) with triple-layer anti-spam protection (honeypot, time-trap, and rate-limit without intrusive captchas).',
      },
      {
        type: 'perf',
        fr: 'Recherche IGDB optimisée : filtrage par typologie (jeux principaux vs DLC/mods), double requête parallèle et correction de routage proxy 404 sur PWA/mobile.',
        en: 'Optimized IGDB search: game-type filtering (main games vs DLCs/mods), parallel dual querying, and 404 proxy routing fix on PWA/mobile.',
      },
      {
        type: 'fix',
        fr: 'Refonte de l’ergonomie mobile (bottom-sheets, cibles tactiles élargies, safe-areas, vibration haptique 10ms, padding aéré du bouton d’accueil) et passe éditoriale FR/EN.',
        en: 'Mobile ergonomics overhaul (bottom-sheets, enlarged touch targets, safe-areas, 10ms haptics, airy home button padding) and complete FR/EN editorial review.',
      },
      {
        type: 'feat',
        fr: 'Easter egg Konami Code (audio chiptune Web Audio API, confettis pixels et skin rétro 16-Bit pour l’export HD).',
        en: 'Konami Code easter egg (Web Audio API chiptune, pixel confetti, and 16-Bit retro skin for HD exports).',
      },
    ],
  },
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


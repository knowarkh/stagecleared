/**
 * StageCleared 🎮 - Pipeline d'Ingestion Automatisé The Game Awards (TGA)
 *
 * Ce script extrait les catégories et jeux nommés depuis l'API publique MediaWiki (Wikipédia)
 * pour n'importe quelle édition (2014 à 2026), réconcilie chaque jeu avec l'API IGDB
 * pour récupérer son identifiant unique, sa vraie jaquette HD Retina (t_cover_big)
 * et son année de sortie officielle.
 *
 * Usage :
 *   node scripts/sync-tga.ts [--year=2025] [--dry-run] [--force-igdb]
 *   node scripts/sync-tga.ts --all [--force-igdb]
 */

import fs from 'fs';
import path from 'path';

const CURRENT_YEAR = new Date().getFullYear();
const FIRST_TGA_YEAR = 2014;

export interface NomineeItem {
  igdbId: number;
  title: string;
  coverUrl: string;
  releaseYear: number;
  winner?: boolean;
}

export interface CategoryItem {
  slug: string;
  name: string;
  description: string;
  nominees: NomineeItem[];
}

export interface TgaNomineesFile {
  year: number;
  updatedAt?: string;
  categories: CategoryItem[];
}

// Descriptions standard des catégories officielles TGA
const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  'game-of-the-year':
    'Récompense le jeu offrant la meilleure expérience absolue dans tous les domaines créatifs et techniques.',
  'best-game-direction':
    "Récompense la vision créative exceptionnelle et l'innovation dans la conception et la réalisation du jeu.",
  'best-narrative':
    "Distingue une écriture scénaristique et un développement narratif exceptionnels dans un jeu vidéo.",
  'best-art-direction':
    "Salue les accomplissements artistiques exceptionnels en matière de design, d'animation et de direction visuelle.",
  'best-score-and-music':
    "Célèbre la musique originale, les thèmes instrumentaux et la bande-son globale d'un jeu vidéo.",
  'best-score-music':
    "Célèbre la musique originale, les thèmes instrumentaux et la bande-son globale d'un jeu vidéo.",
  'best-score-soundtrack':
    "Célèbre la musique originale, les thèmes instrumentaux et la bande-son globale d'un jeu vidéo.",
  'best-music-sound-design':
    "Récompense l'excellence combinée de la bande-son originale et de la conception sonore immersive.",
  'best-audio-design':
    "Récompense l'excellence de la conception sonore, des effets audio ambiants et du mixage immersif.",
  'best-performance':
    "Distingue la meilleure interprétation d'un comédien ou doubleur en motion capture et voix.",
  'innovation-in-accessibility':
    "Honore le jeu ou la technologie faisant progresser l'accessibilité logicielle et matérielle pour tous.",
  'games-for-impact':
    'Récompense un jeu stimulant la réflexion doté d’un message social ou écologique marquant.',
  'games-for-change':
    'Récompense un jeu stimulant la réflexion doté d’un message social ou humain profond.',
  'best-ongoing-game':
    'Récompense le développement continu remarquable et le renouvellement de contenu au fil des saisons.',
  'best-community-support':
    "Salue la transparence, l'écoute et l'animation exemplaire de la communauté par les développeurs.",
  'best-independent-game':
    'Distingue la réalisation créative et technique exceptionnelle d’un studio indépendant.',
  'best-indie-game':
    'Distingue la réalisation créative et technique exceptionnelle d’un studio indépendant.',
  'best-debut-indie-game':
    'Salue le premier jeu vidéo remarquable développé par un nouveau studio indépendant.',
  'best-debut-game':
    'Salue le premier jeu vidéo remarquable développé par un nouveau studio indépendant.',
  'fresh-indie-game':
    'Salue le premier jeu vidéo remarquable développé par un nouveau studio indépendant.',
  'best-mobile-game':
    'Célèbre le meilleur jeu conçu prioritairement pour smartphones et tablettes.',
  'best-mobile-handheld-game':
    'Célèbre le meilleur jeu conçu pour smartphones, tablettes ou consoles nomades.',
  'best-handheld-game':
    'Célèbre le meilleur jeu conçu spécifiquement pour les consoles de jeu portables.',
  'best-vr-ar-game':
    'Récompense la meilleure expérience en réalité virtuelle ou réalité augmentée.',
  'best-vr-game':
    'Récompense la meilleure expérience immersive en réalité virtuelle.',
  'best-action-game':
    "Célèbre le meilleur jeu d'action centré sur le combat et l'intensité des mécaniques de jeu.",
  'best-shooter':
    "Célèbre le meilleur jeu de tir à la première ou troisième personne centré sur l'action et la précision.",
  'best-action-adventure-game':
    "Récompense la combinaison parfaite entre mécaniques d'action et exploration scénarisée.",
  'best-action-adventure':
    "Récompense la combinaison parfaite entre mécaniques d'action et exploration scénarisée.",
  'best-role-playing-game':
    "Distingue le meilleur jeu de rôle offrant une progression riche et un univers profond.",
  'best-fighting-game':
    "Salue le meilleur jeu de combat en un-contre-un compétitif et technique.",
  'best-family-game':
    'Distingue le meilleur jeu accessible, convivial et rassembleur pour tous les âges et en famille.',
  'best-sim-strategy-game':
    'Célèbre le meilleur jeu de réflexion, de gestion économique ou de stratégie tactique.',
  'best-strategy-game':
    'Célèbre le meilleur jeu de réflexion, de gestion ou de stratégie tactique.',
  'best-sports-racing-game':
    'Distingue le meilleur jeu de simulation sportive traditionnelle ou de course automobile.',
  'best-multiplayer-game':
    'Salue l’excellence du gameplay multijoueur coopératif ou compétitif en ligne.',
  'best-multiplayer':
    'Salue l’excellence du gameplay multijoueur coopératif ou compétitif en ligne.',
  'best-online-experience':
    'Salue l’excellence du gameplay multijoueur connecté et des fonctionnalités en ligne.',
  'most-anticipated-game':
    'Récompense le jeu en cours de développement suscitant la plus forte attente auprès du public.',
  'best-adaptation':
    "Honore la meilleure adaptation d'une franchise de jeu vidéo en film, série ou média dérivé.",
  'players-voice':
    'Récompense 100% élue par les votes directs des joueurs à travers le monde.',
  'player-s-voice':
    'Récompense 100% élue par les votes directs des joueurs à travers le monde.',
  'content-creator-of-the-year':
    "Salue un créateur de contenu ou streamer ayant eu un impact positif majeur sur la communauté.",
  'trending-gamer':
    'Salue une personnalité marquante du streaming ou de la création de contenu vidéo gaming.',
  'best-esports-game':
    'Distingue le jeu offrant la scène compétitive et l’expérience de tournoi la plus aboutie.',
  'esports-game-of-the-year':
    'Distingue le jeu offrant la scène compétitive et l’expérience de tournoi la plus aboutie.',
  'best-esports-athlete':
    'Récompense le joueur professionnel ayant délivré les performances les plus impressionnantes de l’année.',
  'best-esports-player':
    'Récompense le joueur professionnel ayant délivré les performances les plus impressionnantes de l’année.',
  'esports-player-of-the-year':
    'Récompense le joueur professionnel ayant dominé la scène compétitive internationale.',
  'best-esports-team':
    'Salue l’organisation ou l’équipe ayant dominé les compétitions mondiales de la saison.',
  'esports-team-of-the-year':
    'Salue l’équipe ayant remporté les titres majeurs de la scène compétitive.',
  'best-esports-coach':
    'Récompense l’entraîneur dont la stratégie et le leadership ont mené son équipe au sommet.',
  'best-esports-event':
    'Salue le tournoi ou championnat majeur offrant la production et le spectacle les plus mémorables.',
  'best-esports-moment':
    'Salue l’action ou le retournement de situation le plus mémorable de la saison compétitive.',
  'best-esports-host':
    'Récompense l’animateur, commentateur ou analyste ayant sublimé les retransmissions eSport.',
  'developer-of-the-year':
    'Récompense le studio ayant fait preuve d’une créativité et d’une maîtrise technique exceptionnelles.',
  'best-fan-creation':
    'Salue les mods, courts-métrages ou projets amateurs exceptionnels créés par la communauté.',
  'student-game-award':
    'Distingue le meilleur projet de jeu vidéo réalisé dans un cadre universitaire ou académique.',
  'best-student-game':
    'Distingue le meilleur projet de jeu vidéo réalisé dans un cadre universitaire ou académique.',
  'chinese-fan-game-award':
    'Récompense élue par les joueurs en Chine célébrant les productions les plus populaires de l’année.',
  'industry-icon-award':
    'Hommage d’honneur saluant une personnalité ayant marqué à jamais l’histoire du jeu vidéo.',
  'global-gaming-citizens':
    'Honore les personnalités et initiatives utilisant le jeu vidéo pour générer un changement social positif.',
  'best-remaster':
    'Distingue la meilleure remise au goût du jour technique et visuelle d’un classique du jeu vidéo.',
};

/**
 * Charge les variables du fichier .env ou .env.local si non définies dans process.env
 */
function loadEnvFile(envPath: string) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf-8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

/**
 * Calcule le coefficient de similarité de Sørensen-Dice entre deux chaînes
 */
function diceCoefficient(str1: string, str2: string): number {
  const s1 = str1.toLowerCase().replace(/[^a-z0-9]/g, '');
  const s2 = str2.toLowerCase().replace(/[^a-z0-9]/g, '');

  if (s1 === s2) return 1.0;
  if (s1.length < 2 || s2.length < 2) return 0.0;

  const getBigrams = (str: string) => {
    const bigrams = new Map<string, number>();
    for (let i = 0; i < str.length - 1; i++) {
      const bigram = str.slice(i, i + 2);
      bigrams.set(bigram, (bigrams.get(bigram) || 0) + 1);
    }
    return bigrams;
  };

  const b1 = getBigrams(s1);
  const b2 = getBigrams(s2);
  let intersection = 0;

  for (const [bg, count1] of b1.entries()) {
    const count2 = b2.get(bg) || 0;
    intersection += Math.min(count1, count2);
  }

  return (2.0 * intersection) / (s1.length - 1 + (s2.length - 1));
}

/**
 * Convertit un nom de catégorie en slug URL standardisé
 */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Nettoie un nom de catégorie Wikipédia de manière robuste (élimine styles, media queries, refs, data-mw, résidus parsoid)
 */
function cleanCategoryHeader(raw: string): string {
  let s = raw;
  // 1. Supprime les blocs style, script, sup (notes de bas de page)
  s = s.replace(/<style[\s\S]*?<\/style>/gi, '');
  s = s.replace(/<script[\s\S]*?<\/script>/gi, '');
  s = s.replace(/<sup[\s\S]*?<\/sup>/gi, '');
  // 2. Supprime les attributs MediaWiki complexes qui polluent le texte (data-mw, etc.)
  s = s.replace(/data-mw=['"][\s\S]*?['"](?=[\s/>])/gi, '');
  // 3. Supprime les balises link, meta, style
  s = s.replace(/<(link|meta|style)\b[^>]*\/?>/gi, '');
  // 4. Supprime toutes les balises HTML restantes
  s = s.replace(/<[^>]+>/g, '');
  // 5. Décode les entités et normalise les espaces
  s = s
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\u00A0/g, ' ')
    .replace(/\[[a-z0-9]+\]/gi, '') // Supprime les notes [d], [f], [h]
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // 6. Nettoie les résidus MediaWiki éventuels (ex: i":0}}]}' id="mwBVA"/>)
  s = s.replace(/^[^{}<>]*?(?:data-mw|i":0|id=['"]mw)[^>]*?>/gi, '');
  s = s.replace(/.*?[}\]"']\s*(?:id=['"][^'"]*['"])?\s*\/?\s*>/gi, '');
  s = s.replace(/id=['"]mw[a-zA-Z0-9]+['"]\s*\/?\s*>/gi, '');
  s = s.replace(/^.*?>/g, '');
  s = s.replace(/^[a-z0-9"'{}:,\]\s\\/=-]*id=['"][^'"]+['"]\s*\/?\s*>/gi, '');
  return s.trim();
}

/**
 * Génère un hash numérique déterministe pour les catégories hors-jeu
 */
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

/**
 * Détecte si une catégorie est hors-jeu (Adaptations, eSport, Créateurs)
 * et ne doit jamais faire l'objet de requêtes vers le catalogue de jeux vidéo IGDB.
 */
function isNonGameCategorySlug(slug: string): boolean {
  const s = slug.toLowerCase();
  return (
    s.includes('adaptation') ||
    s.includes('esports-athlete') ||
    s.includes('esports-player') ||
    s.includes('player-of-the-year') ||
    s.includes('esports-team') ||
    s.includes('team-of-the-year') ||
    s.includes('esports-coach') ||
    s.includes('esports-event') ||
    s.includes('esports-moment') ||
    s.includes('esports-host') ||
    s.includes('creator') ||
    s.includes('trending-gamer') ||
    s.includes('developer-of-the-year') ||
    s.includes('industry-icon') ||
    s.includes('global-gaming-citizens') ||
    s.includes('fan-creation')
  );
}

/**
 * Nettoie un titre extrait du HTML pour la recherche IGDB (normalise les espaces insécables)
 */
function cleanExtractedTitle(rawTitle: string, preserveRole = false): string {
  let s = rawTitle
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<sup[\s\S]*?<\/sup>/gi, '')
    .replace(/<[^>]+>/g, ''); // Supprime les balises HTML restantes

  if (!preserveRole) {
    // Supprime uniquement le studio/éditeur après un tiret entouré d'espaces (ex: "Jeu – Studio")
    // Préserve scrupuleusement les mots composés à trait d'union (ex: "Spider-Man", "Half-Life", "Pac-Man")
    s = s.replace(/\s+[-–—]\s+.*$/, '');
  }

  return s
    .replace(/\s*\([^)]*video game[^)]*\)/i, '') // Supprime les suffixes Wikipédia "(video game)"
    .replace(/\s*\([^)]*remake[^)]*\)/i, '')
    .replace(/\u00A0/g, ' ') // Non-breaking space crucial pour les recherches IGDB !
    .replace(/[\u2000-\u200F\u2028-\u202F\u205F\u3000]/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/\[[a-z0-9]+\]/gi, '')
    .replace(/‡/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Récupère ou met en cache le token Twitch OAuth
 */
let cachedTwitchToken: string | null = null;
async function getTwitchToken(): Promise<string | null> {
  if (cachedTwitchToken) return cachedTwitchToken;

  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.warn('⚠️ TWITCH_CLIENT_ID ou TWITCH_CLIENT_SECRET manquant dans l’environnement.');
    return null;
  }

  try {
    const url = `https://id.twitch.tv/oauth2/token?client_id=${encodeURIComponent(
      clientId
    )}&client_secret=${encodeURIComponent(clientSecret)}&grant_type=client_credentials`;

    const res = await fetch(url, { method: 'POST' });
    if (!res.ok) {
      console.error('❌ Échec Twitch OAuth:', res.status, res.statusText);
      return null;
    }

    const data = (await res.json()) as { access_token: string };
    cachedTwitchToken = data.access_token;
    return cachedTwitchToken;
  } catch (err) {
    console.error('❌ Erreur réseau lors de la connexion Twitch OAuth:', err);
    return null;
  }
}

// Cache en mémoire pour éviter les requêtes redondantes sur IGDB
interface IgdbMatchResult {
  igdbId: number;
  title: string;
  coverUrl: string;
  releaseYear: number;
}
const igdbMemoryCache = new Map<string, IgdbMatchResult | null>();

/**
 * Recherche et réconciliation d'un jeu sur l'API IGDB v4
 */
async function searchIgdbGame(
  title: string,
  token: string,
  targetYear: number
): Promise<IgdbMatchResult | null> {
  const clientId = process.env.TWITCH_CLIENT_ID!;

  // Pour les performances d'acteur, on extrait le nom du jeu après le tiret pour IGDB
  let queryTitle = cleanExtractedTitle(title, true);
  if (queryTitle.includes(' as ') && queryTitle.includes(' – ')) {
    queryTitle = queryTitle.split(' – ')[1]?.trim() || queryTitle;
  }
  queryTitle = cleanExtractedTitle(queryTitle, false);

  if (!queryTitle || queryTitle.length < 2) return null;

  // Ignorer les entrées placeholder (TBD / TBA) qui ne doivent pas être matchées sur IGDB
  if (/^(tb[da]|to be (determined|announced))$/i.test(queryTitle)) {
    return null;
  }

  const cacheKey = `${queryTitle.toLowerCase()}_${targetYear}`;
  if (igdbMemoryCache.has(cacheKey)) {
    return igdbMemoryCache.get(cacheKey)!;
  }

  // Requête vers IGDB avec fallback intelligent
  const queriesToTry: string[] = [queryTitle];

  // Fallback 1 : Remplacement chiffres romains <-> arabes
  if (/\bII\b/i.test(queryTitle)) queriesToTry.push(queryTitle.replace(/\bII\b/i, '2'));
  else if (/\b2\b/.test(queryTitle)) queriesToTry.push(queryTitle.replace(/\b2\b/, 'II'));
  if (/\bIII\b/i.test(queryTitle)) queriesToTry.push(queryTitle.replace(/\bIII\b/i, '3'));
  else if (/\b3\b/.test(queryTitle)) queriesToTry.push(queryTitle.replace(/\b3\b/, 'III'));
  if (/\bIV\b/i.test(queryTitle)) queriesToTry.push(queryTitle.replace(/\bIV\b/i, '4'));
  else if (/\b4\b/.test(queryTitle)) queriesToTry.push(queryTitle.replace(/\b4\b/, 'IV'));
  if (/\bVII\b/i.test(queryTitle)) queriesToTry.push(queryTitle.replace(/\bVII\b/i, '7'));
  else if (/\b7\b/.test(queryTitle)) queriesToTry.push(queryTitle.replace(/\b7\b/, 'VII'));

  // Fallback 2 : Titre avant les deux-points si sous-titre
  if (queryTitle.includes(':')) {
    const mainTitle = queryTitle.split(':')[0].trim();
    if (mainTitle.length >= 3 && !queriesToTry.includes(mainTitle)) {
      queriesToTry.push(mainTitle);
    }
  }

  for (const q of queriesToTry) {
    const escapedQuery = q.replace(/"/g, '\\"');
    // Augmentation de limit à 20 avec métadonnées game_type / notoriété pour éviter les mods, ports obscurs et éditions dérivées
    const body = `fields id, name, game_type, version_parent, parent_game, cover.image_id, cover.url, first_release_date, total_rating_count, aggregated_rating_count, hypes; search "${escapedQuery}"; limit 20;`;

    try {
      const res = await fetch('https://api.igdb.com/v4/games', {
        method: 'POST',
        headers: {
          'Client-ID': clientId,
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        body,
      });

      if (!res.ok) continue;

      const games = (await res.json()) as Array<{
        id: number;
        name: string;
        game_type?: number;
        version_parent?: number;
        parent_game?: number;
        cover?: { image_id?: string; url?: string };
        first_release_date?: number;
        total_rating_count?: number;
        aggregated_rating_count?: number;
        hypes?: number;
      }>;

      if (!Array.isArray(games) || games.length === 0) continue;

      // Sélection du jeu le plus proche selon le score de Dice pondéré par type IGDB, notoriété et année cible
      let bestMatch: (typeof games)[0] | null = null;
      let bestScore = -999;

      for (const g of games) {
        const dice = diceCoefficient(queryTitle, g.name);
        const candidateLower = g.name.toLowerCase();
        const queryLower = queryTitle.toLowerCase();

        // Éliminer les faux positifs totalement disjoints lexicalement
        if (dice < 0.35 && !candidateLower.includes(queryLower) && !queryLower.includes(candidateLower)) {
          continue;
        }

        let score = dice;

        // Bonus déterminant si le titre est strictement identique
        if (candidateLower.trim() === queryLower.trim()) {
          score += 1.5;
        }

        // Priorisation par game_type IGDB (0=main_game, 8/9=remake/remaster, 4=standalone, 2=expansion)
        switch (g.game_type) {
          case 0:
            score += 1.2;
            break;
          case 8:
          case 9:
            score += 0.8;
            break;
          case 4:
            score += 0.7;
            break;
          case 2:
            score += 0.3;
            break;
          case 10:
          case 11:
            score -= 0.4;
            break;
          case 5:
          case 12:
          case 13:
          case 14:
            score -= 2.5;
            break;
        }

        // Favoriser la version canonique (hors éditions dérivées / ports)
        if (g.version_parent == null) {
          score += 0.3;
        } else {
          score -= 0.8;
        }

        // Signal de notoriété pour départager les homonymes (vrai jeu vs fiche obscure/fan)
        const totalCount = Math.max(0, g.total_rating_count ?? 0);
        const pressCount = Math.max(0, g.aggregated_rating_count ?? 0);
        const hypes = Math.max(0, g.hypes ?? 0);
        score += 0.25 * Math.log10(1 + totalCount);
        score += 0.15 * Math.log10(1 + pressCount);
        score += 0.12 * Math.log10(1 + hypes);

        // Malus sévère si le candidat contient des mots modificateurs absents de queryTitle
        // (élimine "Super Mario Odyssey 64", "PlayerUnknown's Battlegrounds: Season 5", romhacks, demakes, packs)
        const modifierWords = [
          '64',
          'romhack',
          'mod',
          'demake',
          'dlc',
          'pack',
          'bundle',
          'season',
          'expansion',
          'vr',
          'ds',
          'f.l.u.d.d.',
          'edition',
          'ios',
        ];
        for (const word of modifierWords) {
          const wordRegex = new RegExp(`\\b${word.replace('.', '\\.')}\\b`, 'i');
          if (wordRegex.test(candidateLower) && !wordRegex.test(queryLower)) {
            score -= 1.5;
          }
        }

        // Bonus / Malus selon la proximité de l'année de sortie
        if (g.first_release_date) {
          const gameYear = new Date(g.first_release_date * 1000).getFullYear();
          const yearDiff = Math.abs(gameYear - targetYear);
          if (yearDiff === 0) score += 1.0; // Année exacte
          else if (yearDiff === 1) score += 0.5; // N-1 ou N+1
          else if (yearDiff <= 3) score += 0.1;
          else if (yearDiff > 4) score -= 1.0; // Trop éloigné dans le temps
        }

        // Léger bonus si une jaquette est présente
        if (g.cover?.image_id) {
          score += 0.1;
        }

        if (score > bestScore) {
          bestScore = score;
          bestMatch = g;
        }
      }

      if (!bestMatch) continue;

      // Si le jeu est valide et a une jaquette
      const coverId = bestMatch.cover?.image_id;
      const coverUrl = coverId
        ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${coverId}.jpg`
        : 'https://images.igdb.com/igdb/image/upload/t_cover_big/nocover.jpg';

      const releaseYear = bestMatch.first_release_date
        ? new Date(bestMatch.first_release_date * 1000).getFullYear()
        : targetYear;

      const result: IgdbMatchResult = {
        igdbId: bestMatch.id,
        title: bestMatch.name,
        coverUrl,
        releaseYear,
      };

      igdbMemoryCache.set(cacheKey, result);
      return result;
    } catch {
      // Continuer sur la requête suivante
    }
  }

  igdbMemoryCache.set(cacheKey, null);
  return null;
}

/**
 * Extraction des catégories et nommés depuis le HTML de Wikipédia (MediaWiki REST API)
 */
async function extractFromWikipedia(
  year: number
): Promise<Array<{ categoryName: string; nominees: Array<{ rawTitle: string; winner: boolean }> }>> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/html/The_Game_Awards_${year}`;
  console.log(`📡 Interrogation Wikipedia REST API : ${url}`);

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'StageCleared-TGA-Sync/1.0 (contact@stagecleared.com; https://stagecleared.com)',
    },
  });

  if (!res.ok) {
    throw new Error(`Wikipedia a retourné le code HTTP ${res.status} (${res.statusText})`);
  }

  const html = await res.text();

  // Détection des redirections Wikipédia
  if (html.includes('<title>Redirect</title>') || (html.length < 500 && html.includes('redirect=no'))) {
    throw new Error(
      `La page Wikipédia pour ${year} est une redirection. Les nominations officielles ne sont pas encore publiées.`
    );
  }

  const results: Array<{ categoryName: string; nominees: Array<{ rawTitle: string; winner: boolean }> }> = [];

  // Découpage des blocs de tables "wikitable"
  const tableMatches = html.match(/<table class="wikitable"[^>]*>([\s\S]*?)<\/table>/gi) || [];

  const ignoredExactKeywords = [
    'date',
    'venue',
    'nominations',
    'awards',
    'presenter',
    'song',
    'game(s) / show(s)',
    'game',
    'games',
    'name',
    'role',
    'ref',
  ];

  const ignoredPrefixKeywords = [
    'date',
    'venue',
    'nominations',
    'awards',
    'presenter',
    'song',
    'game(s) / show(s)',
  ];

  for (const tableHtml of tableMatches) {
    // Élimination stricte des tables annexes Wikipedia (navbox, boîtes de navigation de bas de page)
    if (
      tableHtml.includes('class="navbox') ||
      tableHtml.includes('navbox-inner') ||
      tableHtml.includes('navbox-group') ||
      tableHtml.includes('class="nowraplinks')
    ) {
      continue;
    }

    const rows = tableHtml.match(/<tr[^>]*>([\s\S]*?)<\/tr>/gi) || [];
    let currentHeaders: string[] = [];

    for (const row of rows) {
      const thMatches = row.match(/<th[^>]*>([\s\S]*?)<\/th>/gi);
      if (thMatches && thMatches.length > 0) {
        currentHeaders = thMatches
          .map(cleanCategoryHeader)
          .filter((h) => {
            const lower = h.toLowerCase();
            if (h.length < 3) return false;
            if (ignoredExactKeywords.includes(lower)) return false;
            if (ignoredPrefixKeywords.some((k) => lower.startsWith(`${k} `))) return false;
            return true;
          });
        continue;
      }

      const tdMatches = row.match(/<td[^>]*>([\s\S]*?)<\/td>/gi);
      if (tdMatches && tdMatches.length > 0 && currentHeaders.length > 0) {
        for (let i = 0; i < tdMatches.length && i < currentHeaders.length; i++) {
          const catName = currentHeaders[i];
          const tdContent = tdMatches[i];

          if (!catName || catName.length < 3) continue;

          const parsedChunks: Array<{
            rawTitle: string;
            hasDagger: boolean;
            isBold: boolean;
          }> = [];
          const catSlug = slugify(catName);
          const isPerformance = catName.toLowerCase().includes('performance');
          const isNonGame = isNonGameCategorySlug(catSlug);
          const preserveFullEntry = isPerformance || isNonGame;

          // Découpage propre des éléments de liste (gère les balises imbriquées <ul><li>)
          const stripped = tdContent.replace(/<\/?ul[^>]*>/gi, '');
          const rawParts = stripped.includes('<li')
            ? stripped.split(/<li[^>]*>/i)
            : stripped.split(/<br\s*\/?>/i);

          for (const part of rawParts) {
            const cleanedChunk = part.replace(/<\/li>[\s\S]*$/i, '').trim();
            if (!cleanedChunk) continue;

            const hasDagger = /‡|&#8225;|&Dagger;/i.test(cleanedChunk);
            const isBold = /<b>/i.test(cleanedChunk);
            let titleToClean = cleanedChunk;

            // Pour les catégories de jeux vidéo classiques, on extrait le nom du jeu dans <i>...</i>
            // Pour la Performance d'Acteur et les catégories hors-jeu (eSport, Créateurs, Adaptations),
            // on préserve l'intitulé complet (ex: Acteur as Rôle – Jeu, ou Joueur (Équipe – Jeu))
            if (!preserveFullEntry) {
              const innerI = cleanedChunk.match(/<i[^>]*>([\s\S]*?)<\/i>/i);
              if (innerI) {
                titleToClean = innerI[1];
              }
            }

            const rawTitle = cleanExtractedTitle(titleToClean, preserveFullEntry);
            if (
              rawTitle &&
              rawTitle.length > 1 &&
              !parsedChunks.some((p) => p.rawTitle.toLowerCase() === rawTitle.toLowerCase())
            ) {
              parsedChunks.push({
                rawTitle,
                hasDagger,
                isBold,
              });
            }
          }

          // Détermination déterministe d'un Lauréat UNIQUE par catégorie
          // 1. Priorité absolue au symbole officiel double dagger ‡
          const daggerWinnerIdx = parsedChunks.findIndex((p) => p.hasDagger);
          // 2. Sur les éditions passées (<= 2015), repli possible sur le gras ; sur l'édition courante,
          // exiger le symbole officiel ‡ pour éviter tout faux gagnant avant la cérémonie.
          const boldWinnerIdx = year < CURRENT_YEAR ? parsedChunks.findIndex((p) => p.isBold) : -1;
          const winnerIdx = daggerWinnerIdx !== -1 ? daggerWinnerIdx : boldWinnerIdx;

          const nomineesList: Array<{ rawTitle: string; winner: boolean }> = parsedChunks.map(
            (p, idx) => ({
              rawTitle: p.rawTitle,
              winner: winnerIdx !== -1 && idx === winnerIdx,
            })
          );

          if (nomineesList.length > 0) {
            const existingCat = results.find(
              (r) => slugify(r.categoryName) === slugify(catName)
            );
            if (existingCat) {
              const hasExistingWinner = existingCat.nominees.some((n) => n.winner);
              for (const nom of nomineesList) {
                if (
                  !existingCat.nominees.some(
                    (n) => diceCoefficient(n.rawTitle, nom.rawTitle) > 0.85
                  )
                ) {
                  existingCat.nominees.push({
                    rawTitle: nom.rawTitle,
                    winner: hasExistingWinner ? false : nom.winner,
                  });
                }
              }
            } else {
              results.push({
                categoryName: catName,
                nominees: nomineesList,
              });
            }
          }
        }
        currentHeaders = []; // Réinitialise les en-têtes consommés
      }
    }
  }

  return results;
}

/**
 * Synchronise une édition unique TGA
 */
async function syncSingleYear(
  targetYear: number,
  options: {
    isDryRun: boolean;
    forceIgdb: boolean;
    forceArchive?: boolean;
    twitchToken: string | null;
    projectRoot: string;
  }
): Promise<boolean> {
  const { isDryRun, forceIgdb, forceArchive = false, twitchToken, projectRoot } = options;

  console.log(`\n======================================================`);
  console.log(`🎮 Ingestion The Game Awards ${targetYear} ${isDryRun ? '(Mode Dry-Run)' : ''}`);
  console.log(`======================================================`);

  const editionDir = path.join(projectRoot, 'src', 'data', 'tga');
  if (!fs.existsSync(editionDir)) {
    fs.mkdirSync(editionDir, { recursive: true });
  }

  const editionFilePath = path.join(editionDir, `${targetYear}.json`);
  let existingData: TgaNomineesFile | null = null;
  if (fs.existsSync(editionFilePath)) {
    try {
      existingData = JSON.parse(fs.readFileSync(editionFilePath, 'utf-8'));
    } catch {
      // Ignorer
    }
  }

  // Protection d'immuabilité des éditions passées (2014 à CURRENT_YEAR - 1)
  if (
    targetYear < CURRENT_YEAR &&
    !forceArchive &&
    existingData &&
    existingData.categories &&
    existingData.categories.length > 0 &&
    existingData.categories.every((c) => c.nominees.some((n) => n.winner))
  ) {
    console.log(
      `🔒 Édition ${targetYear} : Archive officielle complète et immuable (${existingData.categories.length} catégories). Utilisez --force-archive pour forcer la ré-ingestion.`
    );
    return true;
  }

  let extractedCategories: Array<{ categoryName: string; nominees: Array<{ rawTitle: string; winner: boolean }> }>;

  try {
    extractedCategories = await extractFromWikipedia(targetYear);
    if (extractedCategories.length === 0) {
      throw new Error(`Aucune table de catégories trouvée sur Wikipédia pour ${targetYear}.`);
    }
    console.log(`✅ ${extractedCategories.length} catégories extraites avec succès depuis Wikipédia.\n`);
  } catch (err) {
    console.warn(`ℹ️ Extraction Wikipédia ${targetYear} : ${(err as Error).message}`);
    if (existingData && existingData.categories && existingData.categories.length > 0) {
      console.log(`🔄 Utilisation des ${existingData.categories.length} catégories du fichier local existant.\n`);
      extractedCategories = existingData.categories.map((c) => ({
        categoryName: c.name,
        nominees: c.nominees.map((n) => ({ rawTitle: n.title, winner: n.winner || false })),
      }));
    } else {
      if (targetYear >= CURRENT_YEAR) {
        if (existingData && Array.isArray(existingData.categories) && existingData.categories.length === 0) {
          console.log(`ℹ️ Édition ${targetYear} déjà initialisée en mode pré-cérémonie (aucune écriture).`);
          return true;
        }
        console.log(`ℹ️ Initialisation de l'édition ${targetYear} en mode pré-cérémonie.`);
        const emptyOutput: TgaNomineesFile = {
          year: targetYear,
          updatedAt: new Date().toISOString(),
          categories: [],
        };
        if (!isDryRun) {
          fs.writeFileSync(editionFilePath, JSON.stringify(emptyOutput, null, 2), 'utf-8');
        }
        return true;
      }
      return false;
    }
  }

  const finalizedCategories: CategoryItem[] = [];
  let totalNominees = 0;
  let resolvedIgdb = 0;

  for (const cat of extractedCategories) {
    const slug = slugify(cat.categoryName);
    const description =
      CATEGORY_DESCRIPTIONS[slug] ||
      `Récompense le meilleur accomplissement de l'année dans la catégorie ${cat.categoryName}.`;

    const finalizedNominees: NomineeItem[] = [];
    const existingCat = existingData?.categories.find((c) => c.slug === slug);
    const isNonGame = isNonGameCategorySlug(slug);

    for (const nominee of cat.nominees) {
      totalNominees++;

      // Pour les catégories hors-jeu (Adaptations, eSport, Créateurs de contenu) :
      // Aucun appel IGDB vers des jeux vidéo, assignation d'un ID déterministe et absence de jaquette
      if (isNonGame) {
        finalizedNominees.push({
          igdbId: 800000 + Math.abs(hashString(`${slug}_${nominee.rawTitle}`) % 100000),
          title: nominee.rawTitle,
          coverUrl: '',
          releaseYear: targetYear,
          winner: nominee.winner ? true : undefined,
        });
        resolvedIgdb++;
        continue;
      }

      // 1. Réutilisation du cache local si non forcé et non-mock
      if (!forceIgdb) {
        const existingNominee = existingCat?.nominees.find(
          (n) => diceCoefficient(n.title, nominee.rawTitle) > 0.85
        );

        const isExactTitle =
          existingNominee?.title.toLowerCase().trim() === nominee.rawTitle.toLowerCase().trim();
        const yearDiff =
          existingNominee?.releaseYear ? Math.abs(existingNominee.releaseYear - targetYear) : 0;
        // Un jeu futur par rapport à l'édition est impossible (ex: jeu 2025 en 2022/2023/2024), sauf Jeu le plus attendu
        const isFutureAnomaly =
          slug !== 'most-anticipated-game' &&
          targetYear < CURRENT_YEAR &&
          existingNominee?.releaseYear &&
          existingNominee.releaseYear > targetYear;
        // Un titre exact déjà résolu sur IGDB (ex: Fortnite, Dota 2 en Ongoing/Esports) reste valide quelle que soit son année de sortie initiale
        const isYearCoherent = !isFutureAnomaly && (isExactTitle || yearDiff <= 1);

        // Rejeter le cache si le titre contient des mots modificateurs suspects (ex: "Super Mario Odyssey 64")
        const hasSuspiciousModifier =
          existingNominee?.title &&
          /\b(64|romhack|mod|demake|season)\b/i.test(existingNominee.title) &&
          !/\b(64|romhack|mod|demake|season)\b/i.test(nominee.rawTitle);

        // Pour la performance d'acteur, s'assurer que le cache contient bien l'acteur et le rôle
        const isPerformanceTitleValid =
          !cat.categoryName.toLowerCase().includes('performance') ||
          (existingNominee?.title && existingNominee.title.includes(' as '));

        if (
          existingNominee &&
          existingNominee.igdbId < 9000000 &&
          existingNominee.coverUrl &&
          !existingNominee.coverUrl.includes('nocover') &&
          isYearCoherent &&
          !hasSuspiciousModifier &&
          isPerformanceTitleValid
        ) {
          finalizedNominees.push({
            igdbId: existingNominee.igdbId,
            title: existingNominee.title,
            coverUrl: existingNominee.coverUrl,
            releaseYear: existingNominee.releaseYear,
            winner: nominee.winner ? true : undefined,
          });
          resolvedIgdb++;
          continue;
        }
      }

      // 2. Réconciliation IGDB en direct via API
      if (twitchToken) {
        const igdbMatch = await searchIgdbGame(nominee.rawTitle, twitchToken, targetYear);
        if (igdbMatch) {
          // Élimination stricte des anomalies où un jeu futur est matché sur une ancienne édition (sauf Jeu le plus attendu)
          if (slug !== 'most-anticipated-game' && targetYear < CURRENT_YEAR && igdbMatch.releaseYear > targetYear) {
            console.warn(
              `⚠️ Match IGDB temporellement incohérent pour ${targetYear} : ${igdbMatch.title} (${igdbMatch.releaseYear})`
            );
            continue;
          }
          const finalTitle =
            cat.categoryName.toLowerCase().includes('performance') || nominee.rawTitle.includes(' as ')
              ? nominee.rawTitle
              : igdbMatch.title;

          finalizedNominees.push({
            igdbId: igdbMatch.igdbId,
            title: finalTitle,
            coverUrl: igdbMatch.coverUrl,
            releaseYear: igdbMatch.releaseYear,
            winner: nominee.winner ? true : undefined,
          });
          resolvedIgdb++;
          await new Promise((r) => setTimeout(r, 260)); // Quota 4 req/sec
          continue;
        }
      }

      // 3. Fallback déterministe sans ID officiel (évite toute dérive d'ID entre deux runs quotidiens)
      finalizedNominees.push({
        igdbId: 9000000 + Math.abs(hashString(`${slug}_${nominee.rawTitle.toLowerCase()}`) % 900000),
        title: nominee.rawTitle,
        coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/nocover.jpg',
        releaseYear: targetYear,
        winner: nominee.winner ? true : undefined,
      });
    }

    finalizedCategories.push({
      slug,
      name: cat.categoryName,
      description,
      nominees: finalizedNominees,
    });
  }

  if (finalizedCategories.length === 0) {
    console.warn(`⚠️ Aucune catégorie à enregistrer pour ${targetYear}.`);
    return false;
  }

  // Évite toute réécriture (et tout commit cron inutile sur main) si les catégories/nominés n'ont pas changé
  const hasRealChanges =
    !existingData ||
    JSON.stringify(existingData.categories) !== JSON.stringify(finalizedCategories);

  if (!hasRealChanges) {
    console.log(
      `ℹ️ Édition ${targetYear} inchangée (${finalizedCategories.length} catégories) : aucune écriture nécessaire.`
    );
    return true;
  }

  const finalOutput: TgaNomineesFile = {
    year: targetYear,
    updatedAt: new Date().toISOString(),
    categories: finalizedCategories,
  };

  if (!isDryRun) {
    fs.writeFileSync(editionFilePath, JSON.stringify(finalOutput, null, 2), 'utf-8');
    console.log(`💾 Édition enregistrée : ${path.relative(projectRoot, editionFilePath)}`);
  }

  console.log(`📊 Bilan ${targetYear} : ${finalizedCategories.length} catégories, ${resolvedIgdb}/${totalNominees} résolus IGDB (${Math.round((resolvedIgdb / (totalNominees || 1)) * 100)}%)\n`);
  return true;
}

/**
 * Met à jour le fichier d'index central src/data/tga/index.ts avec toutes les éditions détectées
 */
function updateTgaIndexRegistry(projectRoot: string) {
  const editionDir = path.join(projectRoot, 'src', 'data', 'tga');
  const files = fs.readdirSync(editionDir).filter((f) => /^\d{4}\.json$/.test(f));
  const years = files.map((f) => parseInt(f.replace('.json', ''), 10)).sort((a, b) => b - a);

  const imports = years.map((yr) => `import tga${yr} from './${yr}.json';`).join('\n');
  const recordEntries = years.map((yr) => `  ${yr}: tga${yr} as TgaEditionData,`).join('\n');

  const content = `${imports}
export {
  FIRST_TGA_YEAR,
  CURRENT_YEAR,
  CURRENT_TGA_YEAR,
  LAST_COMPLETED_TGA_YEAR,
  isArchiveTgaYear,
  isCurrentTgaYear,
} from '@/lib/tga-constants';

export interface NomineeItem {
  igdbId: number;
  title: string;
  coverUrl: string;
  releaseYear: number;
  winner?: boolean;
}

export interface CategoryItem {
  slug: string;
  name: string;
  description: string;
  nominees: NomineeItem[];
}

export interface TgaEditionData {
  year: number;
  updatedAt?: string;
  categories: CategoryItem[];
}

export const TGA_EDITIONS: Record<number, TgaEditionData> = {
${recordEntries}
};

// Registre de toutes les éditions TGA disponibles (triées de la plus récente à la plus ancienne)
export const AVAILABLE_TGA_YEARS = Object.keys(TGA_EDITIONS)
  .map(Number)
  .sort((a, b) => b - a);

export type TgaYear = number;

export function getTgaEdition(year: number): TgaEditionData {
  return TGA_EDITIONS[year] || { year, categories: [] };
}
`;

  const indexPath = path.join(editionDir, 'index.ts');
  const existingIndex = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf-8') : null;
  if (existingIndex === content) {
    return;
  }
  fs.writeFileSync(indexPath, content, 'utf-8');
  console.log(`📋 Registre central mis à jour : ${path.relative(projectRoot, indexPath)} (${years.length} éditions : ${years.join(', ')})`);
}

/**
 * Fonction principale du pipeline
 */
async function main() {
  const args = process.argv.slice(2);
  const yearArg = args.find((a) => a.startsWith('--year='));
  const isAll = args.includes('--all');
  const isDryRun = args.includes('--dry-run');
  const forceIgdb = args.includes('--force-igdb');
  const forceArchive = args.includes('--force-archive');

  console.log(`\n======================================================`);
  console.log(`🎮 STAGECLEARED - PIPELINE AUTOMATION THE GAME AWARDS`);
  console.log(`======================================================`);

  const projectRoot = process.cwd();
  loadEnvFile(path.join(projectRoot, '.env.local'));
  loadEnvFile(path.join(projectRoot, '.env'));

  const twitchToken = await getTwitchToken();
  if (!twitchToken) {
    console.warn('⚠️ Aucun token Twitch valide. Mode sans résolution dynamique IGDB.');
  }

  if (isAll) {
    // Synchronisation de toutes les années depuis FIRST_TGA_YEAR jusqu'à CURRENT_YEAR - 1
    console.log(`🚀 Synchronisation en bloc de toutes les éditions (${FIRST_TGA_YEAR} à ${CURRENT_YEAR - 1})...`);
    for (let yr = CURRENT_YEAR - 1; yr >= FIRST_TGA_YEAR; yr--) {
      await syncSingleYear(yr, { isDryRun, forceIgdb, forceArchive, twitchToken, projectRoot });
    }
  } else {
    const targetYear = yearArg ? parseInt(yearArg.split('=')[1], 10) : CURRENT_YEAR;
    await syncSingleYear(targetYear, { isDryRun, forceIgdb, forceArchive, twitchToken, projectRoot });
  }

  if (!isDryRun) {
    updateTgaIndexRegistry(projectRoot);
  }

  console.log(`✨ Ingestion TGA terminée avec succès.\n`);
}

main().catch((err) => {
  console.error('❌ Erreur inattendue dans le pipeline TGA:', err);
  process.exit(1);
});

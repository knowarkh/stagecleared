import type { IncomingMessage, ServerResponse } from 'http';

interface TwitchTokenCache {
  accessToken: string;
  expiresAt: number;
}

interface SearchCacheEntry {
  games: IgdbSearchCandidate[];
  expiresAt: number;
}

interface IgdbSearchCandidate {
  id?: number;
  name?: string;
  summary?: string;
  game_type?: number;
  version_parent?: number;
  parent_game?: number;
  cover?: { id?: number; image_id?: string; url?: string };
  first_release_date?: number;
  hypes?: number;
  aggregated_rating?: number;
  aggregated_rating_count?: number;
  total_rating?: number;
  total_rating_count?: number;
  genres?: Array<{ id?: number; name?: string }>;
  platforms?: Array<{ id?: number; name?: string }>;
  franchises?: Array<{ id?: number; name?: string }>;
  involved_companies?: Array<{
    id?: number;
    developer?: boolean;
    publisher?: boolean;
    company?: { id?: number; name?: string };
  }>;
}

const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes en mémoire serverless/dev
const SEARCH_CACHE_MAX_ENTRIES = 150;
const searchCache = new Map<string, SearchCacheEntry>();

let cachedTwitchToken: TwitchTokenCache | null = null;

/**
 * Normalise une chaîne pour comparer des titres indépendamment de la ponctuation ou des accents
 */
function normalizeTitleForMatch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[:\-–—_'".,!?/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pondération de type IGDB v4 (game_type) :
 * 0 = main_game, 8 = remake, 9 = remaster, 4 = standalone_expansion,
 * 2 = expansion, 3 = bundle, 1 = dlc_addon, 5 = mod, etc.
 */
function getGameTypeWeight(gameType?: number): number {
  switch (gameType) {
    case 0: // main_game
      return 120;
    case 8: // remake
    case 9: // remaster
      return 105;
    case 4: // standalone_expansion
      return 95;
    case 2: // expansion
      return 75;
    case 3: // bundle
      return 55;
    case 10: // expanded_game
    case 11: // port
      return 40;
    case 1: // dlc_addon
    case 6: // episode
    case 7: // season
      return 15;
    case 5: // mod
    case 12: // fork
    case 13: // pack
    case 14: // update
      return -100;
    default:
      return 0;
  }
}

/**
 * Calcule un score composite de pertinence pour ordonner les résultats d'une recherche IGDB :
 * place les épisodes principaux et canoniques avant les mods, packs et éditions dérivées.
 */
function computeSearchRelevanceScore(
  game: IgdbSearchCandidate,
  normalizedQuery: string,
  broadRankIndex?: number
): number {
  let score = getGameTypeWeight(game.game_type);

  // Bonus pour version canonique (hors éditions Deluxe/GOTY/Collector)
  if (game.version_parent == null) {
    score += 15;
  } else {
    score -= 25;
  }

  // Ne pénaliser parent_game que pour les entrées secondaires non autonomes (DLC, mod, pack, update),
  // pas pour les expansions reconnues (types 2 et 4) qui ont toujours un parent_game.
  const isExpansionType = game.game_type === 2 || game.game_type === 4;
  if (game.parent_game == null) {
    score += 10;
  } else if (!isExpansionType) {
    score -= 15;
  }

  // Correspondance textuelle sur le titre normalisé
  if (game.name && normalizedQuery.length > 0) {
    const normalizedTitle = normalizeTitleForMatch(game.name);
    if (normalizedTitle === normalizedQuery) {
      score += 90;
    } else if (
      normalizedTitle.startsWith(`${normalizedQuery} `) ||
      normalizedTitle.startsWith(`${normalizedQuery}:`)
    ) {
      score += 55;
    } else if (normalizedTitle.startsWith(normalizedQuery)) {
      score += 45;
    } else if (normalizedTitle.includes(normalizedQuery)) {
      score += 20;
    }
  }

  // Signal de notoriété logarithmique : distingue les sorties établies des fiches sans avis / vaporware
  const totalCount = Math.max(0, game.total_rating_count ?? 0);
  const pressCount = Math.max(0, game.aggregated_rating_count ?? 0);
  const hypes = Math.max(0, game.hypes ?? 0);

  score += 28 * Math.log10(1 + totalCount);
  score += 16 * Math.log10(1 + pressCount);
  score += 16 * Math.log10(1 + hypes);

  if (totalCount >= 10 || pressCount >= 2) {
    score += 35;
  } else if (totalCount === 0 && pressCount === 0 && hypes < 5) {
    score -= 30;
  }

  if (game.cover?.image_id || game.cover?.url) {
    score += 12;
  }

  // Léger tie-breaker selon le rang lexical initial d'IGDB (utile pour les alias comme GTA)
  if (broadRankIndex !== undefined) {
    score += Math.max(0, 12 - broadRankIndex * 0.4);
  }

  return score;
}

/**
 * Exécute une requête Apicalypse sur l'endpoint IGDB /v4/games
 */
async function fetchIgdbGames(
  apicalypseBody: string,
  clientId: string,
  token: string
): Promise<{ ok: true; data: IgdbSearchCandidate[] } | { ok: false; status: number; statusText: string }> {
  const igdbRes = await fetch('https://api.igdb.com/v4/games', {
    method: 'POST',
    headers: {
      'Client-ID': clientId,
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    body: apicalypseBody,
    signal: AbortSignal.timeout(8000),
  });

  if (!igdbRes.ok) {
    const errText = await igdbRes.text();
    console.error('[IGDB Proxy] Erreur IGDB API:', igdbRes.status, errText);
    return { ok: false, status: igdbRes.status, statusText: igdbRes.statusText };
  }

  const data = (await igdbRes.json()) as IgdbSearchCandidate[];
  return { ok: true, data: Array.isArray(data) ? data : [] };
}

function getCachedSearch(cacheKey: string): IgdbSearchCandidate[] | null {
  const cached = searchCache.get(cacheKey);
  if (!cached) return null;
  if (cached.expiresAt <= Date.now()) {
    searchCache.delete(cacheKey);
    return null;
  }
  return cached.games;
}

function setCachedSearch(cacheKey: string, games: IgdbSearchCandidate[]): void {
  if (searchCache.size >= SEARCH_CACHE_MAX_ENTRIES) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey !== undefined) {
      searchCache.delete(oldestKey);
    }
  }
  searchCache.set(cacheKey, {
    games,
    expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
  });
}

/**
 * Récupère ou réutilise un token d'accès Twitch OAuth2 valide.
 * Met en cache le token en mémoire avec 60 secondes de marge de sécurité.
 */
async function getTwitchAccessToken(): Promise<string | null> {
  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return null;
  }

  const now = Date.now();
  if (cachedTwitchToken && cachedTwitchToken.expiresAt > now + 60000) {
    return cachedTwitchToken.accessToken;
  }

  try {
    const url = `https://id.twitch.tv/oauth2/token?client_id=${encodeURIComponent(
      clientId
    )}&client_secret=${encodeURIComponent(clientSecret)}&grant_type=client_credentials`;

    const res = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error('[IGDB Proxy] Échec obtention token Twitch:', res.status, res.statusText);
      return null;
    }

    const data = (await res.json()) as { access_token: string; expires_in: number };
    cachedTwitchToken = {
      accessToken: data.access_token,
      expiresAt: now + data.expires_in * 1000,
    };
    return cachedTwitchToken.accessToken;
  } catch (err) {
    console.error('[IGDB Proxy] Erreur réseau Twitch OAuth:', err);
    return null;
  }
}

/**
 * Handler HTTP principal Vercel Serverless / Middleware Vite
 */
export default async function handler(
  req: IncomingMessage & { query?: Record<string, string> },
  res: ServerResponse
) {
  // En-têtes CORS et Cache
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Méthode non autorisée. Seul GET est accepté.' }));
    return;
  }

  // Extraction des paramètres de recherche depuis l'URL
  const parsedUrl = new URL(req.url || '', 'http://localhost');
  const query = parsedUrl.searchParams.get('q') || req.query?.q;
  const gameId = parsedUrl.searchParams.get('id') || req.query?.id;
  const type = parsedUrl.searchParams.get('type') || req.query?.type;
  const defaultLimit = type === 'upcoming' ? '50' : type === 'pretenders' ? '36' : '25';
  const limitParam = parsedUrl.searchParams.get('limit') || req.query?.limit || defaultLimit;
  const limit = Math.min(Math.max(parseInt(limitParam, 10) || 25, 1), 100);

  const clientId = process.env.TWITCH_CLIENT_ID;
  if (!clientId) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: 'Configuration serveur manquante : TWITCH_CLIENT_ID non défini.',
      })
    );
    return;
  }

  const token = await getTwitchAccessToken();
  if (!token) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: "Impossible d'obtenir un jeton d'authentification Twitch valide.",
      })
    );
    return;
  }

  try {
    const baseFields =
      'id, name, game_type, version_parent, parent_game, cover.image_id, cover.url, first_release_date, total_rating, total_rating_count, aggregated_rating, aggregated_rating_count, hypes, genres.name, platforms.name, franchises.name, summary, involved_companies.developer, involved_companies.publisher, involved_companies.company.name';

    // 4. Recherche textuelle priorisée (double requête parallèle + scoring composite + cache court)
    if (!gameId && type !== 'upcoming' && type !== 'pretenders') {
      if (!query || query.trim().length === 0) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Paramètre manquant : q, id, type=upcoming ou type=pretenders est requis.' }));
        return;
      }

      const trimmedQuery = query.trim().slice(0, 120);
      const normalizedQuery = normalizeTitleForMatch(trimmedQuery);
      const cacheKey = `v2:${normalizedQuery}:${limit}`;
      const searchCacheHeader = 'public, s-maxage=900, stale-while-revalidate=3600';

      const cachedGames = getCachedSearch(cacheKey);
      if (cachedGames) {
        res.setHeader('Cache-Control', searchCacheHeader);
        res.setHeader('X-Search-Cache', 'HIT');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.statusCode = 200;
        res.end(JSON.stringify(cachedGames));
        return;
      }

      const escapedQuery = trimmedQuery
        .replace(/[\r\n\t]/g, ' ')
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"');
      const poolLimit = Math.min(Math.max(limit * 2, 35), 50);

      // Requête A : jeux canoniques (main_game, expansion, standalone_expansion, remake, remaster) hors éditions dérivées
      const canonicalBody = `fields ${baseFields}; search "${escapedQuery}"; where game_type = (0, 2, 4, 8, 9) & version_parent = null; limit ${poolLimit};`;
      // Requête B : pool large permettant de conserver aussi mods, bundles, DLC et éditions spéciales en fin de liste
      const broadBody = `fields ${baseFields}; search "${escapedQuery}"; limit ${poolLimit};`;

      const [canonicalOutcome, broadOutcome] = await Promise.allSettled([
        fetchIgdbGames(canonicalBody, clientId, token),
        fetchIgdbGames(broadBody, clientId, token),
      ]);

      const canonicalResult = canonicalOutcome.status === 'fulfilled' ? canonicalOutcome.value : null;
      const broadResult = broadOutcome.status === 'fulfilled' ? broadOutcome.value : null;

      if ((!canonicalResult || !canonicalResult.ok) && (!broadResult || !broadResult.ok)) {
        const failed = broadResult && !broadResult.ok ? broadResult : canonicalResult;
        res.statusCode = failed && !failed.ok ? failed.status : 502;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            error: `Erreur retournée par IGDB : ${failed && !failed.ok ? failed.statusText : 'Bad Gateway'}`,
          })
        );
        return;
      }

      const mergedById = new Map<number, { game: IgdbSearchCandidate; broadRank?: number }>();

      if (canonicalResult?.ok) {
        for (const item of canonicalResult.data) {
          if (item.id !== undefined) {
            mergedById.set(item.id, { game: item });
          }
        }
      }

      if (broadResult?.ok) {
        broadResult.data.forEach((item, index) => {
          if (item.id === undefined) return;
          const existing = mergedById.get(item.id);
          if (existing) {
            existing.broadRank = index;
          } else {
            mergedById.set(item.id, { game: item, broadRank: index });
          }
        });
      }

      const rankedGames = Array.from(mergedById.values())
        .map((entry) => ({
          game: entry.game,
          score: computeSearchRelevanceScore(entry.game, normalizedQuery, entry.broadRank),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((entry) => entry.game);

      setCachedSearch(cacheKey, rankedGames);
      res.setHeader('Cache-Control', searchCacheHeader);
      res.setHeader('X-Search-Cache', 'MISS');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.statusCode = 200;
      res.end(JSON.stringify(rankedGames));
      return;
    }

    let apicalypseBody = '';
    if (gameId) {
      // 1. Recherche par identifiant unique IGDB
      const trimmedId = gameId.trim();
      const numericId = /^\d+$/.test(trimmedId) ? Number.parseInt(trimmedId, 10) : NaN;
      if (Number.isNaN(numericId) || numericId <= 0) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: "L'identifiant du jeu doit être un entier positif." }));
        return;
      }
      apicalypseBody = `fields ${baseFields}; where id = ${numericId}; limit 1;`;
    } else if (type === 'upcoming') {
      // 2. Radar de sorties : sorties annoncées sur 30 à 180 jours
      // On sélectionne les titres complets (version_parent = null) avec jaquette et ayant un score de hype
      // pour écarter les milliers d'entrées shovelware / non documentées à la date courante.
      const daysParam = parseInt(parsedUrl.searchParams.get('days') || req.query?.days || '90', 10);
      const days = Math.min(Math.max(isNaN(daysParam) ? 90 : daysParam, 7), 180);

      const nowSec = Math.floor(Date.now() / 1000);
      const targetSec = nowSec + days * 24 * 60 * 60;

      // On interroge IGDB sur les jeux les plus attendus sur l'horizon temporel
      apicalypseBody = `fields ${baseFields}; where first_release_date >= ${nowSec} & first_release_date <= ${targetSec} & version_parent = null & cover != null & hypes != null; sort hypes desc; limit ${limit};`;
    } else if (type === 'pretenders') {
      // 3. Prétendants GOTY de l'année : jeux principaux (version_parent = null) sortis depuis le 1er janvier
      // avec une réception critique confirmée (aggregated_rating >= 80 & >= 2 tests presse, ou total_rating >= 80 & >= 5 évaluations)
      const currentYear = new Date().getFullYear();
      const targetYear = parseInt(parsedUrl.searchParams.get('year') || req.query?.year || `${currentYear}`, 10);
      const validYear = isNaN(targetYear)
        ? currentYear
        : Math.min(Math.max(targetYear, 1970), currentYear + 1);

      const startSec = Math.floor(new Date(`${validYear}-01-01T00:00:00Z`).getTime() / 1000);
      const endSec =
        validYear === currentYear
          ? Math.floor(Date.now() / 1000)
          : Math.floor(new Date(`${validYear}-12-31T23:59:59Z`).getTime() / 1000);

      const fetchPoolLimit = Math.min(Math.max(limit * 2, 60), 100);
      apicalypseBody = `fields ${baseFields}; where first_release_date >= ${startSec} & first_release_date <= ${endSec} & version_parent = null & cover != null & ((aggregated_rating >= 80 & aggregated_rating_count >= 2) | (total_rating >= 80 & total_rating_count >= 5)); sort aggregated_rating desc; limit ${fetchPoolLimit};`;
    }

    const singleResult = await fetchIgdbGames(apicalypseBody, clientId, token);
    if (!singleResult.ok) {
      res.statusCode = singleResult.status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: `Erreur retournée par IGDB : ${singleResult.statusText}` }));
      return;
    }

    const rawGames = singleResult.data;

    let games = rawGames;
    if (type === 'upcoming' && Array.isArray(rawGames)) {
      const sortParam = parsedUrl.searchParams.get('sort') || req.query?.sort || 'hypes';
      if (sortParam === 'date') {
        // Tri chronologique : dates les plus proches en premier, départage par la popularité (hype)
        games = [...rawGames].sort((a, b) => {
          const dateDiff = (a.first_release_date || 0) - (b.first_release_date || 0);
          if (dateDiff !== 0) return dateDiff;
          return (b.hypes || 0) - (a.hypes || 0);
        });
      }
      if (games.length > limit) {
        games = games.slice(0, limit);
      }
    } else if (type === 'pretenders' && Array.isArray(rawGames)) {
      // Tri composite par note critique arrondie (presse prioritaire, sinon globale), départagé par le volume de critiques
      const sorted = [...rawGames].sort((a, b) => {
        const scoreA = Math.round(a.aggregated_rating ?? a.total_rating ?? 0);
        const scoreB = Math.round(b.aggregated_rating ?? b.total_rating ?? 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        const countA = a.aggregated_rating_count ?? a.total_rating_count ?? 0;
        const countB = b.aggregated_rating_count ?? b.total_rating_count ?? 0;
        return countB - countA;
      });

      // Dédoublonnage des éditions / packs résiduels partageant le même titre de base
      const seenBaseTitles = new Set<string>();
      const deduplicated = sorted.filter((g) => {
        if (!g.name) return false;
        const baseKey = g.name
          .toLowerCase()
          .replace(/\s*[-–:]?\s*(deluxe|collector|ultimate|gold|complete|goty|definitive|anniversary|digital)\s+edition.*$/i, '')
          .trim();
        if (seenBaseTitles.has(baseKey)) return false;
        seenBaseTitles.add(baseKey);
        return true;
      });

      games = deduplicated.slice(0, limit);
    }

    // Cache HTTP Edge / Browser : 1h de cache, 2h de tolérance stale
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=7200');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.statusCode = 200;
    res.end(JSON.stringify(games));
  } catch (err) {
    console.error('[IGDB Proxy] Erreur inattendue:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Erreur interne lors de la communication avec IGDB.' }));
  }
}

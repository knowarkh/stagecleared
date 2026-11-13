import type { IncomingMessage, ServerResponse } from 'http';

interface TwitchTokenCache {
  accessToken: string;
  expiresAt: number;
}

let cachedTwitchToken: TwitchTokenCache | null = null;

/**
 * Récupère ou réutilise un token d'accès Twitch OAuth2 valide
 * Met en cache le token en mémoire avec 60 secondes de marge de sécurité (pattern LootBase)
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

    const res = await fetch(url, { method: 'POST' });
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
    let apicalypseBody = '';
    const baseFields =
      'id, name, cover.image_id, cover.url, first_release_date, total_rating, total_rating_count, aggregated_rating, aggregated_rating_count, hypes, genres.name, platforms.name, franchises.name, summary';

    if (gameId) {
      // 1. Recherche par identifiant unique IGDB
      const numericId = parseInt(gameId, 10);
      if (isNaN(numericId)) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: "L'identifiant du jeu doit être un entier." }));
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
      const targetYear = parseInt(parsedUrl.searchParams.get('year') || req.query?.year || `${new Date().getFullYear()}`, 10);
      const currentYear = new Date().getFullYear();
      const validYear = isNaN(targetYear) ? currentYear : targetYear;

      const startSec = Math.floor(new Date(`${validYear}-01-01T00:00:00Z`).getTime() / 1000);
      const endSec =
        validYear === currentYear
          ? Math.floor(Date.now() / 1000)
          : Math.floor(new Date(`${validYear}-12-31T23:59:59Z`).getTime() / 1000);

      const fetchPoolLimit = Math.min(Math.max(limit * 2, 60), 100);
      apicalypseBody = `fields ${baseFields}; where first_release_date >= ${startSec} & first_release_date <= ${endSec} & version_parent = null & cover != null & ((aggregated_rating >= 80 & aggregated_rating_count >= 2) | (total_rating >= 80 & total_rating_count >= 5)); sort aggregated_rating desc; limit ${fetchPoolLimit};`;
    } else if (query && query.trim().length > 0) {
      // 4. Recherche textuelle avec échappement de chaîne
      const escapedQuery = query.replace(/"/g, '\\"').trim();
      apicalypseBody = `fields ${baseFields}; search "${escapedQuery}"; limit ${limit};`;
    } else {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Paramètre manquant : q, id, type=upcoming ou type=pretenders est requis.' }));
      return;
    }

    const igdbRes = await fetch('https://api.igdb.com/v4/games', {
      method: 'POST',
      headers: {
        'Client-ID': clientId,
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      body: apicalypseBody,
    });

    if (!igdbRes.ok) {
      const errText = await igdbRes.text();
      console.error('[IGDB Proxy] Erreur IGDB API:', igdbRes.status, errText);
      res.statusCode = igdbRes.status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: `Erreur retournée par IGDB : ${igdbRes.statusText}` }));
      return;
    }

    const rawGames = (await igdbRes.json()) as Array<{
      id?: number;
      name?: string;
      first_release_date?: number;
      hypes?: number;
      aggregated_rating?: number;
      aggregated_rating_count?: number;
      total_rating?: number;
      total_rating_count?: number;
    }>;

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

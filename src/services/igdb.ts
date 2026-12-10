import type { IgdbRawGame, NormalizedGame } from '@/types/igdb';
import { normalizeIgdbGame } from '@/lib/igdb-utils';

export interface SearchResult {
  games: NormalizedGame[];
  error?: string;
}

/**
 * Service client pour interagir avec le proxy sécurisé /api/games
 */
export async function searchIgdbGames(query: string, limit = 25): Promise<SearchResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { games: [] };
  }

  try {
    const res = await fetch(`/api/games?q=${encodeURIComponent(trimmed)}&limit=${limit}`);

    if (!res.ok) {
      const errorData = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        games: [],
        error: errorData.error || `Erreur serveur (${res.status} ${res.statusText})`,
      };
    }

    const rawGames = (await res.json()) as IgdbRawGame[];
    if (!Array.isArray(rawGames)) {
      return { games: [] };
    }

    return {
      games: rawGames.map(normalizeIgdbGame),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur de connexion au proxy IGDB';
    return { games: [], error: msg };
  }
}

/**
 * Récupère les détails d'un jeu spécifique par son identifiant IGDB
 */
export async function getIgdbGameById(id: number): Promise<NormalizedGame | null> {
  try {
    const res = await fetch(`/api/games?id=${id}`);
    if (!res.ok) return null;

    const rawGames = (await res.json()) as IgdbRawGame[];
    if (!Array.isArray(rawGames) || rawGames.length === 0) return null;

    return normalizeIgdbGame(rawGames[0]);
  } catch {
    return null;
  }
}

/**
 * Récupère le flux des sorties annoncées (Radar de sorties)
 */
export async function getUpcomingIgdbGames(
  options: { days?: number; sort?: 'date' | 'hypes'; limit?: number } = {}
): Promise<SearchResult> {
  const { days = 90, sort = 'hypes', limit = 50 } = options;
  try {
    const res = await fetch(`/api/games?type=upcoming&days=${days}&sort=${sort}&limit=${limit}`);
    if (!res.ok) {
      const errorData = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        games: [],
        error: errorData.error || `Erreur (${res.status})`,
      };
    }

    const rawGames = (await res.json()) as IgdbRawGame[];
    if (!Array.isArray(rawGames)) {
      return { games: [] };
    }
    return {
      games: rawGames.map(normalizeIgdbGame),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur de connexion';
    return { games: [], error: msg };
  }
}

/**
 * Récupère le radar des prétendants GOTY de l'année (aggregated_rating >= 82, aggregated_rating_count >= 5)
 */
export async function getGotyPretenders(
  options: { year?: number; limit?: number } = {}
): Promise<SearchResult> {
  const { year = new Date().getFullYear(), limit = 36 } = options;
  try {
    const res = await fetch(`/api/games?type=pretenders&year=${year}&limit=${limit}`);
    if (!res.ok) {
      const errorData = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        games: [],
        error: errorData.error || `Erreur (${res.status})`,
      };
    }

    const rawGames = (await res.json()) as IgdbRawGame[];
    if (!Array.isArray(rawGames)) {
      return { games: [] };
    }
    return {
      games: rawGames.map(normalizeIgdbGame),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur de connexion au radar GOTY';
    return { games: [], error: msg };
  }
}

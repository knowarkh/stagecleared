import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './index';
import type { GameStatus } from '@/types/game';

/**
 * Hook réactif pour lister les jeux de la ludothèque, avec filtre de statut optionnel
 */
export function useUserGames(statusFilter?: GameStatus) {
  return useLiveQuery(async () => {
    if (statusFilter) {
      const items = await db.games.where('status').equals(statusFilter).toArray();
      return items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }
    return await db.games.orderBy('updatedAt').reverse().toArray();
  }, [statusFilter]);
}

/**
 * Hook réactif pour récupérer un jeu spécifique par son ID local
 */
export function useUserGame(id: number | null | undefined) {
  return useLiveQuery(async () => {
    if (!id) return undefined;
    return await db.games.get(id);
  }, [id]);
}

/**
 * Hook réactif pour récupérer les jeux terminés durant une année donnée (pivot du Bilan Wrapped)
 * Prend en compte les jeux en statut "completed" et "mastered"
 */
export function useCompletedGamesForYear(year: number) {
  return useLiveQuery(async () => {
    const yearPrefix = `${year}-`;
    const allGames = await db.games.toArray();
    return allGames.filter((g) => {
      const isDone = g.status === 'completed' || g.status === 'mastered';
      if (!isDone) return false;
      if (g.completedAt && (g.completedAt === `${year}` || g.completedAt.startsWith(yearPrefix))) return true;
      // Fallback si pas de date précise de complétion mais jeu de l'année
      return !g.completedAt && g.releaseYear === year;
    });
  }, [year]);
}

/**
 * Hook réactif pour les statistiques de la bibliothèque
 */
export function useLibraryStats() {
  return useLiveQuery(async () => {
    const games = await db.games.toArray();

    const counts: Record<GameStatus, number> = {
      playing: 0,
      completed: 0,
      mastered: 0,
      backlog: 0,
      wishlist: 0,
      dropped: 0,
    };

    let totalHours = 0;
    let ratedGamesCount = 0;
    let sumRatings = 0;

    for (const game of games) {
      if (counts[game.status] !== undefined) {
        counts[game.status]++;
      }
      // Seuls les jeux de la ludothèque (hors wishlist / radar) comptent pour le temps de jeu et la note
      if (game.status !== 'wishlist') {
        totalHours += game.hoursPlayed || 0;
        if (game.rating > 0) {
          ratedGamesCount++;
          sumRatings += game.rating;
        }
      }
    }

    // Le total de la ludothèque exclut strictement les jeux du Radar (Wishlist)
    const libraryGamesCount = games.length - counts.wishlist;
    const averageRating = ratedGamesCount > 0 ? Math.round(sumRatings / ratedGamesCount) : 0;

    return {
      totalGames: libraryGamesCount,
      totalAllGames: games.length,
      counts,
      totalHours,
      averageRating,
      ratedGamesCount,
    };
  });
}

/**
 * Hook réactif pour les pronostics TGA d'une année donnée
 */
export function useTgaPredictions(year: number) {
  return useLiveQuery(async () => {
    return await db.predictions.where('year').equals(year).toArray();
  }, [year]);
}


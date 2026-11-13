import { db } from './index';
import type { UserGame, TgaPrediction } from '@/types/game';

/**
 * Ajoute un nouveau jeu dans la ludothèque locale
 * Garantit l'absence de doublons grâce à la clé unique igdbId
 */
export async function addGame(
  gameData: Omit<UserGame, 'id' | 'createdAt' | 'updatedAt'>
): Promise<number> {
  const now = Date.now();
  const gameWithTimestamps: Omit<UserGame, 'id'> = {
    ...gameData,
    createdAt: now,
    updatedAt: now,
  };

  return await db.games.add(gameWithTimestamps as UserGame);
}

/**
 * Met à jour un jeu existant dans la base locale
 */
export async function updateGame(
  id: number,
  changes: Partial<Omit<UserGame, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<number> {
  return await db.games.update(id, {
    ...changes,
    updatedAt: Date.now(),
  });
}

/**
 * Supprime un jeu de la ludothèque
 */
export async function deleteGame(id: number): Promise<void> {
  await db.games.delete(id);
}

/**
 * Recherche un jeu dans la bibliothèque par son identifiant IGDB
 */
export async function getGameByIgdbId(igdbId: number): Promise<UserGame | undefined> {
  return await db.games.where('igdbId').equals(igdbId).first();
}

/**
 * Enregistre ou met à jour un pronostic pour The Game Awards (clé composite categorySlug + year)
 */
export async function saveTgaPrediction(
  predictionData: Omit<TgaPrediction, 'updatedAt'>
): Promise<[string, number]> {
  const prediction: TgaPrediction = {
    ...predictionData,
    updatedAt: Date.now(),
  };

  return await db.predictions.put(prediction);
}

/**
 * Supprime un pronostic TGA spécifique
 */
export async function deleteTgaPrediction(categorySlug: string, year: number): Promise<void> {
  await db.predictions.delete([categorySlug, year]);
}

/**
 * Réinitialise l'intégralité des tables locales (attention : irréversible)
 */
export async function clearAllLocalData(): Promise<void> {
  await db.transaction('rw', db.games, db.predictions, async () => {
    await db.games.clear();
    await db.predictions.clear();
  });
}


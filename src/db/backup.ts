import { db } from './index';
import type { StageClearedBackup, UserGame, TgaPrediction } from '@/types/game';

const BACKUP_SCHEMA_VERSION = 1;

/**
 * Récupère l'intégralité des données locales pour export
 */
export async function getBackupData(): Promise<StageClearedBackup> {
  const [games, predictions] = await Promise.all([
    db.games.toArray(),
    db.predictions.toArray(),
  ]);

  return {
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    games,
    predictions,
  };
}

/**
 * Déclenche le téléchargement d'un fichier de sauvegarde JSON dans le navigateur
 */
export async function downloadBackupFile(): Promise<void> {
  const backup = await getBackupData();
  const jsonString = JSON.stringify(backup, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const nowFormatted = new Date().toISOString().split('T')[0];
  const filename = `stagecleared-backup-${nowFormatted}.json`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ImportResult {
  success: boolean;
  importedGames: number;
  importedPredictions: number;
  message: string;
}

/**
 * Valide et importe une sauvegarde JSON dans la base IndexedDB locale
 * Utilise une transaction ACID pour garantir qu'aucune donnée partielle n'est écrite en cas d'erreur
 */
export async function importBackupJson(
  jsonString: string,
  mode: 'merge' | 'replace' = 'merge'
): Promise<ImportResult> {
  try {
    const data = JSON.parse(jsonString) as Partial<StageClearedBackup>;

    if (!data.games || !Array.isArray(data.games)) {
      return {
        success: false,
        importedGames: 0,
        importedPredictions: 0,
        message: 'Format invalide : la liste des jeux ("games") est manquante ou corrompue.',
      };
    }

    const gamesToImport = data.games as UserGame[];
    const predictionsToImport = (data.predictions && Array.isArray(data.predictions)
      ? data.predictions
      : []) as TgaPrediction[];

    await db.transaction('rw', db.games, db.predictions, async () => {
      if (mode === 'replace') {
        await db.games.clear();
        await db.predictions.clear();
      }

      // Upsert des jeux (par igdbId si existant pour éviter les conflits d'index unique)
      for (const game of gamesToImport) {
        const existing = await db.games.where('igdbId').equals(game.igdbId).first();
        if (existing?.id) {
          await db.games.put({ ...game, id: existing.id, updatedAt: Date.now() });
        } else {
          // Retire un id préexistant afin de laisser Dexie auto-incrémenter proprement
          const gameWithoutId = { ...game };
          delete gameWithoutId.id;
          await db.games.add({ ...gameWithoutId, updatedAt: Date.now() } as UserGame);
        }
      }

      // Upsert des pronostics TGA
      for (const prediction of predictionsToImport) {
        await db.predictions.put({
          ...prediction,
          updatedAt: Date.now(),
        });
      }
    });

    return {
      success: true,
      importedGames: gamesToImport.length,
      importedPredictions: predictionsToImport.length,
      message: `Restauration réussie : ${gamesToImport.length} jeu(x) et ${predictionsToImport.length} pronostic(s) synchronisés.`,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Erreur inconnue lors du traitement';
    return {
      success: false,
      importedGames: 0,
      importedPredictions: 0,
      message: `Échec de l'import : ${errorMsg}`,
    };
  }
}


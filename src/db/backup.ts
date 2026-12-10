import { db } from './index';
import type { GameStatus, StageClearedBackup, UserGame, TgaPrediction } from '@/types/game';

const BACKUP_SCHEMA_VERSION = 1;
const VALID_GAME_STATUSES: ReadonlySet<GameStatus> = new Set([
  'playing',
  'completed',
  'mastered',
  'backlog',
  'wishlist',
  'dropped',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Valide et assainit un objet jeu issu d'une sauvegarde JSON avant écriture en base.
 */
function sanitizeImportedGame(raw: unknown): UserGame | null {
  if (!isRecord(raw)) return null;
  const igdbId = typeof raw.igdbId === 'number' && Number.isInteger(raw.igdbId) && raw.igdbId > 0
    ? raw.igdbId
    : null;
  const title = typeof raw.title === 'string' && raw.title.trim().length > 0 ? raw.title.trim() : null;
  if (igdbId === null || title === null) return null;

  const status: GameStatus =
    typeof raw.status === 'string' && VALID_GAME_STATUSES.has(raw.status as GameStatus)
      ? (raw.status as GameStatus)
      : 'backlog';
  const rating =
    typeof raw.rating === 'number' && Number.isFinite(raw.rating)
      ? Math.min(Math.max(Math.round(raw.rating), 0), 100)
      : 0;
  const hoursPlayed =
    typeof raw.hoursPlayed === 'number' && Number.isFinite(raw.hoursPlayed) && raw.hoursPlayed >= 0
      ? raw.hoursPlayed
      : 0;
  const now = Date.now();

  return {
    ...(raw as unknown as UserGame),
    igdbId,
    title,
    coverUrl: typeof raw.coverUrl === 'string' ? raw.coverUrl : '',
    releaseYear:
      typeof raw.releaseYear === 'number' && Number.isInteger(raw.releaseYear) ? raw.releaseYear : 0,
    status,
    rating,
    platform: typeof raw.platform === 'string' && raw.platform.trim() ? raw.platform.trim() : 'PC',
    hoursPlayed,
    createdAt: typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt: now,
  };
}

/**
 * Valide et assainit un pronostic TGA issu d'une sauvegarde JSON avant écriture en base.
 */
function sanitizeImportedPrediction(raw: unknown): TgaPrediction | null {
  if (!isRecord(raw)) return null;
  const categorySlug =
    typeof raw.categorySlug === 'string' && raw.categorySlug.trim().length > 0
      ? raw.categorySlug.trim()
      : null;
  const year =
    typeof raw.year === 'number' && Number.isInteger(raw.year) && raw.year >= 2014 && raw.year <= 2100
      ? raw.year
      : null;
  if (categorySlug === null || year === null) return null;

  return {
    ...(raw as unknown as TgaPrediction),
    categorySlug,
    year,
    updatedAt: Date.now(),
  };
}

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
    const parsed: unknown = JSON.parse(jsonString);
    if (!isRecord(parsed) || !Array.isArray(parsed.games)) {
      return {
        success: false,
        importedGames: 0,
        importedPredictions: 0,
        message: 'Format invalide : la liste des jeux ("games") est manquante ou corrompue.',
      };
    }

    const gamesToImport = parsed.games
      .map(sanitizeImportedGame)
      .filter((game): game is UserGame => game !== null);
    const predictionsToImport = Array.isArray(parsed.predictions)
      ? parsed.predictions
          .map(sanitizeImportedPrediction)
          .filter((prediction): prediction is TgaPrediction => prediction !== null)
      : [];

    if (parsed.games.length > 0 && gamesToImport.length === 0) {
      return {
        success: false,
        importedGames: 0,
        importedPredictions: 0,
        message: 'Aucun jeu valide trouvé dans le fichier de sauvegarde.',
      };
    }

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


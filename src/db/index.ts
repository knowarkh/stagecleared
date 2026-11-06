import Dexie, { type Table } from 'dexie';
import type { UserGame, TgaPrediction } from '@/types/game';

/**
 * Instance principale de la base de données IndexedDB via Dexie.js
 * Source unique de vérité pour StageCleared en architecture Local-First.
 */
export class StageClearedDB extends Dexie {
  games!: Table<UserGame, number>;
  predictions!: Table<TgaPrediction, [string, number]>;

  constructor() {
    super('StageClearedLocalDB');

    // Définition de la version 1 du schéma et indexation rigoureuse
    // ++id : Clé primaire auto-incrémentée
    // igdbId : Index unique pour éviter les ajouts en doublon
    // status, rating, completedAt, platform, releaseDateUnix : Index de filtrage et tri rapide
    // [status+rating] : Index composé pour accélérer les classements par catégorie
    // [categorySlug+year] : Clé composite primaire pour les votes TGA
    this.version(1).stores({
      games: '++id, &igdbId, status, rating, completedAt, platform, releaseDateUnix, isGotyCandidate, [status+rating]',
      predictions: '[categorySlug+year], year',
    });
  }
}

/**
 * Singleton de base de données exporté pour toute l'application.
 */
export const db = new StageClearedDB();


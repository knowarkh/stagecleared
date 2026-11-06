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

    // Définition de la version 1 du schéma initial
    this.version(1).stores({
      games: '++id, &igdbId, status, rating, completedAt, platform, releaseDateUnix, isGotyCandidate, [status+rating]',
      predictions: '[categorySlug+year], year',
    });

    // Version 2 : Ajout de l'index updatedAt pour le tri chronologique instantané
    this.version(2).stores({
      games: '++id, &igdbId, status, rating, completedAt, platform, releaseDateUnix, isGotyCandidate, updatedAt, [status+rating]',
    });
  }
}

/**
 * Singleton de base de données exporté pour toute l'application.
 */
export const db = new StageClearedDB();

/**
 * Types et interfaces de données pour StageCleared
 * Modélisation du catalogue utilisateur (UserGame) et des pronostics The Game Awards (TgaPrediction)
 */

export type GameStatus =
  | 'playing'    // En cours (activement parcouru)
  | 'completed'  // Terminé (histoire principale achevée)
  | 'mastered'   // 100% / Platine (tous les succès/trophées)
  | 'backlog'    // En attente / Possédé
  | 'wishlist'   // Liste de souhaits / Radar de sortie
  | 'dropped';   // Abandonné

export const APP_PLATFORMS = [
  'PC',
  'PlayStation 5',
  'Nintendo Switch 2',
  'Nintendo Switch',
  'Xbox Series X|S',
  'Steam Deck',
  'Rétro',
] as const;

export type AppPlatform = (typeof APP_PLATFORMS)[number];

export const DEFAULT_PLATFORM_OPTIONS = [
  'Aucune',
  ...APP_PLATFORMS,
] as const;

export type DefaultPlatformOption = (typeof DEFAULT_PLATFORM_OPTIONS)[number];

export type PlatformPreset = AppPlatform | string;

export type LibraryLayoutMode = 'grid' | 'list';

export type LibrarySortOption =
  | 'updatedAt-desc'       // Dernières modifications (Défaut)
  | 'completedAt-desc'     // Date de fin (Derniers terminés en premier)
  | 'releaseYear-desc'     // Année de sortie (Plus récents)
  | 'releaseYear-asc'      // Année de sortie (Plus anciens)
  | 'rating-desc'          // Note personnelle (100 -> 0)
  | 'criticRating-desc'    // Note presse IGDB (100 -> 0)
  | 'platform-asc'         // Support / Plateforme (A -> Z)
  | 'title-asc';           // Titre (A -> Z)

export interface UserGame {
  /** Clé primaire auto-incrémentée IndexedDB */
  id?: number;

  /** Identifiant unique du jeu dans le catalogue IGDB */
  igdbId: number;

  /** Titre officiel du jeu */
  title: string;

  /** URL de la jaquette haute définition */
  coverUrl: string;

  /** Synopsis officiel ou résumé */
  summary?: string;

  /** Studios de développement */
  developers?: string[];

  /** Éditeurs du jeu */
  publishers?: string[];

  /** Année de sortie officielle */
  releaseYear: number;

  /** Timestamp Unix prévisionnel de sortie (pivot chronologique du Radar de sorties) */
  releaseDateUnix?: number;

  /** Précision humaine de la date (ex: 'Novembre 2026', 'Q1 2027', 'TBD') */
  releaseDateText?: string;

  /** Statut ludique dans la bibliothèque */
  status: GameStatus;

  /** Note entière attribuée par le joueur sur une échelle centésimale stricte (0 à 100) */
  rating: number;

  /** Note moyenne agrégée de la presse internationale issue d'IGDB (0 à 100) */
  criticRating?: number;

  /** Support / Plateforme de jeu principale */
  platform: PlatformPreset;

  /** Temps passé estimé ou relevé par le joueur (en heures) */
  hoursPlayed: number;

  /** Date de complétion au format ISO (YYYY-MM-DD), pivot du Bilan Annuel Wrapped */
  completedAt?: string;

  /** Micro-critique personnelle ou notes */
  userReview?: string;

  /** Liste des genres principaux (RPG, Action, Indé, etc.) pour le radar du bilan annuel */
  genres?: string[];

  /** Présélection manuelle pour le podium du GOTY de l'année */
  isGotyCandidate?: boolean;

  /** Timestamp de création locale */
  createdAt: number;

  /** Timestamp de dernière mise à jour locale */
  updatedAt: number;
}

export interface TgaPrediction {
  /** Clé composite : slug unique de la catégorie (ex: 'game-of-the-year', 'best-action') */
  categorySlug: string;

  /** Année de l'édition The Game Awards (ex: 2026) */
  year: number;

  /** Identifiant IGDB du jeu pronostiqué comme vainqueur officiel */
  predictedGameId?: number;

  /** Identifiant IGDB du coup de cœur personnel du joueur */
  favoriteGameId?: number;

  /** Podium ordonné [1er, 2e, 3e] pour le Top 3 GOTY personnel (persisté en IndexedDB) */
  podiumGameIds?: [number | null, number | null, number | null];

  /** Timestamp de dernière modification */
  updatedAt: number;
}

export interface StageClearedBackup {
  /** Version du schéma de données pour compatibilité ascendante */
  version: number;

  /** Date d'exportation au format ISO */
  exportedAt: string;

  /** Ensemble des jeux de la ludothèque */
  games: UserGame[];

  /** Ensemble des votes et pronostics TGA */
  predictions: TgaPrediction[];
}


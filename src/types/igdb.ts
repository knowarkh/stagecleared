/**
 * Types pour l'API IGDB v4 et les résultats normalisés
 */

/** Format brut retourné par l'API IGDB v4 */
export interface IgdbRawGame {
  id: number;
  name: string;
  summary?: string;
  game_type?: number;       // Classification IGDB (0 = main_game, 1 = dlc, 2 = expansion, 5 = mod, 8 = remake, 9 = remaster, etc.)
  version_parent?: number;  // ID du jeu parent si cette entrée est une édition alternative (GOTY, Deluxe, Collector)
  parent_game?: number;     // ID du jeu de base si cette entrée est un DLC, une extension ou un mod
  first_release_date?: number; // Timestamp Unix en secondes
  total_rating?: number;       // Note moyenne globale presse/joueurs (0 à 100)
  total_rating_count?: number; // Nombre de tests agrégés
  aggregated_rating?: number;       // Note moyenne presse spécialisée (0 à 100)
  aggregated_rating_count?: number; // Nombre de critiques de presse
  hypes?: number;              // Score de popularité / attente
  cover?: {
    id: number;
    image_id?: string;
    url?: string;
  };
  genres?: Array<{
    id: number;
    name: string;
  }>;
  platforms?: Array<{
    id: number;
    name: string;
  }>;
  franchises?: Array<{
    id: number;
    name: string;
  }>;
  involved_companies?: Array<{
    id?: number;
    developer?: boolean;
    publisher?: boolean;
    company?: {
      id?: number;
      name?: string;
    };
  }>;
}

/** Format normalisé pour l'application StageCleared */
export interface NormalizedGame {
  igdbId: number;
  title: string;
  summary?: string;
  developers: string[];
  publishers: string[];
  coverUrl: string;
  releaseYear: number;
  releaseDateUnix?: number;
  releaseDateText?: string;
  criticRating?: number;
  criticRatingCount?: number;
  genres: string[];
  platforms: string[];
  hypes?: number;
  franchise?: string;
  gameType?: number;
}

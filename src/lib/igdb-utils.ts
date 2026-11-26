import type { UserGame } from '@/types/game';
import type { IgdbRawGame, NormalizedGame } from '@/types/igdb';

export interface IgdbMetadataPatchOptions {
  /** Met à jour les dates de sortie même si une valeur existait déjà (utile pour les jeux repoussés sur le Radar) */
  refreshReleaseInfo?: boolean;
  /** Met à jour la note presse IGDB même si une valeur existait déjà */
  refreshCriticRating?: boolean;
}

/**
 * Indique si une note presse IGDB est valide (nombre strictement positif).
 * Traite `undefined`, `null` et `0` comme absence de note presse.
 */
export function hasValidCriticRating(rating?: number | null): rating is number {
  return typeof rating === 'number' && rating > 0;
}

/**
 * Construit un patch non destructif des métadonnées IGDB pour un UserGame existant.
 * Ne modifie jamais les données saisies par le joueur (note, statut, avis, heures, etc.).
 */
export function buildIgdbMetadataPatch(
  current: UserGame,
  fresh: NormalizedGame,
  options: IgdbMetadataPatchOptions = {}
): Partial<Omit<UserGame, 'id' | 'createdAt' | 'updatedAt'>> {
  const patch: Partial<Omit<UserGame, 'id' | 'createdAt' | 'updatedAt'>> = {};

  if ((!current.developers || current.developers.length === 0) && fresh.developers.length > 0) {
    patch.developers = fresh.developers;
  }

  if ((!current.publishers || current.publishers.length === 0) && fresh.publishers.length > 0) {
    patch.publishers = fresh.publishers;
  }

  if ((!current.genres || current.genres.length === 0) && fresh.genres.length > 0) {
    patch.genres = fresh.genres;
  }

  if (!current.summary && fresh.summary) {
    patch.summary = fresh.summary;
  }

  if (hasValidCriticRating(fresh.criticRating)) {
    const shouldUpdateCritic = options.refreshCriticRating
      ? fresh.criticRating !== current.criticRating
      : !hasValidCriticRating(current.criticRating);

    if (shouldUpdateCritic) {
      patch.criticRating = fresh.criticRating;
    }
  }

  if (fresh.releaseDateUnix !== undefined) {
    const shouldUpdateRelease = options.refreshReleaseInfo || !current.releaseDateUnix;

    if (shouldUpdateRelease) {
      if (fresh.releaseDateUnix !== current.releaseDateUnix) {
        patch.releaseDateUnix = fresh.releaseDateUnix;
      }
      if (fresh.releaseDateText && fresh.releaseDateText !== current.releaseDateText) {
        patch.releaseDateText = fresh.releaseDateText;
      }
      if (fresh.releaseYear !== current.releaseYear) {
        patch.releaseYear = fresh.releaseYear;
      }
    }
  }

  return patch;
}

/** Image de remplacement si le jeu ne possède pas de jaquette */
export const PLACEHOLDER_COVER =
  'data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22264%22%20height%3D%22374%22%20viewBox%3D%220%200%20264%20374%22%3E%3Crect%20fill%3D%22%2318181b%22%20width%3D%22264%22%20height%3D%22374%22%2F%3E%3Ctext%20fill%3D%22%2371717a%22%20font-family%3D%22sans-serif%22%20font-size%3D%2216%22%20x%3D%2250%25%22%20y%3D%2250%25%22%20text-anchor%3D%22middle%22%3ENo%20Cover%3C%2Ftext%3E%3C%2Fsvg%3E';

/**
 * Reconstruit ou convertit l'URL de jaquette haute résolution d'IGDB (t_cover_big : ratio vertical 264x374)
 */
export function formatIgdbCoverUrl(
  cover?: { image_id?: string; url?: string },
  size: 'cover_big' | '720p' | '1080p' = 'cover_big'
): string {
  if (!cover) return PLACEHOLDER_COVER;

  // Priorité 1 : Utilisation de image_id (méthode directe et infaillible comme dans LootBase)
  if (cover.image_id) {
    return `https://images.igdb.com/igdb/image/upload/t_${size}/${cover.image_id}.jpg`;
  }

  // Priorité 2 : Remplacement dans l'URL brute
  if (cover.url) {
    const withProtocol = cover.url.startsWith('//') ? `https:${cover.url}` : cover.url;
    return withProtocol.replace('/t_thumb/', `/t_${size}/`);
  }

  return PLACEHOLDER_COVER;
}

/**
 * Normalise un enregistrement brut d'IGDB en modèle structuré pour StageCleared
 */
export function normalizeIgdbGame(raw: IgdbRawGame): NormalizedGame {
  let releaseYear = new Date().getFullYear();
  let releaseDateText: string | undefined;

  if (raw.first_release_date) {
    const dateObj = new Date(raw.first_release_date * 1000);
    releaseYear = dateObj.getFullYear();
    releaseDateText = dateObj.toLocaleDateString('fr-FR', {
      month: 'long',
      year: 'numeric',
    });
  }

  const franchise =
    Array.isArray(raw.franchises) && raw.franchises.length > 0
      ? raw.franchises[0].name
      : undefined;

  const developers = Array.isArray(raw.involved_companies)
    ? raw.involved_companies
        .filter((c) => c.developer && c.company?.name)
        .map((c) => c.company!.name!)
    : [];

  const publishers = Array.isArray(raw.involved_companies)
    ? raw.involved_companies
        .filter((c) => c.publisher && c.company?.name)
        .map((c) => c.company!.name!)
    : [];

  return {
    igdbId: raw.id,
    title: raw.name,
    summary: raw.summary,
    developers,
    publishers,
    coverUrl: formatIgdbCoverUrl(raw.cover, 'cover_big'),
    releaseYear,
    releaseDateUnix: raw.first_release_date ? raw.first_release_date * 1000 : undefined,
    releaseDateText,
    criticRating: raw.aggregated_rating
      ? Math.round(raw.aggregated_rating)
      : raw.total_rating
      ? Math.round(raw.total_rating)
      : undefined,
    criticRatingCount: raw.aggregated_rating_count ?? raw.total_rating_count,
    genres: Array.isArray(raw.genres) ? raw.genres.map((g) => g.name) : [],
    platforms: Array.isArray(raw.platforms) ? raw.platforms.map((p) => p.name) : [],
    hypes: raw.hypes,
    franchise,
    gameType: raw.game_type,
  };
}

export interface GameTypeBadgeMeta {
  label: string;
  tone: 'mod' | 'dlc' | 'remake' | 'neutral';
}

const GAME_TYPE_MAP: Record<number, { fr: string; en: string; tone: GameTypeBadgeMeta['tone'] }> = {
  1: { fr: 'DLC', en: 'DLC', tone: 'dlc' },
  2: { fr: 'Extension', en: 'Expansion', tone: 'dlc' },
  3: { fr: 'Compilation', en: 'Bundle', tone: 'neutral' },
  4: { fr: 'Stand-alone', en: 'Standalone', tone: 'dlc' },
  5: { fr: 'Mod', en: 'Mod', tone: 'mod' },
  6: { fr: 'Épisode', en: 'Episode', tone: 'dlc' },
  7: { fr: 'Saison', en: 'Season', tone: 'dlc' },
  8: { fr: 'Remake', en: 'Remake', tone: 'remake' },
  9: { fr: 'Remaster', en: 'Remaster', tone: 'remake' },
  10: { fr: 'Éd. étendue', en: 'Expanded', tone: 'remake' },
  11: { fr: 'Portage', en: 'Port', tone: 'neutral' },
  12: { fr: 'Fork', en: 'Fork', tone: 'mod' },
  13: { fr: 'Pack', en: 'Pack', tone: 'neutral' },
  14: { fr: 'Mise à jour', en: 'Update', tone: 'neutral' },
};

/**
 * Retourne un libellé court et un ton visuel pour les entrées non-principales (game_type !== 0)
 */
export function getGameTypeBadgeInfo(
  gameType: number | undefined,
  isEn: boolean
): GameTypeBadgeMeta | null {
  if (gameType === undefined || gameType === 0) return null;
  const entry = GAME_TYPE_MAP[gameType];
  if (!entry) return null;
  return {
    label: isEn ? entry.en : entry.fr,
    tone: entry.tone,
  };
}

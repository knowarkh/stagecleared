import type { IgdbRawGame, NormalizedGame } from '@/types/igdb';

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

  return {
    igdbId: raw.id,
    title: raw.name,
    summary: raw.summary,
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
  };
}

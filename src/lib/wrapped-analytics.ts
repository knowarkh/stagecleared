import type { TgaEditionData } from '@/data/tga';
import type { TgaPrediction, UserGame } from '@/types/game';
import { hasValidCriticRating } from '@/lib/igdb-utils';

export type ResolvedLanguage = 'fr' | 'en';

export type GamerArchetypeId =
  | 'platinum-hunter'
  | 'retro-timekeeper'
  | 'rpg-marathoner'
  | 'indie-scout'
  | 'tough-critic'
  | 'heart-first'
  | 'stage-clearer'
  | 'adrenaline-seeker'
  | 'story-seeker'
  | 'eclectic-explorer';

export interface GamerArchetype {
  id: GamerArchetypeId;
  emoji: string;
  title: string;
  tagline: string;
  /** Couleur d'accentuation hex pour les dégradés Stories & badge */
  accentHex: string;
  /** Sous-raison concise expliquant pourquoi cet archétype a été attribué */
  reason: string;
}

export interface GenreShare {
  genre: string;
  count: number;
  percentage: number;
}

export interface PeakMonthInfo {
  /** 1..12 */
  month: number;
  label: string;
  count: number;
}

export interface ResolvedGotyPick {
  igdbId: number;
  title: string;
  coverUrl: string;
  rating?: number;
  source: 'tga-podium' | 'tga-favorite' | 'goty-candidate';
}

const PERSONAL_GOTY_PODIUM_SLUG = 'personal-goty-podium';

const ACTION_GENRES = new Set([
  'shooter',
  "hack and slash/beat 'em up",
  'fighting',
  'racing',
  'sport',
  'arcade',
]);

const NARRATIVE_GENRES = new Set([
  'adventure',
  'visual novel',
  'point-and-click',
  'puzzle',
]);

const MONTH_NAMES_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Calcule le Top N des genres les plus représentés parmi les jeux terminés.
 */
export function computeTopGenres(games: UserGame[], limit = 3): GenreShare[] {
  if (games.length === 0) return [];

  const counts = new Map<string, number>();
  for (const game of games) {
    if (!game.genres || game.genres.length === 0) continue;
    const uniqueForGame = new Set(game.genres.map((g) => g.trim()).filter(Boolean));
    for (const genre of uniqueForGame) {
      counts.set(genre, (counts.get(genre) || 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([genre, count]) => ({
      genre,
      count,
      percentage: Math.round((count / games.length) * 100),
    }));
}

/**
 * Identifie le mois record de complétion sur l'année sélectionnée (à partir de `completedAt`).
 */
export function computePeakMonth(
  games: UserGame[],
  selectedYear: number,
  lang: ResolvedLanguage
): PeakMonthInfo | null {
  const monthCounts = new Map<number, number>();
  const prefix = `${selectedYear}-`;

  for (const game of games) {
    if (!game.completedAt || !game.completedAt.startsWith(prefix)) continue;
    const parts = game.completedAt.split('-');
    const monthNum = parseInt(parts[1] || '', 10);
    if (monthNum >= 1 && monthNum <= 12) {
      monthCounts.set(monthNum, (monthCounts.get(monthNum) || 0) + 1);
    }
  }

  if (monthCounts.size === 0) return null;

  let bestMonth = 1;
  let bestCount = 0;
  for (const [m, count] of monthCounts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestMonth = m;
    }
  }

  const names = lang === 'en' ? MONTH_NAMES_EN : MONTH_NAMES_FR;
  return {
    month: bestMonth,
    label: names[bestMonth - 1] || '',
    count: bestCount,
  };
}

/**
 * Détermine l'Archétype Gamer annuel de l'utilisateur selon une table de priorité déterministe 100 % locale.
 */
export function computeGamerArchetype(
  completedGames: UserGame[],
  selectedYear: number,
  topPlatform: string,
  lang: ResolvedLanguage
): GamerArchetype {
  const isEn = lang === 'en';
  const total = completedGames.length;

  if (total === 0) {
    return {
      id: 'eclectic-explorer',
      emoji: '🎮',
      title: isEn ? 'Eclectic Explorer' : 'Joueur Éclectique',
      tagline: isEn
        ? 'Impossible to put in a box: you sample the best of every genre.'
        : 'Impossible de te mettre dans une case : tu picores le meilleur de chaque genre.',
      accentHex: '#6366f1',
      reason: isEn ? 'Multi-genre profile' : 'Profil multi-genres',
    };
  }

  const masteredCount = completedGames.filter((g) => g.status === 'mastered').length;
  const masteredRate = masteredCount / total;

  const retroCount = completedGames.filter(
    (g) => g.releaseYear > 0 && selectedYear - g.releaseYear >= 10
  ).length;
  const retroRate = retroCount / total;

  const totalHours = completedGames.reduce((sum, g) => sum + (g.hoursPlayed || 0), 0);
  const avgHours = totalHours / total;

  const topGenres = computeTopGenres(completedGames, 5);
  const dominantGenreLower = (topGenres[0]?.genre || '').toLowerCase();

  const indieCount = completedGames.filter((g) =>
    (g.genres || []).some((gen) => gen.toLowerCase().includes('indie'))
  ).length;
  const indieRate = indieCount / total;

  const actionCount = completedGames.filter((g) =>
    (g.genres || []).some((gen) => ACTION_GENRES.has(gen.toLowerCase()))
  ).length;
  const narrativeCount = completedGames.filter((g) =>
    (g.genres || []).some((gen) => NARRATIVE_GENRES.has(gen.toLowerCase()))
  ).length;

  const deltaSamples = completedGames
    .filter((g) => g.rating > 0 && hasValidCriticRating(g.criticRating))
    .map((g) => g.rating - (g.criticRating as number));
  const avgDelta =
    deltaSamples.length > 0
      ? deltaSamples.reduce((acc, d) => acc + d, 0) / deltaSamples.length
      : 0;

  // 1. Chasseur de Platine
  if (masteredCount >= 2 && masteredRate >= 0.4) {
    const pct = Math.round(masteredRate * 100);
    return {
      id: 'platinum-hunter',
      emoji: '🏆',
      title: isEn ? 'Platinum Hunter' : 'Chasseur de Platine',
      tagline: isEn
        ? 'For you, the end credits are only halfway through the journey.'
        : 'Pour toi, le générique de fin n’est que la moitié du voyage.',
      accentHex: '#a855f7',
      reason: isEn ? `${pct}% mastered / 100%` : `${pct}% de jeux platinés`,
    };
  }

  // 2. Gardien du Rétro
  if (retroRate >= 0.5 || topPlatform.toLowerCase().includes('rétro') || topPlatform.toLowerCase().includes('retro')) {
    return {
      id: 'retro-timekeeper',
      emoji: '🕰️',
      title: isEn ? 'Retro Timekeeper' : 'Gardien du Rétro',
      tagline: isEn
        ? 'Masterpieces never expire — you keep gaming history alive.'
        : 'Les chefs-d’œuvre n’ont pas de date de péremption.',
      accentHex: '#06b6d4',
      reason: isEn
        ? `${retroCount}/${total} classics (10+ yrs)`
        : `${retroCount}/${total} classiques (10+ ans)`,
    };
  }

  // 3. Marathonien RPG
  if (dominantGenreLower.includes('rpg') && (totalHours >= 120 || avgHours >= 45)) {
    return {
      id: 'rpg-marathoner',
      emoji: '⚔️',
      title: isEn ? 'RPG Marathoner' : 'Marathonien RPG',
      tagline: isEn
        ? 'Under 60 hours for a main quest? Barely a tutorial.'
        : 'Moins de 60 heures de quête ? À peine un tutoriel.',
      accentHex: '#f59e0b',
      reason: isEn
        ? `${totalHours} h • RPG #1 genre`
        : `${totalHours} h • RPG en genre #1`,
    };
  }

  // 4. Explorateur Indé
  if (indieRate >= 0.35) {
    const pct = Math.round(indieRate * 100);
    return {
      id: 'indie-scout',
      emoji: '💎',
      title: isEn ? 'Indie Scout' : 'Explorateur Indé',
      tagline: isEn
        ? 'You unearth hidden gems long before everyone else.'
        : 'Tu déniches les pépites avant tout le monde.',
      accentHex: '#10b981',
      reason: isEn ? `${pct}% Indie titles` : `${pct}% de titres Indé`,
    };
  }

  // 5. Critique Exigeant
  if (deltaSamples.length >= 3 && avgDelta <= -8) {
    const rounded = Math.round(avgDelta);
    return {
      id: 'tough-critic',
      emoji: '🧐',
      title: isEn ? 'Tough Critic' : 'Critique Exigeant',
      tagline: isEn
        ? 'Hype never fools you: you score on instinct, without compromise.'
        : 'La hype ne t’impressionne pas : tu notes sans concession.',
      accentHex: '#f43f5e',
      reason: isEn ? `Avg Δ ${rounded} pts vs press` : `Δ moyen ${rounded} pts vs presse`,
    };
  }

  // 6. Fan Inconditionnel
  if (deltaSamples.length >= 3 && avgDelta >= 8) {
    const rounded = Math.round(avgDelta);
    return {
      id: 'heart-first',
      emoji: '❤️',
      title: isEn ? 'Heart-First Gamer' : 'Fan Inconditionnel',
      tagline: isEn
        ? 'You spot the magic where critics stay lukewarm.'
        : 'Tu sais voir la magie là où la presse reste frileuse.',
      accentHex: '#ec4899',
      reason: isEn ? `Avg Δ +${rounded} pts vs press` : `Δ moyen +${rounded} pts vs presse`,
    };
  }

  // 7. Finisseur Compulsif
  if (total >= 12) {
    return {
      id: 'stage-clearer',
      emoji: '🎯',
      title: isEn ? 'Stage Clearer' : 'Finisseur Compulsif',
      tagline: isEn
        ? 'No final boss stands a chance — your backlog is trembling.'
        : 'Aucun boss final ne te résiste, ton backlog tremble.',
      accentHex: '#3b82f6',
      reason: isEn ? `${total} games cleared` : `${total} jeux terminés`,
    };
  }

  // 8. Spécialiste d'Action
  if (actionCount / total >= 0.4) {
    return {
      id: 'adrenaline-seeker',
      emoji: '🔥',
      title: isEn ? 'Adrenaline Seeker' : 'Spécialiste d’Action',
      tagline: isEn
        ? 'Razor-sharp reflexes and relentless pace all year long.'
        : 'Réflexes affûtés et rythme effréné toute l’année.',
      accentHex: '#f97316',
      reason: isEn
        ? `${Math.round((actionCount / total) * 100)}% action-packed`
        : `${Math.round((actionCount / total) * 100)}% de jeux d’action`,
    };
  }

  // 9. Aventurier Narratif
  if (narrativeCount / total >= 0.4) {
    return {
      id: 'story-seeker',
      emoji: '🧭',
      title: isEn ? 'Story Seeker' : 'Aventurier Narratif',
      tagline: isEn
        ? 'You play above all for unforgettable worlds and stories.'
        : 'Tu joues avant tout pour les mondes et les histoires inoubliables.',
      accentHex: '#8b5cf6',
      reason: isEn
        ? `${Math.round((narrativeCount / total) * 100)}% narrative & adventure`
        : `${Math.round((narrativeCount / total) * 100)}% aventure & narration`,
    };
  }

  // 10. Fallback : Joueur Éclectique
  return {
    id: 'eclectic-explorer',
    emoji: '🎮',
    title: isEn ? 'Eclectic Explorer' : 'Joueur Éclectique',
    tagline: isEn
      ? 'Impossible to put in a box: you sample the best of every genre.'
      : 'Impossible de te mettre dans une case : tu picores le meilleur de chaque genre.',
    accentHex: '#6366f1',
    reason: topGenres[0]
      ? isEn
        ? `Multi-genre • #1 ${topGenres[0].genre}`
        : `Multi-genres • #1 ${topGenres[0].genre}`
      : isEn
      ? 'Balanced gaming year'
      : 'Année ludique équilibrée',
  };
}

/**
 * Résout le GOTY personnel de l'utilisateur pour l'année sélectionnée :
 * 1. Si le module TGA est activé : #1 du Podium Top 3 personnel, sinon coup de cœur TGA `game-of-the-year`.
 * 2. Sinon (ou si aucun vote TGA enregistré) : candidat GOTY (`isGotyCandidate`) le mieux noté de l'année.
 */
export function resolveAnnualGoty(params: {
  enableTgaModule: boolean;
  predictions: TgaPrediction[] | undefined;
  edition: TgaEditionData | undefined;
  allUserGames: UserGame[] | undefined;
  completedGames: UserGame[] | undefined;
}): ResolvedGotyPick | null {
  const { enableTgaModule, predictions, edition, allUserGames, completedGames } = params;

  const findGameMeta = (igdbId: number): { title: string; coverUrl: string; rating?: number } | null => {
    const userMatch = allUserGames?.find((g) => g.igdbId === igdbId);
    if (userMatch) {
      return {
        title: userMatch.title,
        coverUrl: userMatch.coverUrl,
        rating: userMatch.rating > 0 ? userMatch.rating : undefined,
      };
    }

    if (edition) {
      for (const cat of edition.categories) {
        const nom = cat.nominees.find((n) => n.igdbId === igdbId);
        if (nom) {
          return {
            title: nom.title,
            coverUrl: nom.coverUrl,
          };
        }
      }
    }

    return null;
  };

  if (enableTgaModule && predictions && predictions.length > 0) {
    // 1. Podium Top 3 personnel (#1)
    const podiumPred = predictions.find((p) => p.categorySlug === PERSONAL_GOTY_PODIUM_SLUG);
    const podiumFirstId = podiumPred?.podiumGameIds?.[0];
    if (typeof podiumFirstId === 'number') {
      const meta = findGameMeta(podiumFirstId);
      if (meta) {
        return {
          igdbId: podiumFirstId,
          ...meta,
          source: 'tga-podium',
        };
      }
    }

    // 2. Vote coup de cœur (ou pronostic) sur la catégorie Game of the Year
    const gotyPred = predictions.find((p) => p.categorySlug === 'game-of-the-year');
    const chosenId = gotyPred?.favoriteGameId ?? gotyPred?.predictedGameId;
    if (typeof chosenId === 'number') {
      const meta = findGameMeta(chosenId);
      if (meta) {
        return {
          igdbId: chosenId,
          ...meta,
          source: 'tga-favorite',
        };
      }
    }
  }

  // 3. Fallback : candidat GOTY manuel le mieux noté parmi les jeux terminés de l'année
  const candidates = (completedGames || [])
    .filter((g) => g.isGotyCandidate)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0));

  if (candidates.length > 0) {
    const top = candidates[0];
    return {
      igdbId: top.igdbId,
      title: top.title,
      coverUrl: top.coverUrl,
      rating: top.rating > 0 ? top.rating : undefined,
      source: 'goty-candidate',
    };
  }

  return null;
}

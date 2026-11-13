/**
 * Dictionnaire de traduction, repères temporels et utilitaires pour The Game Awards (TGA)
 * Assure un affichage français irréprochable des catégories et descriptions officielles
 */

/** Première édition historique The Game Awards (fondée en 2014 par Geoff Keighley) */
export const FIRST_TGA_YEAR = 2014;

/** Année civile courante (calculée dynamiquement selon l'horloge locale) */
export const CURRENT_YEAR = new Date().getFullYear();

/** Année de l'édition TGA en cours (ex: 2026) */
export const CURRENT_TGA_YEAR = CURRENT_YEAR;

/** Dernière édition terminée et archivée (ex: 2025) */
export const LAST_COMPLETED_TGA_YEAR = CURRENT_TGA_YEAR - 1;

/** Détermine si une année d'édition est une archive historique passée */
export function isArchiveTgaYear(year: number): boolean {
  return year < CURRENT_TGA_YEAR;
}

/** Détermine si une année d'édition est l'édition courante */
export function isCurrentTgaYear(year: number): boolean {
  return year === CURRENT_TGA_YEAR;
}

export const TGA_CATEGORY_TRANSLATIONS_FR: Record<string, { name: string; description: string }> = {
  'game-of-the-year': {
    name: "Jeu de l'Année (GOTY)",
    description: "Récompense le jeu offrant la meilleure expérience absolue dans tous les domaines créatifs et techniques.",
  },
  'best-game-direction': {
    name: "Meilleure Réalisation",
    description: "Récompense la vision créative exceptionnelle et l'innovation dans la conception et la réalisation du jeu.",
  },
  'best-narrative': {
    name: "Meilleure Narration",
    description: "Distingue une écriture scénaristique et un développement narratif exceptionnels dans un jeu vidéo.",
  },
  'best-art-direction': {
    name: "Meilleure Direction Artistique",
    description: "Salue les accomplissements artistiques en matière de design, d'animation et de direction visuelle.",
  },
  'best-score-and-music': {
    name: "Meilleure Musique & Bande-Son",
    description: "Célèbre la musique originale, les thèmes instrumentaux et la bande-son globale d'un jeu vidéo.",
  },
  'best-score-music': {
    name: "Meilleure Musique & Bande-Son",
    description: "Célèbre la musique originale, les thèmes instrumentaux et la bande-son globale d'un jeu vidéo.",
  },
  'best-score-soundtrack': {
    name: "Meilleure Musique & Bande-Son",
    description: "Célèbre la musique originale, les thèmes instrumentaux et la bande-son globale d'un jeu vidéo.",
  },
  'best-music-sound-design': {
    name: "Meilleure Musique / Design Audio",
    description: "Récompense l'excellence combinée de la bande-son originale et de la conception sonore immersive.",
  },
  'best-audio-design': {
    name: "Meilleur Design Audio",
    description: "Récompense l'excellence de la conception sonore, des effets audio ambiants et du mixage immersif.",
  },
  'best-performance': {
    name: "Meilleure Performance d'Acteur",
    description: "Distingue l'interprétation marquante d'un comédien ou doubleur en motion capture et voix.",
  },
  'innovation-in-accessibility': {
    name: "Innovation en Accessibilité",
    description: "Honore le jeu ou la technologie faisant progresser l'accessibilité logicielle et matérielle pour tous.",
  },
  'games-for-impact': {
    name: "Meilleur Jeu Engagé (Games for Impact)",
    description: "Récompense un jeu stimulant la réflexion doté d’un message social ou écologique marquant.",
  },
  'games-for-change': {
    name: "Meilleur Jeu Engagé (Games for Change)",
    description: "Récompense un jeu stimulant la réflexion doté d’un message social ou humain profond.",
  },
  'best-ongoing-game': {
    name: "Meilleur Jeu en Évolution (Live Service)",
    description: "Récompense le développement continu remarquable et le renouvellement de contenu au fil des saisons.",
  },
  'best-community-support': {
    name: "Meilleur Support Communautaire",
    description: "Salue la transparence, l'écoute et l'animation exemplaire de la communauté par les développeurs.",
  },
  'best-independent-game': {
    name: "Meilleur Jeu Indépendant",
    description: "Distingue la réalisation créative et technique exceptionnelle d’un studio en dehors du système d'édition traditionnel.",
  },
  'best-indie-game': {
    name: "Meilleur Jeu Indépendant",
    description: "Distingue la réalisation créative et technique exceptionnelle d’un studio indépendant.",
  },
  'best-debut-indie-game': {
    name: "Meilleur Premier Jeu Indépendant",
    description: "Salue le premier jeu vidéo remarquable développé par un nouveau studio indépendant.",
  },
  'best-debut-game': {
    name: "Meilleur Premier Jeu Indépendant",
    description: "Salue le premier jeu vidéo remarquable développé par un nouveau studio indépendant.",
  },
  'fresh-indie-game': {
    name: "Meilleur Premier Jeu Indépendant (Fresh Indie)",
    description: "Salue le premier jeu vidéo remarquable développé par un nouveau studio indépendant.",
  },
  'best-mobile-game': {
    name: "Meilleur Jeu Mobile",
    description: "Célèbre le meilleur jeu conçu prioritairement pour smartphones et tablettes.",
  },
  'best-mobile-handheld-game': {
    name: "Meilleur Jeu Mobile / Console Portable",
    description: "Célèbre le meilleur jeu conçu pour smartphones, tablettes ou consoles nomades.",
  },
  'best-handheld-game': {
    name: "Meilleur Jeu sur Console Portable",
    description: "Célèbre le meilleur jeu conçu spécifiquement pour les consoles de jeu portables.",
  },
  'best-vr-ar-game': {
    name: "Meilleur Jeu VR / AR",
    description: "Récompense la meilleure expérience en réalité virtuelle ou réalité augmentée.",
  },
  'best-vr-game': {
    name: "Meilleur Jeu VR",
    description: "Récompense la meilleure expérience immersive en réalité virtuelle.",
  },
  'best-action-game': {
    name: "Meilleur Jeu d'Action",
    description: "Célèbre le meilleur jeu d'action centré principalement sur le combat et l'intensité du gameplay.",
  },
  'best-shooter': {
    name: "Meilleur Jeu de Tir (Shooter)",
    description: "Célèbre le meilleur jeu de tir à la première ou troisième personne centré sur l'action et la précision.",
  },
  'best-action-adventure-game': {
    name: "Meilleur Jeu d'Action / Aventure",
    description: "Récompense la combinaison parfaite entre mécaniques d'action, énigmes et exploration d'un monde.",
  },
  'best-action-adventure': {
    name: "Meilleur Jeu d'Action / Aventure",
    description: "Récompense la combinaison parfaite entre mécaniques d'action, énigmes et exploration d'un monde.",
  },
  'best-role-playing-game': {
    name: "Meilleur Jeu de Rôle (RPG)",
    description: "Distingue l'excellence dans la progression du personnage, les quêtes et la richesse de l'univers de jeu de rôle.",
  },
  'best-fighting-game': {
    name: "Meilleur Jeu de Combat",
    description: "Salue le meilleur jeu de combat en un-contre-un compétitif et technique.",
  },
  'best-family-game': {
    name: "Meilleur Jeu pour la Famille",
    description: "Distingue le meilleur jeu accessible, convivial et rassembleur pour tous les âges et en famille.",
  },
  'best-sim-strategy-game': {
    name: "Meilleur Jeu de Simulation / Stratégie",
    description: "Célèbre le meilleur jeu de réflexion, de gestion économique ou de stratégie tactique.",
  },
  'best-strategy-game': {
    name: "Meilleur Jeu de Stratégie",
    description: "Célèbre le meilleur jeu de réflexion, de gestion ou de stratégie tactique en temps réel ou au tour par tour.",
  },
  'best-sports-racing-game': {
    name: "Meilleur Jeu de Sport / Course",
    description: "Distingue le meilleur jeu de simulation sportive traditionnelle ou de course automobile.",
  },
  'best-multiplayer-game': {
    name: "Meilleur Jeu Multijoueur",
    description: "Salue l’excellence du gameplay multijoueur coopératif ou compétitif en ligne.",
  },
  'best-multiplayer': {
    name: "Meilleur Jeu Multijoueur",
    description: "Salue l’excellence du gameplay multijoueur coopératif ou compétitif en ligne.",
  },
  'best-online-experience': {
    name: "Meilleure Expérience en Ligne",
    description: "Salue l’excellence du gameplay multijoueur connecté et des fonctionnalités en ligne.",
  },
  'best-adaptation': {
    name: "Meilleure Adaptation",
    description: "Honore la meilleure adaptation d'une franchise de jeu vidéo en film, série ou média dérivé.",
  },
  'most-anticipated-game': {
    name: "Jeu le Plus Attendu",
    description: "Récompense le jeu en cours de développement suscitant la plus forte attente auprès du public.",
  },
  'players-voice': {
    name: "Vote du Public (Players' Voice)",
    description: "Récompense 100% élue par les votes directs des joueurs à travers le monde.",
  },
  'player-s-voice': {
    name: "Vote du Public (Player's Voice)",
    description: "Récompense 100% élue par les votes directs des joueurs à travers le monde.",
  },
  'content-creator-of-the-year': {
    name: "Créateur de Contenu de l'Année",
    description: "Salue un streamer ou créateur de contenu ayant eu un impact positif majeur sur la communauté.",
  },
  'trending-gamer': {
    name: "Gamer de l'Année (Trending Gamer)",
    description: "Salue une personnalité marquante du streaming ou de la création de contenu vidéo gaming.",
  },
  'best-esports-game': {
    name: "Meilleur Jeu eSport",
    description: "Distingue le jeu offrant la scène compétitive et l'expérience de tournoi la plus aboutie.",
  },
  'esports-game-of-the-year': {
    name: "Meilleur Jeu eSport",
    description: "Distingue le jeu offrant la scène compétitive et l'expérience de tournoi la plus aboutie.",
  },
  'best-esports-athlete': {
    name: "Meilleur Joueur eSport",
    description: "Récompense le joueur professionnel ayant délivré les performances les plus impressionnantes de l'année.",
  },
  'best-esports-player': {
    name: "Meilleur Joueur eSport",
    description: "Récompense le joueur professionnel ayant délivré les performances les plus impressionnantes de l'année.",
  },
  'esports-player-of-the-year': {
    name: "Meilleur Joueur eSport",
    description: "Récompense le joueur professionnel ayant dominé la scène compétitive internationale.",
  },
  'best-esports-team': {
    name: "Meilleure Équipe eSport",
    description: "Salue l'organisation ou l'équipe ayant dominé les compétitions mondiales de la saison.",
  },
  'esports-team-of-the-year': {
    name: "Meilleure Équipe eSport",
    description: "Salue l'équipe ayant remporté les titres majeurs de la scène compétitive.",
  },
  'best-esports-coach': {
    name: "Meilleur Coach eSport",
    description: "Récompense l'entraîneur dont la stratégie et le leadership ont mené son équipe au sommet.",
  },
  'best-esports-event': {
    name: "Meilleur Événement eSport",
    description: "Salue le tournoi ou championnat majeur offrant la production et le spectacle les plus mémorables.",
  },
  'best-esports-moment': {
    name: "Meilleur Moment eSport",
    description: "Salue l'action ou le retournement de situation le plus mémorable de la saison compétitive.",
  },
  'best-esports-host': {
    name: "Meilleur Commentateur / Hôte eSport",
    description: "Récompense l'animateur, commentateur ou analyste ayant sublimé les retransmissions eSport.",
  },
  'developer-of-the-year': {
    name: "Développeur de l'Année",
    description: "Récompense le studio ayant fait preuve d'une créativité et d'une maîtrise technique exceptionnelles.",
  },
  'best-fan-creation': {
    name: "Meilleure Création de Fan",
    description: "Salue les mods, courts-métrages ou projets amateurs exceptionnels créés par la communauté.",
  },
  'student-game-award': {
    name: "Meilleur Jeu Étudiant",
    description: "Distingue le meilleur projet de jeu vidéo réalisé dans un cadre universitaire ou académique.",
  },
  'best-student-game': {
    name: "Meilleur Jeu Étudiant",
    description: "Distingue le meilleur projet de jeu vidéo réalisé dans un cadre universitaire ou académique.",
  },
  'chinese-fan-game-award': {
    name: "Prix du Jeu des Fans Chinois",
    description: "Récompense élue par les joueurs en Chine célébrant les productions les plus populaires de l'année.",
  },
  'industry-icon-award': {
    name: "Prix Icône de l'Industrie",
    description: "Hommage d'honneur saluant une personnalité ayant marqué à jamais l'histoire du jeu vidéo.",
  },
  'global-gaming-citizens': {
    name: "Citoyens Mondiaux du Gaming",
    description: "Honore les personnalités et initiatives utilisant le jeu vidéo pour générer un changement social positif.",
  },
  'best-remaster': {
    name: "Meilleur Remaster",
    description: "Distingue la meilleure remise au goût du jour technique et visuelle d'un classique du jeu vidéo.",
  },
};

export type TgaCategoryType =
  | 'game'
  | 'performance'
  | 'adaptation'
  | 'esports-athlete'
  | 'esports-team'
  | 'esports-coach'
  | 'esports-event'
  | 'creator';

/**
 * Détecte la nature d'une catégorie TGA (Jeu, Performance acteur, Adaptation série, eSport...)
 */
export function getCategoryType(slug: string): TgaCategoryType {
  const s = slug.toLowerCase();
  if (s.includes('performance') || s.includes('actor') || (s.includes('voice') && !s.includes('players-voice') && !s.includes('player-s-voice'))) {
    return 'performance';
  }
  if (s.includes('adaptation')) return 'adaptation';
  if (
    s.includes('esports-athlete') ||
    s.includes('esports-player') ||
    s.includes('player-of-the-year') ||
    s.includes('esports-host')
  ) {
    return 'esports-athlete';
  }
  if (s.includes('esports-team') || s.includes('team-of-the-year')) return 'esports-team';
  if (s.includes('esports-coach')) return 'esports-coach';
  if (s.includes('esports-event') || s.includes('esports-moment')) return 'esports-event';
  if (
    s.includes('creator') ||
    s.includes('trending-gamer') ||
    s.includes('developer-of-the-year') ||
    s.includes('industry-icon') ||
    s.includes('global-gaming-citizens') ||
    s.includes('fan-creation')
  ) {
    return 'creator';
  }
  return 'game';
}

/**
 * Détermine si une catégorie est complètement hors-jeu (eSport, Créateurs)
 * et ne référence aucun jeu vidéo jouable ou ajoutable à la ludothèque.
 */
export function isNonGameCategory(slug: string): boolean {
  const catType = getCategoryType(slug);
  return (
    catType === 'adaptation' ||
    catType === 'esports-athlete' ||
    catType === 'esports-team' ||
    catType === 'esports-coach' ||
    catType === 'esports-event' ||
    catType === 'creator'
  );
}

/**
 * Normalise un nom de catégorie brut Wikipédia ou anglais pour retrouver sa traduction française
 */
export function getLocalizedCategory(
  slug: string,
  englishName: string,
  englishDescription?: string,
  locale: 'fr' | 'en' = 'fr'
): { name: string; description: string } {
  // Nettoyage de tout résidu de balise ou d'attribut MediaWiki dans englishName
  const cleanEnglishName = englishName
    .replace(/^[^{}<>]*?(?:data-mw|i":0|id=['"]mw)[^>]*?>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/^.*?>/g, '')
    .trim();

  if (locale === 'en') {
    return {
      name: cleanEnglishName,
      description: englishDescription || `Honors outstanding achievements in the ${cleanEnglishName} category.`,
    };
  }

  // Nettoyage préalable du slug pour éliminer d'éventuels suffixes
  const cleanSlug = slug.replace(/^mw[a-zA-Z0-9]+-/, '').toLowerCase();

  // Recherche directe par slug
  const directMatch = TGA_CATEGORY_TRANSLATIONS_FR[cleanSlug] || TGA_CATEGORY_TRANSLATIONS_FR[slug];
  if (directMatch) {
    return directMatch;
  }

  // Recherche par slug approchant
  const normalizedSlug = cleanSlug.replace(/-game$/, '');
  const altMatch = TGA_CATEGORY_TRANSLATIONS_FR[normalizedSlug] || TGA_CATEGORY_TRANSLATIONS_FR[`${cleanSlug}-game`];
  if (altMatch) {
    return altMatch;
  }

  // Fallback si non trouvé
  return {
    name: cleanEnglishName,
    description: englishDescription || `Récompense l'excellence dans la catégorie ${cleanEnglishName}.`,
  };
}

export interface RecurringTgaCategoryTemplate {
  slug: string;
  name: string;
  description: string;
  /** Mots-clés de genres IGDB optionnels pour prioriser les prétendants pertinents */
  genreHints?: string[];
}

/**
 * Les 10 grandes catégories phares récurrentes chaque année aux Game Awards.
 * Leurs slugs sont 100% alignés avec le pipeline sync-tga.ts et les archives 2014-2025,
 * garantissant un rapprochement automatique a posteriori dans IndexedDB (db.predictions).
 */
export const CORE_RECURRING_TGA_CATEGORIES: RecurringTgaCategoryTemplate[] = [
  {
    slug: 'game-of-the-year',
    name: 'Game of the Year',
    description: 'Recognizing a game that delivers the absolute best experience across all creative and technical fields.',
  },
  {
    slug: 'best-game-direction',
    name: 'Best Game Direction',
    description: 'Awarded for outstanding creative vision and innovation in game direction and design.',
  },
  {
    slug: 'best-narrative',
    name: 'Best Narrative',
    description: 'For outstanding storytelling and narrative development in a game.',
  },
  {
    slug: 'best-art-direction',
    name: 'Best Art Direction',
    description: 'For outstanding creative and/or technical achievement in artistic design and animation.',
  },
  {
    slug: 'best-score-and-music',
    name: 'Best Score and Music',
    description: 'For outstanding music, inclusive of score, original song and/or licensed soundtrack.',
  },
  {
    slug: 'best-audio-design',
    name: 'Best Audio Design',
    description: 'Recognizing the best in-game audio and sound design.',
  },
  {
    slug: 'best-independent-game',
    name: 'Best Independent Game',
    description: 'For outstanding creative and technical achievement in a game made outside the traditional publisher system.',
    genreHints: ['Indie'],
  },
  {
    slug: 'best-action-game',
    name: 'Best Action Game',
    description: 'For the best game in the action genre focused primarily on combat.',
    genreHints: ['Shooter', 'Hack and slash', 'Arcade', 'Fighting'],
  },
  {
    slug: 'best-action-adventure-game',
    name: 'Best Action / Adventure Game',
    description: 'For the best action/adventure game, combining combat with traversal and puzzle solving.',
    genreHints: ['Adventure', 'Platform'],
  },
  {
    slug: 'best-role-playing-game',
    name: 'Best Role Playing Game',
    description: 'For the best game designed with rich player character customization and progression.',
    genreHints: ['Role-playing (RPG)', 'Tactical', 'Strategy'],
  },
];


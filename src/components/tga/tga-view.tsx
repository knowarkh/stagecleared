import { useState, useRef, useEffect, useMemo } from 'react';
import {
  getTgaEdition,
  AVAILABLE_TGA_YEARS,
  TGA_EDITIONS,
  CURRENT_TGA_YEAR,
  LAST_COMPLETED_TGA_YEAR,
  isArchiveTgaYear,
  isCurrentTgaYear,
  type NomineeItem,
  type CategoryItem,
} from '@/data/tga';
import {
  getLocalizedCategory,
  getCategoryType,
  isNonGameCategory,
  CORE_RECURRING_TGA_CATEGORIES,
} from '@/lib/tga-constants';
import { useTgaPredictions, useUserGames } from '@/db/hooks';
import { saveTgaPrediction, addGame, updateGame } from '@/db/operations';
import { getGotyPretenders } from '@/services/igdb';
import { captureElementToPng, downloadDataUrl, shareOrCopyImage } from '@/lib/export-image';
import { calculateCriticDelta, getRatingTier } from '@/lib/rating-utils';
import { useTranslation } from '@/lib/i18n';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Top3GotyModal, PERSONAL_GOTY_PODIUM_SLUG } from './top3-goty-modal';
import {
  TgaGamePickerModal,
  type TgaPickerCandidate,
} from './tga-game-picker-modal';

function buildPickerCandidates(params: {
  libraryGames: TgaPickerCandidate[];
  wishlistGames: TgaPickerCandidate[];
  upcomingWishlistGames?: TgaPickerCandidate[];
  pretenderGames: TgaPickerCandidate[];
  userGamesMap: Map<number, UserGame>;
}): TgaPickerCandidate[] {
  const seen = new Set<number>();
  const list: TgaPickerCandidate[] = [];

  const pushUnique = (item: TgaPickerCandidate) => {
    if (seen.has(item.igdbId)) return;
    seen.add(item.igdbId);
    const local = params.userGamesMap.get(item.igdbId);
    list.push({
      ...item,
      userRating: local?.rating && local.rating > 0 ? local.rating : item.userRating,
    });
  };

  for (const g of params.upcomingWishlistGames || []) pushUnique(g);
  for (const g of params.libraryGames) pushUnique(g);
  for (const g of params.wishlistGames) pushUnique(g);
  for (const g of params.pretenderGames) pushUnique(g);

  return list;
}
import {
  Trophy,
  Crown,
  Sparkles,
  Heart,
  Download,
  Share2,
  CheckCircle2,
  XCircle,
  Loader2,
  Flame,
  Plus,
  AlertCircle,
  ExternalLink,
  History,
  Mic,
  Tv,
  Award,
  Shield,
  UserCheck,
  Video,
  Gamepad2,
  Check,
  ArrowUpDown,
  X,
} from 'lucide-react';
import type { NormalizedGame } from '@/types/igdb';
import type { UserGame } from '@/types/game';

export interface UnifiedPretenderGame {
  igdbId: number;
  title: string;
  coverUrl: string;
  summary?: string;
  developers?: string[];
  publishers?: string[];
  releaseYear: number;
  releaseDateUnix?: number;
  releaseDateText?: string;
  genres: string[];
  platforms: string[];
  criticRating?: number;
  criticRatingCount?: number;
}

interface TgaViewProps {
  onOpenGameDetail?: (igdbId: number) => void;
}

interface NomineeVisualProps {
  coverUrl: string;
  title: string;
  categorySlug: string;
  winner?: boolean;
  ceremonyMode?: boolean;
  isEn?: boolean;
}


function NomineeVisual({
  coverUrl,
  title,
  categorySlug,
  winner,
  ceremonyMode,
  isEn,
}: NomineeVisualProps) {
  const catType = getCategoryType(categorySlug);
  const isNonGame = isNonGameCategory(categorySlug);
  const isNocover = !coverUrl || coverUrl.includes('nocover') || coverUrl.includes('missing');

  if (isNonGame || isNocover) {
    let icon = <Gamepad2 className="w-8 h-8 text-neutral-400" />;
    let label = isEn ? 'Video Game' : 'Jeu Vidéo';
    let gradient =
      'from-neutral-800/80 via-neutral-900 to-neutral-950 border-neutral-700/40 text-neutral-300';

    if (catType === 'performance') {
      icon = <Mic className="w-8 h-8 text-purple-400" />;
      label = isEn ? 'Performance / Voice' : 'Acteur / Voix';
      gradient =
        'from-purple-900/40 via-neutral-900 to-neutral-950 border-purple-500/30 text-purple-300';
    } else if (catType === 'adaptation') {
      icon = <Tv className="w-8 h-8 text-indigo-400" />;
      label = isEn ? 'Series / Film' : 'Série / Film';
      gradient =
        'from-indigo-900/40 via-neutral-900 to-neutral-950 border-indigo-500/30 text-indigo-300';
    } else if (catType === 'esports-athlete') {
      icon = <Award className="w-8 h-8 text-emerald-400" />;
      label = isEn ? 'Esports Athlete' : 'Athlète eSport';
      gradient =
        'from-emerald-900/40 via-neutral-900 to-neutral-950 border-emerald-500/30 text-emerald-300';
    } else if (catType === 'esports-team') {
      icon = <Shield className="w-8 h-8 text-cyan-400" />;
      label = isEn ? 'Esports Team' : 'Équipe eSport';
      gradient =
        'from-cyan-900/40 via-neutral-900 to-neutral-950 border-cyan-500/30 text-cyan-300';
    } else if (catType === 'esports-coach') {
      icon = <UserCheck className="w-8 h-8 text-blue-400" />;
      label = isEn ? 'Esports Coach' : 'Coach eSport';
      gradient =
        'from-blue-900/40 via-neutral-900 to-neutral-950 border-blue-500/30 text-blue-300';
    } else if (catType === 'esports-event') {
      icon = <Sparkles className="w-8 h-8 text-rose-400" />;
      label = isEn ? 'Esports Event' : 'Événement eSport';
      gradient =
        'from-rose-900/40 via-neutral-900 to-neutral-950 border-rose-500/30 text-rose-300';
    } else if (catType === 'creator') {
      icon = <Video className="w-8 h-8 text-red-400" />;
      label = isEn ? 'Content Creator' : 'Créateur de Contenu';
      gradient =
        'from-red-900/40 via-neutral-900 to-neutral-950 border-red-500/30 text-red-300';
    }

    return (
      <div
        className={`relative aspect-[3/4] w-full bg-linear-to-b ${gradient} flex flex-col items-center justify-center p-3 text-center overflow-hidden select-none`}
      >
        <div className="p-2.5 rounded-2xl bg-neutral-900/80 border border-white/10 shadow-inner mb-2">
          {icon}
        </div>
        <span className="text-[9px] uppercase font-bold tracking-wider opacity-80 mb-1">
          {label}
        </span>
        <span className="text-xs font-semibold line-clamp-2 px-1 text-foreground">
          {title}
        </span>

        {ceremonyMode && winner && (
          <div className="absolute inset-x-0 bottom-0 py-1 bg-amber-500 text-neutral-950 text-[10px] font-bold text-center tracking-wider uppercase flex items-center justify-center gap-1 shadow-sm">
            <Trophy className="w-3 h-3" /> {isEn ? 'TGA Winner' : 'Lauréat TGA'}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative aspect-[3/4] w-full bg-muted dark:bg-neutral-900 overflow-hidden">
      <img
        src={coverUrl}
        alt={title}
        className="w-full h-full object-cover"
        loading="lazy"
      />
      {ceremonyMode && winner && (
        <div className="absolute inset-x-0 bottom-0 py-1 bg-amber-500 text-neutral-950 text-[10px] font-bold text-center tracking-wider uppercase flex items-center justify-center gap-1 shadow-sm">
          <Trophy className="w-3 h-3" /> {isEn ? 'TGA Winner' : 'Lauréat TGA'}
        </div>
      )}
    </div>
  );
}

export function TgaView({ onOpenGameDetail }: TgaViewProps = {}) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';

  // 1. Vue majeure TGA : 'current' (Course GOTY en cours) vs 'archives' (Archives & Panthéon)
  const [majorView, setMajorView] = useState<'current' | 'archives'>('current');

  // 2. Sous-vue pour l'édition courante : 'pretenders' (Radar) ou 'official' (Grille & Pronostics)
  const [currentSubView, setCurrentSubView] = useState<'pretenders' | 'official'>('pretenders');

  // 3. Année sélectionnée pour les archives (2025..2014)
  const [archiveYear, setArchiveYear] = useState<number>(LAST_COMPLETED_TGA_YEAR);

  // 4. Sous-vue pour les archives : 'hall-of-fame' (Panthéon) ou 'edition' (Palmarès d'une année passée)
  const [archiveSubView, setArchiveSubView] = useState<'hall-of-fame' | 'edition'>('hall-of-fame');

  // Années passées disponibles dans les archives (hors année courante)
  const PAST_TGA_YEARS = useMemo(() => {
    return AVAILABLE_TGA_YEARS.filter((yr) => isArchiveTgaYear(yr));
  }, []);

  // Dérivations réactives cohérentes pour compatibilité complète
  const selectedYear = majorView === 'current' ? CURRENT_TGA_YEAR : archiveYear;
  const activeSubView: 'pretenders' | 'official' | 'hall-of-fame' =
    majorView === 'current'
      ? currentSubView
      : archiveSubView === 'hall-of-fame'
      ? 'hall-of-fame'
      : 'official';

  const currentEdition = useMemo(() => getTgaEdition(selectedYear), [selectedYear]);
  const categories = currentEdition.categories;

  // Données réactives IndexedDB (Local-First)
  const predictions = useTgaPredictions(selectedYear);
  const userGames = useUserGames();

  // Indexation des jeux de la ludothèque par igdbId pour calcul du Delta en O(1)
  const userGamesMap = useMemo(() => {
    return new Map(userGames?.map((g) => [g.igdbId, g]) || []);
  }, [userGames]);

  // Indexation des pronostics par catégorie
  const predictionsMap = useMemo(() => {
    return new Map(predictions?.map((p) => [p.categorySlug, p]) || []);
  }, [predictions]);

  // Podium Top 3 GOTY personnel enregistré en IndexedDB pour l'année sélectionnée
  const podiumIdsForYear = useMemo<[number | null, number | null, number | null]>(() => {
    const saved = predictionsMap.get(PERSONAL_GOTY_PODIUM_SLUG)?.podiumGameIds;
    if (saved && saved.length === 3) {
      return [saved[0] ?? null, saved[1] ?? null, saved[2] ?? null];
    }
    return [null, null, null];
  }, [predictionsMap]);

  // Candidats GOTY tagués dans la ludothèque pour l'année sélectionnée (triés par rang de podium puis par note)
  const myGotyGamesForYear = useMemo(() => {
    return (userGames || [])
      .filter((g) => g.isGotyCandidate && g.releaseYear === selectedYear)
      .sort((a, b) => {
        const rankA = podiumIdsForYear.indexOf(a.igdbId);
        const rankB = podiumIdsForYear.indexOf(b.igdbId);
        if (rankA !== -1 && rankB !== -1) return rankA - rankB;
        if (rankA !== -1) return -1;
        if (rankB !== -1) return 1;
        return (b.rating || 0) - (a.rating || 0);
      });
  }, [userGames, selectedYear, podiumIdsForYear]);

  // Force le retour en haut de page à chaque changement de vue TGA ou d'édition
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [majorView, currentSubView, archiveSubView, archiveYear]);

  const [ceremonyMode, setCeremonyMode] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [shareModalInitialTab, setShareModalInitialTab] = useState<'goty' | 'predictions'>('predictions');
  const [pickerTarget, setPickerTarget] = useState<{
    categorySlug: string;
    categoryName: string;
    slotType: 'favorite' | 'prediction';
    isMostAnticipated: boolean;
  } | null>(null);
  const [customPickedGames, setCustomPickedGames] = useState<Map<number, UnifiedPretenderGame>>(
    () => new Map()
  );

  const handleOpenShareModal = (tab: 'goty' | 'predictions' = 'predictions') => {
    haptics.selection();
    setShareModalInitialTab(tab);
    setIsShareModalOpen(true);
  };

  // Filtre et tri interactifs sur la grille des Prétendants GOTY
  const [pretenderFilter, setPretenderFilter] = useState<'all' | 'in-library' | 'discover' | 'goty'>('all');
  const [pretenderSort, setPretenderSort] = useState<'critic' | 'reviews' | 'my-rating'>('critic');
  const [togglingGotyId, setTogglingGotyId] = useState<number | null>(null);

  // Bascule d'édition pour les archives
  const handleSelectArchiveYear = (yr: number) => {
    haptics.selection();
    setArchiveYear(yr);
    setArchiveSubView('edition');
    setCeremonyMode(true);
  };

  const handleSelectHallOfFame = () => {
    haptics.selection();
    setArchiveSubView('hall-of-fame');
  };

  // État du flux dynamique des Prétendants GOTY
  const [pretenders, setPretenders] = useState<NormalizedGame[]>([]);
  const [isLoadingPretenders, setIsLoadingPretenders] = useState<boolean>(false);
  const [pretendersError, setPretendersError] = useState<string | null>(null);
  const [addingWishlistId, setAddingWishlistId] = useState<number | null>(null);

  // Pool unifié de tous les jeux candidats de l'année (Ludothèque locale + Prétendants IGDB)
  const candidatePoolForYear = useMemo<UnifiedPretenderGame[]>(() => {
    const map = new Map<number, UnifiedPretenderGame>();

    // 1. Jeux de l'année présents dans la ludothèque (Candidats GOTY et mieux notés en tête)
    const libraryYearGames = (userGames || [])
      .filter((g) => g.releaseYear === selectedYear)
      .sort((a, b) => {
        if (a.isGotyCandidate && !b.isGotyCandidate) return -1;
        if (!a.isGotyCandidate && b.isGotyCandidate) return 1;
        return (b.rating || 0) - (a.rating || 0);
      });

    for (const g of libraryYearGames) {
      map.set(g.igdbId, {
        igdbId: g.igdbId,
        title: g.title,
        coverUrl: g.coverUrl,
        releaseYear: g.releaseYear,
        releaseDateUnix: g.releaseDateUnix,
        releaseDateText: g.releaseDateText,
        genres: g.genres || [],
        platforms: g.platform ? [g.platform] : [],
        criticRating: g.criticRating,
        criticRatingCount: undefined,
      });
    }

    // 2. Prétendants IGDB de l'année
    for (const p of pretenders) {
      const existing = map.get(p.igdbId);
      if (!existing) {
        map.set(p.igdbId, {
          igdbId: p.igdbId,
          title: p.title,
          coverUrl: p.coverUrl,
          releaseYear: p.releaseYear,
          releaseDateUnix: p.releaseDateUnix,
          releaseDateText: p.releaseDateText,
          genres: p.genres || [],
          platforms: p.platforms || [],
          criticRating: p.criticRating,
          criticRatingCount: p.criticRatingCount,
        });
      } else {
        if (!existing.criticRating && p.criticRating) existing.criticRating = p.criticRating;
        if (!existing.criticRatingCount && p.criticRatingCount) existing.criticRatingCount = p.criticRatingCount;
        if (existing.genres.length === 0 && p.genres) existing.genres = p.genres;
        if (existing.platforms.length === 0 && p.platforms) existing.platforms = p.platforms;
      }
    }

    return Array.from(map.values());
  }, [userGames, pretenders, selectedYear]);

  // Récupération rapide des métadonnées d'un jeu candidat à partir de son identifiant IGDB
  const getCandidateGame = (gameId?: number): UnifiedPretenderGame | undefined => {
    if (!gameId) return undefined;
    const found = candidatePoolForYear.find((g) => g.igdbId === gameId);
    if (found) return found;
    const custom = customPickedGames.get(gameId);
    if (custom) return custom;
    const local = userGamesMap.get(gameId);
    if (local) {
      return {
        igdbId: local.igdbId,
        title: local.title,
        coverUrl: local.coverUrl,
        releaseYear: local.releaseYear,
        releaseDateUnix: local.releaseDateUnix,
        releaseDateText: local.releaseDateText,
        genres: local.genres || [],
        platforms: local.platform ? [local.platform] : [],
        criticRating: local.criticRating,
        criticRatingCount: undefined,
      };
    }
    return undefined;
  };

  // Séparation du pool de candidats par provenance (Ludothèque 🎮, Wishlist 🔖, Prétendants Presse 🔥)
  const { libraryCandidateGames, wishlistCandidateGames, pretenderCandidateGames } = useMemo(() => {
    const lib: UnifiedPretenderGame[] = [];
    const wish: UnifiedPretenderGame[] = [];
    const pret: UnifiedPretenderGame[] = [];

    for (const g of candidatePoolForYear) {
      const local = userGamesMap.get(g.igdbId);
      if (local) {
        if (local.status === 'wishlist') {
          wish.push(g);
        } else {
          lib.push(g);
        }
      } else {
        pret.push(g);
      }
    }

    lib.sort((a, b) => a.title.localeCompare(b.title));
    wish.sort((a, b) => a.title.localeCompare(b.title));
    pret.sort((a, b) => (b.criticRating || 0) - (a.criticRating || 0) || a.title.localeCompare(b.title));

    return {
      libraryCandidateGames: lib,
      wishlistCandidateGames: wish,
      pretenderCandidateGames: pret,
    };
  }, [candidatePoolForYear, userGamesMap]);

  // Liste visuelle structurée pour le sélecteur de jeux (modale avec recherche & jaquettes)
  const pickerBaseCandidates = useMemo<TgaPickerCandidate[]>(() => {
    return buildPickerCandidates({
      libraryGames: libraryCandidateGames.map((g) => ({
        igdbId: g.igdbId,
        title: g.title,
        coverUrl: g.coverUrl,
        releaseYear: g.releaseYear,
        criticRating: g.criticRating,
        source: 'library',
      })),
      wishlistGames: wishlistCandidateGames.map((g) => ({
        igdbId: g.igdbId,
        title: g.title,
        coverUrl: g.coverUrl,
        releaseYear: g.releaseYear,
        criticRating: g.criticRating,
        source: 'wishlist',
      })),
      pretenderGames: pretenderCandidateGames.map((g) => ({
        igdbId: g.igdbId,
        title: g.title,
        coverUrl: g.coverUrl,
        releaseYear: g.releaseYear,
        criticRating: g.criticRating,
        source: 'pretender',
      })),
      userGamesMap,
    });
  }, [libraryCandidateGames, wishlistCandidateGames, pretenderCandidateGames, userGamesMap]);

  const pickerAnticipatedCandidates = useMemo<TgaPickerCandidate[]>(() => {
    const upcomingWishlist = (userGames || [])
      .filter((g) => g.status === 'wishlist' && (!g.releaseYear || g.releaseYear > selectedYear))
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((g) => ({
        igdbId: g.igdbId,
        title: g.title,
        coverUrl: g.coverUrl,
        releaseYear: g.releaseYear,
        criticRating: g.criticRating,
        source: 'upcoming' as const,
      }));

    return buildPickerCandidates({
      upcomingWishlistGames: upcomingWishlist,
      libraryGames: libraryCandidateGames.map((g) => ({
        igdbId: g.igdbId,
        title: g.title,
        coverUrl: g.coverUrl,
        releaseYear: g.releaseYear,
        criticRating: g.criticRating,
        source: 'library',
      })),
      wishlistGames: wishlistCandidateGames.map((g) => ({
        igdbId: g.igdbId,
        title: g.title,
        coverUrl: g.coverUrl,
        releaseYear: g.releaseYear,
        criticRating: g.criticRating,
        source: 'wishlist',
      })),
      pretenderGames: pretenderCandidateGames.map((g) => ({
        igdbId: g.igdbId,
        title: g.title,
        coverUrl: g.coverUrl,
        releaseYear: g.releaseYear,
        criticRating: g.criticRating,
        source: 'pretender',
      })),
      userGamesMap,
    });
  }, [userGames, selectedYear, libraryCandidateGames, wishlistCandidateGames, pretenderCandidateGames, userGamesMap]);

  // Mode Pronostics Anticipés : actif quand l'édition courante n'a pas encore publié ses nominations officielles
  const isEarlyPredictionMode =
    categories.length === 0 && isCurrentTgaYear(selectedYear);

  // Catégories effectives : Grille officielle si publiée, sinon les catégories phares récurrentes (mode Option B Double Slot)
  const effectiveCategories = useMemo<CategoryItem[]>(() => {
    if (categories.length > 0) {
      return categories;
    }

    if (!isCurrentTgaYear(selectedYear)) return [];

    return CORE_RECURRING_TGA_CATEGORIES.map((tpl) => ({
      slug: tpl.slug,
      name: tpl.name,
      description: tpl.description,
      nominees: [],
    }));
  }, [categories, selectedYear]);

  // Le mode Cérémonie / évaluation de score ne s'active que si des lauréats officiels existent réellement
  const hasAnyOfficialWinner = useMemo(
    () => effectiveCategories.some((c) => c.nominees.some((n) => n.winner)),
    [effectiveCategories]
  );
  const effectiveCeremonyMode = ceremonyMode && hasAnyOfficialWinner;

  // Ensemble des igdbId nommés dans la grille active
  const officialNomineeIgdbIds = useMemo(() => {
    const set = new Set<number>();
    for (const cat of effectiveCategories) {
      for (const nom of cat.nominees) {
        set.add(nom.igdbId);
      }
    }
    return set;
  }, [effectiveCategories]);

  // Jeux du joueur tagués GOTY qui n'ont pas été nommés par l'académie ("Les Oubliés des TGA")
  const snubbedGames = useMemo(() => {
    if (effectiveCategories.length === 0 || isEarlyPredictionMode) return [];
    return myGotyGamesForYear.filter((g) => !officialNomineeIgdbIds.has(g.igdbId));
  }, [myGotyGamesForYear, officialNomineeIgdbIds, effectiveCategories, isEarlyPredictionMode]);

  // Références DOM pour export d'images HD
  const hallOfFameExportRef = useRef<HTMLDivElement>(null);
  const pretendersExportRef = useRef<HTMLDivElement>(null);

  // Tous les vainqueurs GOTY depuis la création de l'événement en 2014 (Hall of Fame)
  const hallOfFameWinners = useMemo(() => {
    const list: Array<{ year: number; winner: NomineeItem; category: CategoryItem }> = [];
    for (const yr of AVAILABLE_TGA_YEARS) {
      if (yr === CURRENT_TGA_YEAR) continue;
      const ed = TGA_EDITIONS[yr];
      if (!ed || !ed.categories) continue;
      const gotyCat = ed.categories.find((c) => c.slug === 'game-of-the-year');
      if (!gotyCat) continue;
      const win = gotyCat.nominees.find((n) => n.winner);
      if (win) {
        list.push({ year: yr, winner: win, category: gotyCat });
      }
    }
    return list.sort((a, b) => b.year - a.year);
  }, []);

  // Chargement du flux des Prétendants GOTY via le proxy IGDB
  useEffect(() => {
    let isCancelled = false;

    async function fetchPretenders() {
      // Les Prétendants GOTY sont exclusifs à l'édition courante en cours
      if (!isCurrentTgaYear(selectedYear)) {
        setPretenders([]);
        return;
      }

      setIsLoadingPretenders(true);
      setPretendersError(null);
      try {
        const res = await getGotyPretenders({ year: selectedYear, limit: 36 });
        if (isCancelled) return;

        if (res.error) {
          setPretendersError(res.error);
        } else {
          setPretenders(res.games);
        }
      } catch (err) {
        if (!isCancelled) {
          setPretendersError(err instanceof Error ? err.message : 'Erreur de connexion');
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingPretenders(false);
        }
      }
    }

    fetchPretenders();
    return () => {
      isCancelled = true;
    };
  }, [selectedYear]);

  // Bascule du tag "Candidat GOTY" dans la ludothèque locale
  const handleToggleLibraryGotyCandidate = async (localGame: UserGame) => {
    if (!localGame.id) return;
    try {
      const nextValue = !localGame.isGotyCandidate;
      await updateGame(localGame.id, { isGotyCandidate: nextValue });
      haptics.success();
    } catch (err) {
      console.error('Erreur bascule candidat GOTY:', err);
    }
  };

  // Bascule directe en 1 clic d'un Prétendant GOTY (ajoute à la ludothèque s'il n'y est pas encore)
  const handleTogglePretenderGoty = async (game: UnifiedPretenderGame) => {
    const existing = userGamesMap.get(game.igdbId);
    if (existing) {
      await handleToggleLibraryGotyCandidate(existing);
      return;
    }

    setTogglingGotyId(game.igdbId);
    try {
      await addGame({
        igdbId: game.igdbId,
        title: game.title,
        coverUrl: game.coverUrl,
        summary: game.summary,
        developers: game.developers,
        publishers: game.publishers,
        releaseYear: game.releaseYear,
        releaseDateUnix: game.releaseDateUnix,
        releaseDateText: game.releaseDateText,
        status: 'backlog',
        rating: 0,
        criticRating: game.criticRating,
        platform: game.platforms[0] || 'PC',
        hoursPlayed: 0,
        genres: game.genres,
        isGotyCandidate: true,
      });
      haptics.vote();
    } catch (err) {
      console.error('Erreur ajout Candidat GOTY:', err);
    } finally {
      setTogglingGotyId(null);
    }
  };

  // Vote dans la grille officielle
  const handleVoteOfficial = async (
    categorySlug: string,
    type: 'favorite' | 'prediction',
    gameId: number
  ) => {
    const current = predictionsMap.get(categorySlug);
    const newFavorite =
      type === 'favorite'
        ? current?.favoriteGameId === gameId
          ? undefined
          : gameId
        : current?.favoriteGameId;

    const newPredicted =
      type === 'prediction'
        ? current?.predictedGameId === gameId
          ? undefined
          : gameId
        : current?.predictedGameId;

    await saveTgaPrediction({
      categorySlug,
      year: selectedYear,
      favoriteGameId: newFavorite,
      predictedGameId: newPredicted,
    });

    haptics.vote();
  };

  // Ajout rapide en Wishlist depuis le radar des prétendants
  const handleAddPretenderToWishlist = async (game: UnifiedPretenderGame) => {
    setAddingWishlistId(game.igdbId);
    try {
      await addGame({
        igdbId: game.igdbId,
        title: game.title,
        coverUrl: game.coverUrl,
        summary: game.summary,
        developers: game.developers,
        publishers: game.publishers,
        releaseYear: game.releaseYear,
        releaseDateUnix: game.releaseDateUnix,
        releaseDateText: game.releaseDateText,
        status: 'wishlist',
        rating: 0,
        criticRating: game.criticRating,
        platform: game.platforms[0] || 'PC',
        hoursPlayed: 0,
        genres: game.genres,
        isGotyCandidate: false,
      });
      haptics.success();
    } catch (err) {
      console.error('Erreur ajout Wishlist:', err);
    } finally {
      setAddingWishlistId(null);
    }
  };

  // Ajout rapide d'un jeu nommé dans la ludothèque personnelle (pour consultation d'archives)
  const [addingNomineeId, setAddingNomineeId] = useState<number | null>(null);
  const handleAddNomineeToLibrary = async (nominee: {
    igdbId: number;
    title: string;
    coverUrl: string;
    releaseYear: number;
  }) => {
    setAddingNomineeId(nominee.igdbId);
    try {
      await addGame({
        igdbId: nominee.igdbId,
        title: nominee.title,
        coverUrl: nominee.coverUrl,
        releaseYear: nominee.releaseYear,
        releaseDateUnix: Math.floor(new Date(`${nominee.releaseYear}-01-01`).getTime() / 1000),
        status: 'backlog',
        rating: 0,
        platform: 'PC',
        hoursPlayed: 0,
        genres: [],
        isGotyCandidate: false,
      });
      haptics.success();
    } catch (err) {
      console.error('Erreur ajout ludothèque:', err);
    } finally {
      setAddingNomineeId(null);
    }
  };

  // Calcul du score en mode cérémonie (officiel ou simulé) et du nombre de catégories votées
  let correctCount = 0;
  let totalEvaluated = 0;
  let votedCategoriesCount = 0;

  for (const cat of effectiveCategories) {
    const winner = cat.nominees.find((n) => n.winner);
    const pred = predictionsMap.get(cat.slug);
    if (pred?.predictedGameId || pred?.favoriteGameId) {
      votedCategoriesCount++;
    }
    if (winner && pred?.predictedGameId) {
      totalEvaluated++;
      if (pred.predictedGameId === winner.igdbId) {
        correctCount++;
      }
    }
  }

  const accuracyPct =
    totalEvaluated > 0 ? Math.round((correctCount / totalEvaluated) * 100) : 0;

  // Export d'image HD Retina vers un élément cible (Hall of Fame)
  const handleExportTarget = async (targetElement: HTMLElement, fileName: string) => {
    setIsExporting(true);
    try {
      const dataUrl = await captureElementToPng(targetElement, {
        fileName,
        pixelRatio: 2,
      });
      downloadDataUrl(dataUrl, `${fileName}.png`);
      haptics.success();
      toast.success(
        isEn ? 'Hall of Fame HD image downloaded!' : 'Image HD du Hall of Fame téléchargée !'
      );
    } catch (err) {
      console.error('Erreur export TGA:', err);
      haptics.warning();
      toast.error(
        isEn ? 'Unable to generate HD image' : 'Impossible de générer l’image HD'
      );
    } finally {
      setIsExporting(false);
    }
  };

  // Partage natif mobile / copie presse-papier depuis un élément cible (Hall of Fame)
  const handleCopyClipboardTarget = async (targetElement: HTMLElement, fileName: string) => {
    setIsExporting(true);
    try {
      const dataUrl = await captureElementToPng(targetElement, { pixelRatio: 2 });
      const outcome = await shareOrCopyImage(
        dataUrl,
        fileName,
        'StageCleared • Hall of Fame GOTY'
      );
      if (outcome === 'cancelled') return;

      haptics.success();
      if (outcome === 'shared') {
        setCopyFeedback(isEn ? 'Shared!' : 'Partagé !');
      } else if (outcome === 'copied') {
        setCopyFeedback(
          isEn ? 'Image copied to clipboard!' : 'Image copiée dans le presse-papier !'
        );
      } else {
        setCopyFeedback(isEn ? 'Downloaded as PNG!' : 'Téléchargé en PNG !');
      }
      setTimeout(() => setCopyFeedback(null), 3000);
    } catch (err) {
      console.error('Erreur partage/copie TGA:', err);
      haptics.warning();
      toast.error(
        isEn ? 'Unable to share image on this device' : 'Impossible de partager l’image sur cet appareil'
      );
    } finally {
      setIsExporting(false);
    }
  };

  // Export selon l'onglet actif
  const handleExportPng = async () => {
    if (activeSubView === 'hall-of-fame') {
      if (!hallOfFameExportRef.current) return;
      await handleExportTarget(hallOfFameExportRef.current, 'stagecleared-tga-hall-of-fame-goty');
      return;
    }
    handleOpenShareModal(activeSubView === 'official' ? 'predictions' : 'goty');
  };

  // Copie selon l'onglet actif
  const handleCopyClipboard = async () => {
    if (activeSubView === 'hall-of-fame') {
      if (!hallOfFameExportRef.current) return;
      await handleCopyClipboardTarget(hallOfFameExportRef.current, 'stagecleared-tga-hall-of-fame-goty');
      return;
    }
    handleOpenShareModal(activeSubView === 'official' ? 'predictions' : 'goty');
  };

  // Compteurs par filtre sur la liste unifiée des Prétendants GOTY et jeux de l'année
  const pretenderCounts = useMemo(() => {
    let inLibrary = 0;
    let discover = 0;
    let goty = 0;
    for (const g of candidatePoolForYear) {
      const local = userGamesMap.get(g.igdbId);
      if (local) {
        if (local.status !== 'wishlist') {
          inLibrary++;
        }
        if (local.isGotyCandidate) goty++;
      } else {
        discover++;
      }
    }
    return {
      all: candidatePoolForYear.length,
      inLibrary,
      discover,
      goty,
    };
  }, [candidatePoolForYear, userGamesMap]);

  // Liste filtrée et triée des Prétendants GOTY
  const displayedPretenders = useMemo(() => {
    const filtered = candidatePoolForYear.filter((g) => {
      const local = userGamesMap.get(g.igdbId);
      if (pretenderFilter === 'in-library') return Boolean(local && local.status !== 'wishlist');
      if (pretenderFilter === 'discover') return !local;
      if (pretenderFilter === 'goty') return local?.isGotyCandidate === true;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (pretenderSort === 'reviews') {
        const revDiff = (b.criticRatingCount || 0) - (a.criticRatingCount || 0);
        if (revDiff !== 0) return revDiff;
        return (b.criticRating || 0) - (a.criticRating || 0);
      }
      if (pretenderSort === 'my-rating') {
        const localA = userGamesMap.get(a.igdbId);
        const localB = userGamesMap.get(b.igdbId);
        const ratingA = localA?.rating && localA.rating > 0 ? localA.rating : 0;
        const ratingB = localB?.rating && localB.rating > 0 ? localB.rating : 0;
        if (ratingB !== ratingA) return ratingB - ratingA;
        // Priorité aux jeux en ludothèque (hors wishlist)
        const inLibA = localA && localA.status !== 'wishlist' ? 1 : 0;
        const inLibB = localB && localB.status !== 'wishlist' ? 1 : 0;
        if (inLibB !== inLibA) return inLibB - inLibA;
        // Départage par note presse
        return (b.criticRating || 0) - (a.criticRating || 0);
      }
      // Par défaut ('critic') : Note Presse IGDB décroissante
      const criticDiff = (b.criticRating || 0) - (a.criticRating || 0);
      if (criticDiff !== 0) return criticDiff;
      const revDiff = (b.criticRatingCount || 0) - (a.criticRatingCount || 0);
      if (revDiff !== 0) return revDiff;
      return a.title.localeCompare(b.title);
    });
  }, [candidatePoolForYear, userGamesMap, pretenderFilter, pretenderSort]);

  // Libellé court du statut dans la ludothèque
  const getShortStatusLabel = (status: UserGame['status']) => {
    switch (status) {
      case 'playing':
        return isEn ? 'Playing' : 'En cours';
      case 'completed':
        return isEn ? 'Completed' : 'Terminé';
      case 'mastered':
        return '100%';
      case 'backlog':
        return 'Backlog';
      case 'wishlist':
        return 'Wishlist';
      case 'dropped':
        return isEn ? 'Dropped' : 'Abandonné';
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* ======================================================== */}
      {/* 1. SÉLECTEUR MAJEUR NIVEAU 1 : COURSE 2026 vs ARCHIVES   */}
      {/* ======================================================== */}
      <div className="flex items-center gap-2 p-1.5 rounded-3xl bg-muted/70 border border-border/80 shadow-xs">
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            setMajorView('current');
          }}
          className={`flex-1 min-h-[46px] sm:min-h-[42px] py-2 px-3 sm:px-4 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 ${
            majorView === 'current'
              ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-500/25 ring-1 ring-amber-400 font-extrabold'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
          }`}
        >
          <Trophy className="w-4 h-4" />
          <span>{isEn ? `The Game Awards ${CURRENT_TGA_YEAR}` : `Course GOTY ${CURRENT_TGA_YEAR}`}</span>
          <span
            className={`hidden sm:inline-block px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
              majorView === 'current'
                ? 'bg-neutral-950/20 text-neutral-950 dark:text-neutral-900'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            {isEn ? 'Live' : 'En cours'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            haptics.selection();
            setMajorView('archives');
          }}
          className={`flex-1 min-h-[46px] sm:min-h-[42px] py-2 px-3 sm:px-4 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 ${
            majorView === 'archives'
              ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-500/25 ring-1 ring-amber-400 font-extrabold'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
          }`}
        >
          <History className="w-4 h-4" />
          <span>{isEn ? 'Archives & Hall of Fame' : 'Archives & Panthéon'}</span>
          <span
            className={`hidden sm:inline-block px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
              majorView === 'archives'
                ? 'bg-neutral-950/20 text-neutral-950 dark:text-neutral-900'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            2014 - {LAST_COMPLETED_TGA_YEAR}
          </span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* 2. MODE ÉDITION COURANTE (2026) : QG INTERACTIF & LIVE    */}
      {/* ======================================================== */}
      {majorView === 'current' && (
        <div className="space-y-4">
          <div className="p-4 sm:p-6 rounded-3xl bg-card border border-border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Trophy className="w-6 h-6 text-amber-500" />
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  The Game Awards {CURRENT_TGA_YEAR}
                </h2>
                <Badge
                  variant="outline"
                  className="text-xs border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold"
                >
                  {isEn ? 'Race to GOTY' : 'Course au GOTY'}
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
                {currentSubView === 'pretenders'
                  ? t.tga.pretendersSubtitle
                  : isEarlyPredictionMode
                  ? isEn
                    ? `Vote on the ${effectiveCategories.length} recurring flagship categories (Heart and Bet picks).`
                    : `Votez sur les ${effectiveCategories.length} grandes catégories récurrentes (choix Cœur et Pari).`
                  : isEn
                  ? `Vote on all ${effectiveCategories.length} official categories (Heart ❤️ and Bet 🏆).`
                  : `Votez sur les ${effectiveCategories.length} catégories officielles (choix Cœur ❤️ et Pari 🏆).`}
              </p>
            </div>
          </div>

          {/* Navigation des 2 sous-onglets de l'année courante : Prétendants vs Pronostics */}
          <nav
            aria-label="Navigation The Game Awards 2026"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth py-1"
          >
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setCurrentSubView('pretenders');
              }}
              className={`group min-h-[44px] sm:min-h-[38px] h-11 sm:h-9.5 px-4 rounded-2xl sm:rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer active:scale-95 ${
                currentSubView === 'pretenders'
                  ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-500/25 ring-1 ring-amber-400 font-extrabold'
                  : 'border border-border bg-card dark:bg-neutral-900/60 text-muted-foreground hover:text-amber-500 hover:border-amber-500/40 hover:bg-amber-500/10 dark:hover:bg-amber-500/15 shadow-xs'
              }`}
            >
              <Sparkles className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
              <span>{t.tga.tabPretenders}</span>
              {pretenders.length > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                    currentSubView === 'pretenders'
                      ? 'bg-neutral-950/20 text-neutral-950'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {pretenders.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setCurrentSubView('official');
              }}
              className={`group min-h-[44px] sm:min-h-[38px] h-11 sm:h-9.5 px-4 rounded-2xl sm:rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer active:scale-95 ${
                currentSubView === 'official'
                  ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-500/25 ring-1 ring-amber-400 font-extrabold'
                  : 'border border-border bg-card dark:bg-neutral-900/60 text-muted-foreground hover:text-amber-500 hover:border-amber-500/40 hover:bg-amber-500/10 dark:hover:bg-amber-500/15 shadow-xs'
              }`}
            >
              <Trophy className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
              <span>{t.tga.tabOfficialGrid}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                  currentSubView === 'official'
                    ? 'bg-neutral-950/20 text-neutral-950'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {votedCategoriesCount}/{effectiveCategories.length}
              </span>
            </button>
          </nav>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. MODE ARCHIVES & PANTHÉON (2014 - 2025)                */}
      {/* ======================================================== */}
      {majorView === 'archives' && (
        <div className="p-4 sm:p-6 rounded-3xl bg-card border border-border shadow-sm space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <History className="w-6 h-6 text-amber-500" />
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                {archiveSubView === 'hall-of-fame'
                  ? `${t.tga.title} • Hall of Fame GOTY`
                  : `${t.tga.title} ${archiveYear}`}
              </h2>
              <Badge
                variant="outline"
                className="text-xs border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold"
              >
                {archiveSubView === 'hall-of-fame'
                  ? `2014 - ${LAST_COMPLETED_TGA_YEAR}`
                  : (isEn ? 'Official Archive' : 'Palmarès Officiel')}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
              {archiveSubView === 'hall-of-fame'
                ? t.tga.hallOfFameSubtitle
                : isEn
                ? `Official ceremony results and Academy winners for the ${archiveYear} edition.`
                : `Palmarès officiel de la cérémonie et lauréats de l'académie pour l'édition ${archiveYear}.`}
            </p>
          </div>

          {/* Ligne de contrôle des Archives : Hall of Fame GOTY au-dessus, puis bandeau des années passées */}
          <div className="pt-2.5 border-t border-border/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Button
                size="sm"
                variant={archiveSubView === 'hall-of-fame' ? 'default' : 'outline'}
                onClick={handleSelectHallOfFame}
                className={`group h-9 text-xs rounded-xl flex items-center gap-2 transition-all shrink-0 cursor-pointer active:scale-95 ${
                  archiveSubView === 'hall-of-fame'
                    ? 'bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold shadow-md shadow-amber-500/20 ring-1 ring-amber-400'
                    : 'border-amber-500/40 bg-card text-foreground hover:bg-amber-500/10 font-semibold'
                }`}
              >
                <Crown className="w-4 h-4 text-amber-500 fill-amber-500 transition-transform duration-200 group-hover:scale-110" />
                <span>Hall of Fame GOTY</span>
                <span
                  className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono font-bold ${
                    archiveSubView === 'hall-of-fame'
                      ? 'bg-neutral-950/20 text-neutral-950'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {hallOfFameWinners.length}
                </span>
              </Button>
            </div>

            {/* Bandeau scrollable des éditions annuelles passées */}
            <div className="flex items-center gap-1.5 bg-muted/50 p-1.5 rounded-2xl border border-border/70 overflow-x-auto no-scrollbar max-w-full">
              <div className="flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-bold text-muted-foreground shrink-0 border-r border-border/80 pr-3">
                <History className="w-3.5 h-3.5 text-amber-500" />
                <span className="hidden sm:inline">{t.tga.editionSelector}</span>
              </div>
              <div className="flex items-center gap-1">
                {PAST_TGA_YEARS.map((yr) => {
                  const isSelected = archiveYear === yr && archiveSubView === 'edition';
                  return (
                    <button
                      key={yr}
                      onClick={() => handleSelectArchiveYear(yr)}
                      className={`px-2.5 sm:px-3 py-1 rounded-xl text-xs transition-all shrink-0 flex items-center gap-1 cursor-pointer active:scale-95 ${
                        isSelected
                          ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-500/20 font-extrabold'
                          : 'text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 font-medium'
                      }`}
                    >
                      <span>{yr}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {copyFeedback && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium text-center animate-in fade-in duration-200">
          ✨ {copyFeedback}
        </div>
      )}

      {/* ======================================================== */}
      {/* VUE 1 : RADAR DES PRÉTENDANTS GOTY (Janvier - Novembre) */}
      {/* ======================================================== */}
      {activeSubView === 'pretenders' && (
        <div className="space-y-6">
          {/* Zone capturable pour export image HD des Prétendants */}
          <div
            ref={pretendersExportRef}
            className="space-y-5 p-4 sm:p-6 rounded-3xl bg-card border border-border shadow-sm dark:bg-neutral-950/90 dark:border-neutral-800/80"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border dark:border-neutral-800/80 pb-4">
              <div>
                <h3 className="text-lg font-bold text-foreground tracking-tight flex items-center gap-2">
                  <Flame className="w-5 h-5 text-amber-500" />
                  {isEn
                    ? `GOTY Contenders Radar ${selectedYear}`
                    : `Radar des Prétendants GOTY ${selectedYear}`}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {isEn
                    ? 'Main releases of the year, verified press ratings, and your library favorites.'
                    : 'Sorties majeures de l’année, consensus critique presse et sélection de vos favoris.'}
                </p>
              </div>

              <Badge
                variant="outline"
                className="text-xs border-border bg-muted/40 font-mono self-start sm:self-auto"
              >
                {displayedPretenders.length} / {candidatePoolForYear.length} {isEn ? 'pretenders' : 'prétendants'}
              </Badge>
            </div>

            {/* Barre de filtres et de tri rapide (ignorée à l'export PNG) */}
            {!isLoadingPretenders && !pretendersError && candidatePoolForYear.length > 0 && (
              <div
                data-export-ignore="true"
                className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pb-1"
              >
                {/* Pilules de filtrage */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  {(
                    [
                      {
                        id: 'all',
                        label: isEn ? 'All' : 'Tous',
                        count: pretenderCounts.all,
                      },
                      {
                        id: 'in-library',
                        label: isEn ? 'In Library' : 'Dans ma ludothèque',
                        count: pretenderCounts.inLibrary,
                      },
                      {
                        id: 'discover',
                        label: isEn ? 'To Discover' : 'À découvrir',
                        count: pretenderCounts.discover,
                      },
                      {
                        id: 'goty',
                        label: isEn ? 'My GOTY Picks' : 'Mes Candidats GOTY',
                        count: pretenderCounts.goty,
                      },
                    ] as const
                  ).map((tab) => {
                    const active = pretenderFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => {
                          setPretenderFilter(tab.id);
                        }}
                        className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 border ${
                          active
                            ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-xs font-bold'
                            : 'bg-muted/50 text-muted-foreground border-border/70 hover:text-foreground hover:bg-muted'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono ${
                            active
                              ? 'bg-neutral-950/20 text-neutral-950 font-bold'
                              : 'bg-background/80 text-muted-foreground'
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Sélecteur de tri */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 w-full md:w-auto">
                  <div className="flex items-center gap-1.5">
                    <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="text-[11px] text-muted-foreground font-medium">
                      {isEn ? 'Sort:' : 'Tri :'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 bg-muted/50 p-1 rounded-xl border border-border/70 w-full sm:w-auto">
                    {(
                      [
                        { id: 'critic', label: isEn ? 'Critic Score' : 'Note Presse' },
                        { id: 'reviews', label: isEn ? 'Most Reviewed' : 'Popularité' },
                        { id: 'my-rating', label: isEn ? 'My Rating' : 'Ma Note' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setPretenderSort(s.id);
                        }}
                        className={`px-2 py-1.5 sm:px-2.5 sm:py-0.5 rounded-lg text-[11px] font-semibold transition-all text-center truncate cursor-pointer ${
                          pretenderSort === s.id
                            ? 'bg-card text-foreground shadow-xs font-bold'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* État de chargement */}
            {isLoadingPretenders && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} className="rounded-2xl border border-border bg-card p-2 space-y-2">
                    <Skeleton className="aspect-[3/4] w-full rounded-xl" />
                    <Skeleton className="h-3 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                ))}
              </div>
            )}

            {/* État d'erreur */}
            {!isLoadingPretenders && pretendersError && (
              <div className="p-8 rounded-2xl border border-dashed border-rose-500/30 bg-rose-500/5 text-center space-y-2">
                <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
                <p className="text-sm font-semibold text-foreground">{pretendersError}</p>
                <p className="text-xs text-muted-foreground">
                  {isEn
                    ? 'Check your network connection or serverless proxy settings.'
                    : 'Vérifiez la connexion réseau ou la configuration du proxy IGDB.'}
                </p>
              </div>
            )}

            {/* Liste vide */}
            {!isLoadingPretenders && !pretendersError && displayedPretenders.length === 0 && (
              <div className="p-10 text-center text-muted-foreground text-sm space-y-2">
                <Trophy className="w-10 h-10 text-muted-foreground/40 mx-auto" />
                <p className="font-semibold text-foreground">
                  {pretenders.length === 0
                    ? t.tga.pretendersEmpty
                    : isEn
                    ? 'No contender matches this filter.'
                    : 'Aucun prétendant ne correspond à ce filtre.'}
                </p>
              </div>
            )}

            {/* Grille des Prétendants */}
            {!isLoadingPretenders && !pretendersError && displayedPretenders.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
                {displayedPretenders.map((game) => {
                  const localUserGame = userGamesMap.get(game.igdbId);
                  const podiumRank = podiumIdsForYear.indexOf(game.igdbId);
                  const isAddingWishlist = addingWishlistId === game.igdbId;
                  const isTogglingGoty = togglingGotyId === game.igdbId;
                  const isLibraryGoty = localUserGame?.isGotyCandidate === true;

                  // Calcul du Delta critique personnel si le jeu est noté par l'utilisateur
                  const deltaInfo =
                    localUserGame && localUserGame.rating > 0 && game.criticRating
                      ? calculateCriticDelta(localUserGame.rating, game.criticRating, resolvedLanguage)
                      : null;

                  const criticTier = game.criticRating
                    ? getRatingTier(game.criticRating, resolvedLanguage)
                    : null;

                  return (
                    <div
                      key={game.igdbId}
                      className={`group relative flex flex-col rounded-2xl border overflow-hidden transition-all shadow-xs ${
                        podiumRank === 0
                          ? 'border-amber-500/90 bg-amber-500/10 shadow-md shadow-amber-500/10 ring-1 ring-amber-500/40'
                          : isLibraryGoty
                          ? 'border-amber-500/70 bg-amber-500/5 shadow-sm'
                          : 'border-border bg-card dark:border-neutral-800/80 dark:bg-neutral-900/40 hover:border-amber-500/50'
                      }`}
                    >
                      {/* Jaquette du jeu */}
                      <div
                        className="relative aspect-[3/4] w-full bg-muted dark:bg-neutral-900 overflow-hidden cursor-pointer"
                        onClick={() => onOpenGameDetail?.(game.igdbId)}
                      >
                        <img
                          src={game.coverUrl}
                          alt={game.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                        />

                        {/* Note Presse IGDB */}
                        {game.criticRating && (
                          <div className="absolute top-1.5 right-1.5 pointer-events-none">
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border backdrop-blur-md shadow-sm ${
                                criticTier?.badgeClass || 'bg-amber-500/90 text-neutral-950'
                              }`}
                            >
                              {game.criticRating}
                            </span>
                          </div>
                        )}

                        {/* Badges Podium / Candidat GOTY sur la jaquette */}
                        <div className="absolute top-1.5 left-1.5 flex flex-col gap-1 pointer-events-none">
                          {podiumRank !== -1 ? (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-neutral-950 shadow-md flex items-center gap-1 text-[10px] font-extrabold">
                              {podiumRank === 0 ? '🥇 #1' : podiumRank === 1 ? '🥈 #2' : '🥉 #3'}
                            </span>
                          ) : isLibraryGoty ? (
                            <span className="p-1 rounded-md bg-amber-500 text-neutral-950 shadow-md flex items-center gap-1 text-[10px] font-bold">
                              <Trophy className="w-3 h-3" />
                              <span className="hidden sm:inline">GOTY</span>
                            </span>
                          ) : null}
                        </div>

                        {/* Nombre de tests presse en bas de l'image */}
                        {game.criticRatingCount && (
                          <div className="absolute inset-x-0 bottom-0 py-0.5 bg-neutral-950/75 backdrop-blur-xs text-[9px] text-neutral-300 text-center font-mono">
                            {t.tga.pressReviewsCount(game.criticRatingCount)}
                          </div>
                        )}
                      </div>

                      {/* Informations et Métadonnées */}
                      <div className="p-2.5 flex-1 flex flex-col justify-between space-y-2">
                        <div>
                          <h4
                            className="font-bold text-xs text-foreground line-clamp-1 group-hover:text-amber-500 transition-colors cursor-pointer"
                            title={game.title}
                            onClick={() => onOpenGameDetail?.(game.igdbId)}
                          >
                            {game.title}
                          </h4>
                          <div className="flex items-center justify-between gap-1 text-[10px] text-muted-foreground">
                            <span className="font-mono">{game.releaseYear}</span>
                            {game.genres?.[0] && (
                              <span className="truncate text-[9px] opacity-80">{game.genres[0]}</span>
                            )}
                          </div>

                          {/* Statut ou Note dans la collection locale */}
                          <div className="mt-1.5 pt-1.5 border-t border-border/60 flex items-center justify-between text-[10px]">
                            {localUserGame ? (
                              <div className="flex items-center gap-1 flex-wrap">
                                {localUserGame.rating > 0 ? (
                                  <span className="font-bold text-foreground font-mono">
                                    ★ {localUserGame.rating}
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.2 rounded bg-muted text-foreground font-medium text-[9px]">
                                    {getShortStatusLabel(localUserGame.status)}
                                  </span>
                                )}

                                {deltaInfo && (
                                  <span
                                    className={`px-1 py-0.2 rounded border font-mono font-bold text-[9px] ${deltaInfo.badgeClass}`}
                                    title={deltaInfo.description}
                                  >
                                    {deltaInfo.formattedDelta}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground text-[9px]">
                                {isEn ? 'Not in library' : 'Hors ludothèque'}
                              </span>
                            )}

                            {onOpenGameDetail && (
                              <button
                                type="button"
                                onClick={() => onOpenGameDetail(game.igdbId)}
                                aria-label={isEn ? 'View Game Sheet' : 'Accéder à la fiche'}
                                className="min-w-[28px] min-h-[28px] -mr-1.5 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                                title={isEn ? 'View Game Sheet' : 'Accéder à la fiche'}
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Boutons d'Action Unifiés (Candidat GOTY en 1 clic + Wishlist) */}
                        <div className="pt-2 border-t border-border/70 flex items-center gap-1" data-export-ignore="true">
                          <button
                            type="button"
                            onClick={() => handleTogglePretenderGoty(game)}
                            disabled={isTogglingGoty}
                            className={`flex-1 min-h-[34px] sm:min-h-0 py-1.5 sm:py-1 px-1.5 rounded-lg text-[11px] sm:text-[10px] font-semibold flex items-center justify-center gap-1 transition-all ${
                              isLibraryGoty
                                ? 'bg-amber-500 text-neutral-950 font-bold shadow-xs'
                                : 'bg-muted text-muted-foreground hover:text-amber-500 hover:bg-muted/80'
                            }`}
                            title={isLibraryGoty ? t.tga.removeFromGotyTop : t.tga.addToGotyTop}
                          >
                            {isTogglingGoty ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Trophy className={`w-3 h-3 ${isLibraryGoty ? 'fill-current' : ''}`} />
                            )}
                            <span>{isLibraryGoty ? 'GOTY ✓' : (isEn ? '+ GOTY' : '+ GOTY')}</span>
                          </button>

                          {!localUserGame && (
                            <button
                              type="button"
                              onClick={() => handleAddPretenderToWishlist(game)}
                              disabled={isAddingWishlist}
                              className="min-h-[34px] sm:min-h-0 px-2 py-1.5 sm:py-1 rounded-lg text-[11px] sm:text-[10px] font-semibold bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80 flex items-center justify-center gap-0.5 transition-all"
                              title={t.tga.addQuick}
                            >
                              {isAddingWishlist ? (
                                <Loader2 className="w-3 h-3 animate-spin text-brand" />
                              ) : (
                                <Plus className="w-3 h-3" />
                              )}
                              <span className="text-[10px] sm:text-[9px]">Wishlist</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Filigrane d'exportation */}
            <div className="pt-4 border-t border-border dark:border-neutral-900 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {isEn
                  ? `GOTY Pretenders Radar ${selectedYear} • Generated on stagecleared.arkhworks.com`
                  : `Radar des Prétendants GOTY ${selectedYear} • Généré sur stagecleared.arkhworks.com`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VUE : GRILLE OFFICIELLE & ARCHIVES (2026, 2025, 2024...)  */}
      {/* ======================================================== */}
      {activeSubView === 'official' && (
        <div className="space-y-6">
          {/* Bandeau Mode Pronostics Anticipés (Catégories Permanentes) & Simulation Cérémonie */}
          {isCurrentTgaYear(selectedYear) && (
            <div className="p-4 sm:p-5 rounded-3xl bg-linear-to-r from-amber-500/10 via-card to-card border border-amber-500/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm sm:text-base font-bold text-foreground">
                    {isEarlyPredictionMode
                      ? isEn
                        ? `Early Predictions • ${effectiveCategories.length} Recurring Flagship Categories (${selectedYear})`
                        : `Pronostics Anticipés • ${effectiveCategories.length} Grandes Catégories Permanentes (${selectedYear})`
                      : isEn
                      ? `Official Nominations Grid (${selectedYear})`
                      : `Grille Officielle des Nominés (${selectedYear})`}
                  </h3>
                  <Badge
                    variant="outline"
                    className="text-[10px] border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono font-bold"
                  >
                    {votedCategoriesCount} / {effectiveCategories.length}{' '}
                    {isEn ? 'categories voted' : 'catégories votées'}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground max-w-2xl">
                  {isEarlyPredictionMode
                    ? isEn
                      ? `Lock in your Heart ❤️ and Bet 🏆 picks now on the ${effectiveCategories.length} recurring categories. Your choices are saved for automatic reconciliation once official nominees and winners drop.`
                      : `Votez dès maintenant (Cœur ❤️ et Pari 🏆) sur les ${effectiveCategories.length} grandes catégories récurrentes : le rapprochement se fera automatiquement à la publication des nominés et résultats officiels.`
                    : !hasAnyOfficialWinner
                    ? isEn
                      ? 'Official nominees are live! Pick your personal Heart ❤️ favorite and your 🏆 Jury Bet in each category before the ceremony results are announced.'
                      : 'Les nominés officiels sont disponibles ! Choisissez votre ❤️ Coup de Cœur et votre 🏆 Pari gagnant dans chaque catégorie en attendant les résultats de la cérémonie.'
                    : isEn
                    ? 'Ceremony winners are live! Your predictions are compared automatically against the official Academy results.'
                    : 'Les résultats officiels sont publiés ! Vos pronostics sont comparés automatiquement au palmarès de l’académie.'}
                </p>
                {!isEarlyPredictionMode && (
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-3 h-3 text-rose-500 fill-current" />
                      <span>{isEn ? 'Heart = Your personal favorite' : 'Cœur = Votre préférence'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Trophy className="w-3 h-3 text-amber-500 fill-current" />
                      <span>{isEn ? 'Bet = Your predicted winner' : 'Pari = Votre pronostic gagnant'}</span>
                    </span>
                  </div>
                )}
              </div>

              <Button
                size="sm"
                onClick={() => handleOpenShareModal('predictions')}
                className="w-full md:w-auto h-10 md:h-8 text-xs rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold flex items-center justify-center gap-1.5 shadow-sm shrink-0 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'Export Predictions' : 'Exporter mes Pronostics'}</span>
              </Button>
            </div>
          )}

          {/* Bannière récapitulative Mode Cérémonie (taux de réussite et score) */}
          {isCurrentTgaYear(selectedYear) && effectiveCategories.length > 0 && effectiveCeremonyMode && totalEvaluated > 0 && (
            <div className="p-5 rounded-2xl bg-card border border-amber-500/40 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                  <Trophy className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-base font-bold text-foreground flex items-center gap-2">
                    {t.tga.accuracyRate(accuracyPct)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t.tga.scoreSummary(correctCount, totalEvaluated)}
                  </p>
                </div>
              </div>

              <div className="text-xs text-muted-foreground flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                  <span>{isEn ? 'Correct prediction' : 'Pronostic gagnant'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                  <span>{isEn ? 'Missed prediction' : 'Pronostic manqué'}</span>
                </div>
              </div>
            </div>
          )}

          {/* Section : "Mes Oubliés des TGA" (Candidats GOTY de la collection non nommés par l'académie) */}
          {snubbedGames.length > 0 && (
            <div className="p-4 sm:p-5 rounded-3xl bg-linear-to-r from-purple-500/10 via-brand/5 to-transparent border border-purple-500/20 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-border/80 pb-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-500" />
                  <h3 className="text-sm font-bold text-foreground">
                    {t.tga.snubbedTitle} ({selectedYear})
                  </h3>
                  <Badge variant="readonly" className="text-[10px] border-purple-500/30 text-purple-600 dark:text-purple-400">
                    {snubbedGames.length}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  {t.tga.snubbedDesc}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {snubbedGames.map((g) => (
                  <div
                    key={g.igdbId}
                    className="relative flex flex-col rounded-xl border border-purple-500/30 bg-card p-2 space-y-1.5"
                  >
                    <div className="relative aspect-[3/4] w-full rounded-lg overflow-hidden bg-muted">
                      <img src={g.coverUrl} alt={g.title} className="w-full h-full object-cover" />
                      <div className="absolute top-1 left-1">
                        <span className="px-1.5 py-0.5 rounded-md bg-purple-600 text-white font-bold text-[9px] shadow-xs">
                          {isEn ? 'My Pick' : 'Mon Choix'}
                        </span>
                      </div>
                    </div>
                    <div>
                      <h4
                        className="text-xs font-bold line-clamp-1 cursor-pointer hover:text-purple-500"
                        title={g.title}
                        onClick={() => onOpenGameDetail?.(g.igdbId)}
                      >
                        {g.title}
                      </h4>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        ★ {g.rating > 0 ? `${g.rating}/100` : 'Non noté'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Grille des Catégories (Officielles ou Catégories Permanentes) */}
          {effectiveCategories.length > 0 && (
            <div
              className="space-y-10 p-3 sm:p-5 rounded-3xl bg-card border border-border shadow-sm dark:bg-neutral-950/90 dark:border-neutral-800/80"
            >
              {effectiveCategories.map((category) => {
                const userPred = predictionsMap.get(category.slug);
                const isMostAnticipated = category.slug === 'most-anticipated-game';
                const filteredNominees = category.nominees.filter((nominee) => {
                  // Élimination stricte des anachronismes temporels sur les éditions passées (sauf "Jeu le plus attendu")
                  if (isArchiveTgaYear(selectedYear) && !isMostAnticipated && nominee.releaseYear && nominee.releaseYear > selectedYear) {
                    return false;
                  }
                  return true;
                });
                const officialWinner = filteredNominees.find((n) => n.winner);

                // Détection de rapprochement a posteriori : si l'utilisateur avait pronostiqué en anticipé
                // un jeu qui ne figure finalement pas parmi les nominés officiels de cette catégorie
                const unnominatedPredictedGame =
                  !isEarlyPredictionMode &&
                  userPred?.predictedGameId &&
                  !filteredNominees.some((n) => n.igdbId === userPred.predictedGameId)
                    ? candidatePoolForYear.find((g) => g.igdbId === userPred.predictedGameId) ||
                      userGamesMap.get(userPred.predictedGameId)
                    : null;

                // Traduction française dynamique de la catégorie
                const locCat = getLocalizedCategory(
                  category.slug,
                  category.name,
                  category.description,
                  resolvedLanguage
                );

                return (
                  <div
                    key={category.slug}
                    className="p-5 sm:p-6 rounded-3xl border border-border bg-muted/40 dark:bg-neutral-900/30 dark:border-neutral-800/80 space-y-4"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-border dark:border-neutral-800/80 pb-3">
                      <div>
                        <h3 className="text-lg font-bold text-foreground tracking-tight flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                          {locCat.name}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5">{locCat.description}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                        {/* Badge récapitulatif en mode Pronostics Anticipés */}
                        {isEarlyPredictionMode && (
                          <div className="flex items-center gap-1.5">
                            {userPred?.favoriteGameId && userPred?.predictedGameId ? (
                              <Badge
                                variant="outline"
                                className="text-[11px] font-semibold border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                              >
                                {isEn ? '❤️ Favorite & 🏆 Bet chosen' : '❤️ Coup de Cœur & 🏆 Pari choisis'}
                              </Badge>
                            ) : userPred?.favoriteGameId ? (
                              <Badge
                                variant="outline"
                                className="text-[11px] font-semibold border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                              >
                                {isEn ? '❤️ Favorite chosen' : '❤️ Coup de Cœur choisi'}
                              </Badge>
                            ) : userPred?.predictedGameId ? (
                              <Badge
                                variant="outline"
                                className="text-[11px] font-semibold border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                              >
                                {isEn ? '🏆 Bet chosen' : '🏆 Pari choisi'}
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="text-[11px] font-medium border-border/70 text-muted-foreground"
                              >
                                {isEn ? 'Waiting for your picks' : 'En attente de choix'}
                              </Badge>
                            )}
                          </div>
                        )}

                        {/* Badge de résultat pour cette catégorie en mode cérémonie */}
                        {effectiveCeremonyMode && userPred?.predictedGameId && officialWinner && (
                          <Badge
                            variant="outline"
                            className={`text-xs flex items-center gap-1 font-bold ${
                              userPred.predictedGameId === officialWinner.igdbId
                                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {userPred.predictedGameId === officialWinner.igdbId ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                <span>{isEn ? 'Exact (+1)' : 'Exact (+1)'}</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5 text-rose-500" />
                                <span>{isEn ? 'Missed' : 'Manqué'}</span>
                              </>
                            )}
                          </Badge>
                        )}

                        {effectiveCeremonyMode && officialWinner && (
                          <Badge
                            variant="outline"
                            className="text-xs border-amber-500/50 bg-amber-500/10 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300 flex items-center gap-1 font-semibold"
                          >
                            <Trophy className="w-3.5 h-3.5 text-amber-500" />{' '}
                            {isEn ? 'Winner' : 'Lauréat'} : {officialWinner.title}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Alerte de rapprochement a posteriori si le pari anticipé n'a pas été nommé par le jury */}
                    {unnominatedPredictedGame && (
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="text-foreground">
                          📌{' '}
                          {isEn ? (
                            <>
                              Your early prediction <strong>{unnominatedPredictedGame.title}</strong> was not nominated by the jury in this category.
                            </>
                          ) : (
                            <>
                              Votre pronostic anticipé <strong>{unnominatedPredictedGame.title}</strong> n’a pas été retenu par le jury dans cette catégorie.
                            </>
                          )}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {isEn
                            ? 'Click any official nominee below to transfer your bet.'
                            : 'Cliquez sur un nominé officiel ci-dessous pour reporter votre pari.'}
                        </span>
                      </div>
                    )}

                    {/* Corps de la catégorie : Option B Double Slot si anticipé, sinon grille officielle de 6 */}
                    {isEarlyPredictionMode ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* ========================================= */}
                        {/* SLOT 1 : ❤️ MON COUP DE CŒUR PERSONNEL */}
                        {/* ========================================= */}
                        {(() => {
                          const favGame = userPred?.favoriteGameId
                            ? getCandidateGame(userPred.favoriteGameId)
                            : undefined;
                          const localFav = favGame ? userGamesMap.get(favGame.igdbId) : undefined;

                          if (favGame) {
                            return (
                              <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-rose-500/60 bg-rose-500/10 dark:bg-rose-950/20 shadow-xs flex flex-col justify-between gap-3">
                                <div className="flex items-start gap-3">
                                  <div
                                    className="relative aspect-[3/4] w-16 sm:w-20 rounded-xl overflow-hidden bg-neutral-900 shrink-0 shadow-sm cursor-pointer"
                                    onClick={() => onOpenGameDetail?.(favGame.igdbId)}
                                  >
                                    <img
                                      src={favGame.coverUrl}
                                      alt={favGame.title}
                                      className="w-full h-full object-cover"
                                      loading="lazy"
                                    />
                                    <span className="absolute top-1 left-1 p-1 rounded-md bg-rose-600 text-white shadow-xs">
                                      <Heart className="w-3 h-3 fill-current" />
                                    </span>
                                  </div>
                                  <div className="flex-1 min-w-0 space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-bold text-rose-500 uppercase tracking-wider flex items-center gap-1">
                                        <Heart className="w-3 h-3 fill-current" />
                                        {isEn ? 'My Favorite Pick' : 'Mon Coup de Cœur'}
                                      </span>
                                      <button
                                        onClick={() =>
                                          handleVoteOfficial(category.slug, 'favorite', favGame.igdbId)
                                        }
                                        className="p-1 rounded-lg text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                                        title={isEn ? 'Remove vote' : 'Retirer mon vote'}
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                    <h4
                                      className="font-bold text-sm text-foreground line-clamp-1 hover:text-rose-500 transition-colors cursor-pointer"
                                      title={favGame.title}
                                      onClick={() => onOpenGameDetail?.(favGame.igdbId)}
                                    >
                                      {favGame.title}
                                    </h4>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                      <span>{favGame.releaseYear}</span>
                                      {localFav?.rating ? (
                                        <span className="font-bold text-foreground font-mono">
                                          ★ {localFav.rating}
                                        </span>
                                      ) : favGame.criticRating ? (
                                        <span className="font-mono text-amber-500">
                                          Note {favGame.criticRating}
                                        </span>
                                      ) : null}
                                      {localFav && (
                                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-muted">
                                          {getShortStatusLabel(localFav.status)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Bouton visuel pour modifier le choix */}
                                <div
                                  data-export-ignore="true"
                                  className="pt-2 border-t border-rose-500/20 flex items-center justify-between gap-2"
                                >
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      haptics.selection();
                                      setPickerTarget({
                                        categorySlug: category.slug,
                                        categoryName: locCat.name,
                                        slotType: 'favorite',
                                        isMostAnticipated,
                                      });
                                    }}
                                    className="w-full h-9 sm:h-8 text-xs rounded-xl border-rose-500/30 hover:border-rose-500/60 hover:bg-rose-500/10 text-foreground font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                                  >
                                    <Heart className="w-3.5 h-3.5 text-rose-500" />
                                    <span>{isEn ? 'Change favorite pick' : 'Changer de coup de cœur'}</span>
                                  </Button>
                                </div>
                              </div>
                            );
                          }

                          // Slot Coup de Cœur vide
                          return (
                            <div className="p-4 sm:p-5 rounded-2xl border-2 border-dashed border-rose-500/30 hover:border-rose-500/60 bg-rose-500/5 transition-all flex flex-col justify-between gap-3">
                              <div className="flex items-start gap-3">
                                <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-500 shrink-0">
                                  <Heart className="w-5 h-5" />
                                </div>
                                <div>
                                  <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5">
                                    <span>{isEn ? 'Favorite Pick' : 'Mon Coup de Cœur'}</span>
                                    <span className="text-xs text-rose-500 font-normal">❤️</span>
                                  </h4>
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    {isEn
                                      ? 'Your personal favorite game of 2026 in this category'
                                      : 'Votre jeu de cœur personnel pour cette catégorie en 2026'}
                                  </p>
                                </div>
                              </div>
                              <div data-export-ignore="true" className="w-full">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    haptics.selection();
                                    setPickerTarget({
                                      categorySlug: category.slug,
                                      categoryName: locCat.name,
                                      slotType: 'favorite',
                                      isMostAnticipated,
                                    });
                                  }}
                                  className="w-full h-10 sm:h-9 text-xs rounded-xl border-rose-500/40 hover:border-rose-500/70 bg-card hover:bg-rose-500/10 text-foreground font-semibold flex items-center justify-center gap-2 cursor-pointer"
                                >
                                  <Heart className="w-3.5 h-3.5 text-rose-500" />
                                  <span>
                                    {isEn ? 'Choose My Favorite (❤️)' : 'Choisir mon Coup de Cœur (❤️)'}
                                  </span>
                                </Button>
                              </div>
                            </div>
                          );
                        })()}

                        {/* ========================================= */}
                        {/* SLOT 2 : 🏆 MON PARI DU JURY TGA */}
                        {/* ========================================= */}
                        {(() => {
                          const predGame = userPred?.predictedGameId
                            ? getCandidateGame(userPred.predictedGameId)
                            : undefined;
                          const localPred = predGame ? userGamesMap.get(predGame.igdbId) : undefined;

                          if (predGame) {
                            return (
                              <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-amber-500/70 bg-amber-500/10 dark:bg-amber-950/20 shadow-xs flex flex-col justify-between gap-3">
                                <div className="flex items-start gap-3">
                                  <div
                                    className="relative aspect-[3/4] w-16 sm:w-20 rounded-xl overflow-hidden bg-neutral-900 shrink-0 shadow-sm cursor-pointer"
                                    onClick={() => onOpenGameDetail?.(predGame.igdbId)}
                                  >
                                    <img
                                      src={predGame.coverUrl}
                                      alt={predGame.title}
                                      className="w-full h-full object-cover"
                                      loading="lazy"
                                    />
                                    <span className="absolute top-1 left-1 p-1 rounded-md bg-amber-500 text-neutral-950 font-bold shadow-xs">
                                      <Trophy className="w-3 h-3 fill-current" />
                                    </span>
                                  </div>
                                  <div className="flex-1 min-w-0 space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-bold text-amber-500 uppercase tracking-wider flex items-center gap-1">
                                        <Trophy className="w-3 h-3 fill-current" />
                                        {isEn ? 'My Jury Bet' : 'Mon Pari du Jury'}
                                      </span>
                                      <button
                                        onClick={() =>
                                          handleVoteOfficial(category.slug, 'prediction', predGame.igdbId)
                                        }
                                        className="p-1 rounded-lg text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 transition-colors"
                                        title={isEn ? 'Remove bet' : 'Retirer mon pari'}
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                    <h4
                                      className="font-bold text-sm text-foreground line-clamp-1 hover:text-amber-500 transition-colors cursor-pointer"
                                      title={predGame.title}
                                      onClick={() => onOpenGameDetail?.(predGame.igdbId)}
                                    >
                                      {predGame.title}
                                    </h4>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                      <span>{predGame.releaseYear}</span>
                                      {localPred?.rating ? (
                                        <span className="font-bold text-foreground font-mono">
                                          ★ {localPred.rating}
                                        </span>
                                      ) : predGame.criticRating ? (
                                        <span className="font-mono text-amber-500">
                                          Note {predGame.criticRating}
                                        </span>
                                      ) : null}
                                      {localPred && (
                                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-muted">
                                          {getShortStatusLabel(localPred.status)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Bouton visuel pour modifier le choix */}
                                <div
                                  data-export-ignore="true"
                                  className="pt-2 border-t border-amber-500/20 flex items-center justify-between gap-2"
                                >
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      haptics.selection();
                                      setPickerTarget({
                                        categorySlug: category.slug,
                                        categoryName: locCat.name,
                                        slotType: 'prediction',
                                        isMostAnticipated,
                                      });
                                    }}
                                    className="w-full h-9 sm:h-8 text-xs rounded-xl border-amber-500/30 hover:border-amber-500/60 hover:bg-amber-500/10 text-foreground font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                                  >
                                    <Trophy className="w-3.5 h-3.5 text-amber-500" />
                                    <span>{isEn ? 'Change jury bet' : 'Changer de pari'}</span>
                                  </Button>
                                </div>
                              </div>
                            );
                          }

                          // Slot Pari du Jury vide
                          return (
                            <div className="p-4 sm:p-5 rounded-2xl border-2 border-dashed border-amber-500/30 hover:border-amber-500/60 bg-amber-500/5 transition-all flex flex-col justify-between gap-3">
                              <div className="flex items-start gap-3">
                                <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500 shrink-0">
                                  <Trophy className="w-5 h-5" />
                                </div>
                                <div>
                                  <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5">
                                    <span>{isEn ? 'Jury Bet' : 'Mon Pari du Jury'}</span>
                                    <span className="text-xs text-amber-500 font-normal">🏆</span>
                                  </h4>
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    {isEn
                                      ? 'Which game will win the official trophy according to you?'
                                      : 'Le jeu qui remportera le trophée selon vous lors de la cérémonie'}
                                  </p>
                                </div>
                              </div>
                              <div data-export-ignore="true" className="w-full">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    haptics.selection();
                                    setPickerTarget({
                                      categorySlug: category.slug,
                                      categoryName: locCat.name,
                                      slotType: 'prediction',
                                      isMostAnticipated,
                                    });
                                  }}
                                  className="w-full h-10 sm:h-9 text-xs rounded-xl border-amber-500/40 hover:border-amber-500/70 bg-card hover:bg-amber-500/10 text-foreground font-semibold flex items-center justify-center gap-2 cursor-pointer"
                                >
                                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                                  <span>
                                    {isEn ? 'Choose My Bet (🏆)' : 'Choisir mon Pari (🏆)'}
                                  </span>
                                </Button>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    ) : (
                      /* Grille officielle des 6 nommés */
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                      {filteredNominees.map((nominee) => {
                        const isFavorite = userPred?.favoriteGameId === nominee.igdbId;
                        const isPredicted = userPred?.predictedGameId === nominee.igdbId;
                        const isWinner = officialWinner && officialWinner.title === nominee.title;
                        const localUserGame = userGamesMap.get(nominee.igdbId);
                        const isInMyGotyTop = localUserGame?.isGotyCandidate === true;
                        const isNonGame = isNonGameCategory(category.slug);
                        const isArchiveYear = isArchiveTgaYear(selectedYear);

                        let borderClass =
                          'border-border bg-card dark:border-neutral-800/80 dark:bg-neutral-900/40 shadow-xs';
                        if (effectiveCeremonyMode && officialWinner) {
                          if (isWinner) {
                            borderClass =
                              'border-amber-500/80 bg-amber-500/15 dark:bg-amber-950/20 shadow-md shadow-amber-500/10';
                          } else if (isPredicted && !isWinner && !isArchiveYear) {
                            borderClass =
                              'border-rose-500/50 bg-rose-500/5 dark:border-rose-900/80 dark:bg-rose-950/10 opacity-75';
                          }
                        } else if (isFavorite || isPredicted) {
                          borderClass =
                            'border-brand/70 bg-brand/5 dark:border-indigo-500/60 dark:bg-neutral-900/80 shadow-xs';
                        }

                        return (
                          <div
                            key={`${category.slug}_${nominee.igdbId}_${nominee.title}`}
                            className={`relative flex flex-col rounded-2xl border ${borderClass} overflow-hidden transition-all`}
                          >
                            {/* Jaquette du jeu ou Visuel Spécialisé non-game */}
                            <div className="relative">
                              <NomineeVisual
                                coverUrl={nominee.coverUrl}
                                title={nominee.title}
                                categorySlug={category.slug}
                                winner={isWinner}
                                ceremonyMode={effectiveCeremonyMode}
                                isEn={isEn}
                              />

                              {/* Badges de vote actif (édition courante, distincts du Lauréat officiel) */}
                              {!isArchiveYear && (
                                <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1 pointer-events-none">
                                  <div className="flex items-center gap-1">
                                    {isFavorite && (
                                      <span className="px-1.5 py-0.5 rounded-md bg-rose-600/95 text-white shadow-md flex items-center gap-1 text-[9px] font-bold">
                                        <Heart className="w-2.5 h-2.5 fill-current" />
                                        <span>{isEn ? 'Heart' : 'Cœur'}</span>
                                      </span>
                                    )}
                                    {isInMyGotyTop && !isFavorite && (
                                      <span
                                        className="px-1.5 py-0.5 rounded-md bg-neutral-900/85 text-amber-400 border border-amber-500/50 font-bold shadow-md text-[9px]"
                                        title={t.tga.inMyTopGotyBadge}
                                      >
                                        GOTY
                                      </span>
                                    )}
                                  </div>
                                  {isPredicted && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500/95 text-neutral-950 font-extrabold shadow-md ml-auto flex items-center gap-1 text-[9px]">
                                      <Trophy className="w-2.5 h-2.5 fill-current" />
                                      <span>{isEn ? 'Bet' : 'Pari'}</span>
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Infos et actions (adaptées au mode Archive vs Édition courante) */}
                            <div className="p-2.5 flex-1 flex flex-col justify-between">
                              <div>
                                {nominee.title.includes(' as ') && (nominee.title.includes(' – ') || nominee.title.includes(' - ') || nominee.title.includes(' — ')) ? (
                                  <div>
                                    {(() => {
                                      const parts = nominee.title.split(/\s+[–—-]\s+/);
                                      const actorRole = parts[0];
                                      const gameTitle = parts.slice(1).join(' – ');
                                      return (
                                        <>
                                          <h4
                                            className="font-bold text-xs text-foreground line-clamp-1 hover:text-amber-500 transition-colors cursor-pointer"
                                            title={actorRole}
                                            onClick={() => onOpenGameDetail?.(nominee.igdbId)}
                                          >
                                            {actorRole}
                                          </h4>
                                          <p
                                            className="text-[10px] text-amber-500/90 dark:text-amber-400 font-medium line-clamp-1 cursor-pointer hover:underline mt-0.5"
                                            title={gameTitle}
                                            onClick={() => onOpenGameDetail?.(nominee.igdbId)}
                                          >
                                            {gameTitle}
                                          </p>
                                        </>
                                      );
                                    })()}
                                  </div>
                                ) : (
                                  <h4
                                    className={`font-semibold text-xs text-foreground line-clamp-1 ${
                                      !isNonGame ? 'cursor-pointer hover:text-amber-500 transition-colors' : ''
                                    }`}
                                    title={nominee.title}
                                    onClick={() => {
                                      if (!isNonGame) onOpenGameDetail?.(nominee.igdbId);
                                    }}
                                  >
                                    {nominee.title}
                                  </h4>
                                )}
                                <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono mt-0.5">
                                  <span>{nominee.releaseYear}</span>
                                  {localUserGame && localUserGame.rating > 0 && (
                                    <span className="font-bold text-foreground">
                                      ★ {localUserGame.rating}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Section Actions : Archives passées vs Double-vote 2026 */}
                              {isArchiveYear ? (
                                !isNonGame && (
                                  <div
                                    className="mt-2 pt-2 border-t border-border/70 dark:border-neutral-800/60"
                                    data-export-ignore="true"
                                  >
                                    {localUserGame ? (
                                      <div className="flex items-center justify-between text-[10px]">
                                        <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold truncate">
                                          <Check className="w-3 h-3 shrink-0" />
                                          <span className="capitalize">{localUserGame.status}</span>
                                        </span>
                                        {localUserGame.rating > 0 && (
                                          <span className="font-mono text-xs font-bold text-foreground shrink-0">
                                            ★ {localUserGame.rating}
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => handleAddNomineeToLibrary(nominee)}
                                        disabled={addingNomineeId === nominee.igdbId}
                                        title={isEn ? 'Add to Library' : 'Ajouter à ma ludothèque'}
                                        className="w-full min-w-0 h-8 sm:h-7 px-2 text-[11px] sm:text-[10px] rounded-lg border-border hover:bg-muted font-medium flex items-center justify-center gap-1 text-muted-foreground hover:text-foreground"
                                      >
                                        {addingNomineeId === nominee.igdbId ? (
                                          <Loader2 className="w-3 h-3 shrink-0 animate-spin" />
                                        ) : (
                                          <Plus className="w-3 h-3 shrink-0" />
                                        )}
                                        <span className="sm:hidden">{isEn ? 'Add' : 'Ajouter'}</span>
                                        <span className="hidden sm:inline truncate">
                                          {isEn ? 'Add to Library' : 'Ajouter à ma ludothèque'}
                                        </span>
                                      </Button>
                                    )}
                                  </div>
                                )
                              ) : (
                                <div
                                  className="mt-2.5 pt-2 border-t border-border/70 dark:border-neutral-800/60 flex items-center gap-1"
                                  data-export-ignore="true"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleVoteOfficial(category.slug, 'favorite', nominee.igdbId)
                                    }
                                    className={`flex-1 min-h-[36px] sm:min-h-[30px] py-1.5 sm:py-1 px-1.5 rounded-lg text-[11px] sm:text-[10px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer active:scale-95 ${
                                      isFavorite
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'bg-muted text-muted-foreground hover:text-rose-600 dark:hover:text-rose-300 hover:bg-muted/80'
                                    }`}
                                    title={t.tga.heartPick}
                                  >
                                    <Heart
                                      className={`w-3 h-3 shrink-0 ${isFavorite ? 'fill-current' : ''}`}
                                    />
                                    <span>{isEn ? 'Heart' : 'Cœur'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleVoteOfficial(category.slug, 'prediction', nominee.igdbId)
                                    }
                                    className={`flex-1 min-h-[36px] sm:min-h-[30px] py-1.5 sm:py-1 px-1.5 rounded-lg text-[11px] sm:text-[10px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer active:scale-95 ${
                                      isPredicted
                                        ? 'bg-amber-500 text-neutral-950 shadow-xs font-bold'
                                        : 'bg-muted text-muted-foreground hover:text-amber-600 dark:hover:text-amber-300 hover:bg-muted/80'
                                    }`}
                                    title={t.tga.predictionPick}
                                  >
                                    <Trophy
                                      className={`w-3 h-3 shrink-0 ${isPredicted ? 'fill-current' : ''}`}
                                    />
                                    <span>{isEn ? 'Bet' : 'Pari'}</span>
                                  </button>
                                </div>
                              )}

                              {/* Indicateur résultat en mode cérémonie (uniquement si le lauréat officiel existe) */}
                              {!isArchiveYear && effectiveCeremonyMode && officialWinner && isPredicted && (
                                <div className="mt-2 pt-1 text-[10px] font-bold flex items-center justify-center gap-1">
                                  {isWinner ? (
                                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                      <CheckCircle2 className="w-3 h-3" />{' '}
                                      {isEn ? 'Correct (+1)' : 'Exact (+1)'}
                                    </span>
                                  ) : (
                                    <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1">
                                      <XCircle className="w-3 h-3" />{' '}
                                      {isEn ? 'Missed' : 'Manqué'}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  </div>
                );
              })}

              {/* Filigrane d'exportation officiel */}
              <div className="pt-4 border-t border-border dark:border-neutral-900 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {isEarlyPredictionMode
                    ? isEn
                      ? `TGA ${selectedYear} Predictions • Generated on stagecleared.arkhworks.com`
                      : `Pronostics TGA ${selectedYear} • Généré sur stagecleared.arkhworks.com`
                    : isArchiveTgaYear(selectedYear)
                    ? isEn
                      ? `The Game Awards ${selectedYear} • Official Palmarès • Generated on stagecleared.arkhworks.com`
                      : `The Game Awards ${selectedYear} • Palmarès Officiel • Généré sur stagecleared.arkhworks.com`
                    : isEn
                    ? `TGA ${selectedYear} Predictions Grid • Generated on stagecleared.arkhworks.com`
                    : `Grille des Pronostics TGA ${selectedYear} • Généré sur stagecleared.arkhworks.com`}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* VUE 3 : HALL OF FAME GOTY (HISTOIRE DU JEU DE L'ANNÉE) */}
      {/* ======================================================== */}
      {activeSubView === 'hall-of-fame' && (
        <div className="space-y-6">
          {/* Zone capturable pour export image HD du Hall of Fame */}
          <div
            ref={hallOfFameExportRef}
            className="space-y-6 p-4 sm:p-6 rounded-3xl bg-card border border-border shadow-sm dark:bg-neutral-950/90 dark:border-neutral-800/80"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border dark:border-neutral-800/80 pb-4">
              <div className="space-y-1">
                <h3 className="text-lg sm:text-xl font-black text-foreground tracking-tight flex items-center gap-2">
                  <Crown className="w-5 h-5 text-amber-500 fill-amber-500" />
                  {t.tga.hallOfFameTitle}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t.tga.hallOfFameSubtitle}
                </p>
              </div>

              {/* Boutons d'exportation HD du Hall of Fame (grille 50/50 sur mobile) */}
              <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:w-auto sm:items-center" data-export-ignore="true">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopyClipboard}
                  disabled={isExporting}
                  className="w-full sm:w-auto h-9 sm:h-8 text-xs rounded-xl border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center gap-1.5"
                  title={isEn ? 'Copy image to clipboard' : "Copier l'image"}
                >
                  {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>{copyFeedback || (isEn ? 'Share' : 'Partager')}</span>
                </Button>
                <Button
                  size="sm"
                  onClick={handleExportPng}
                  disabled={isExporting}
                  className="w-full sm:w-auto h-9 sm:h-8 text-xs rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20"
                >
                  {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  <span>{isEn ? 'Export Hall of Fame HD' : 'Exporter le Hall of Fame HD'}</span>
                </Button>
              </div>
            </div>

            {/* Grille du Hall of Fame */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
              {hallOfFameWinners.map((entry) => {
                const localUserGame = userGamesMap.get(entry.winner.igdbId);
                const isAdding = addingNomineeId === entry.winner.igdbId;

                return (
                  <div
                    key={entry.year}
                    className="group relative flex flex-col rounded-2xl border border-amber-500/30 bg-card dark:border-neutral-800/90 dark:bg-neutral-900/40 overflow-hidden hover:border-amber-500/70 transition-all shadow-xs"
                  >
                    {/* Jaquette avec Badge Édition Année */}
                    <div className="relative aspect-[3/4] w-full bg-muted dark:bg-neutral-900 overflow-hidden">
                      <img
                        src={entry.winner.coverUrl}
                        alt={entry.winner.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />

                      {/* Badge Année & Couronne */}
                      <div className="absolute top-2 left-2">
                        <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-neutral-950 font-black text-[10px] uppercase tracking-wider shadow-md flex items-center gap-1">
                          <Crown className="w-3 h-3 fill-neutral-950" />
                          {entry.year}
                        </span>
                      </div>

                      {/* Badge statut ludothèque */}
                      {localUserGame && (
                        <div className="absolute bottom-2 right-2">
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-600/95 text-white font-bold text-[9px] shadow-md flex items-center gap-0.5">
                            <Check className="w-2.5 h-2.5" />
                            <span className="capitalize">{localUserGame.status}</span>
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Contenu & Actions */}
                    <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                      <div>
                        <h4
                          className="font-bold text-xs text-foreground line-clamp-1 hover:text-amber-500 transition-colors cursor-pointer"
                          title={entry.winner.title}
                          onClick={() => onOpenGameDetail?.(entry.winner.igdbId)}
                        >
                          {entry.winner.title}
                        </h4>
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono mt-0.5">
                          <span>{entry.winner.releaseYear}</span>
                          {localUserGame && localUserGame.rating > 0 && (
                            <span className="font-bold text-amber-500">
                              ★ {localUserGame.rating}/100
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Boutons d'action */}
                      <div className="pt-2 border-t border-border/70 dark:border-neutral-800/60 space-y-1.5" data-export-ignore="true">
                        {!localUserGame && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleAddNomineeToLibrary(entry.winner)}
                            disabled={isAdding}
                            title={isEn ? 'Add to Library' : 'Ajouter à ma ludothèque'}
                            className="w-full min-w-0 h-8 sm:h-7 px-2 text-[11px] sm:text-[10px] rounded-lg border-border hover:bg-muted font-medium flex items-center justify-center gap-1 text-muted-foreground hover:text-foreground"
                          >
                            {isAdding ? (
                              <Loader2 className="w-3 h-3 shrink-0 animate-spin" />
                            ) : (
                              <Plus className="w-3 h-3 shrink-0" />
                            )}
                            <span className="sm:hidden">{isEn ? 'Add' : 'Ajouter'}</span>
                            <span className="hidden sm:inline truncate">
                              {isEn ? 'Add to Library' : 'Ajouter à ma ludothèque'}
                            </span>
                          </Button>
                        )}

                        <button
                          onClick={() => {
                            handleSelectArchiveYear(entry.year);
                          }}
                          className="w-full py-1 text-[10px] text-muted-foreground hover:text-amber-500 font-semibold flex items-center justify-center gap-1 transition-colors"
                        >
                          <span>{t.tga.exploreEdition(entry.year)}</span>
                          <span>→</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Filigrane d'exportation */}
            <div className="pt-4 border-t border-border dark:border-neutral-900 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
              <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>
                {isEn
                  ? `The Game Awards • Hall of Fame GOTY (2014 - ${LAST_COMPLETED_TGA_YEAR}) • Generated on stagecleared.arkhworks.com`
                  : `The Game Awards • Hall of Fame GOTY (2014 - ${LAST_COMPLETED_TGA_YEAR}) • Généré sur stagecleared.arkhworks.com`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Hub de Partage TGA : Mon Top 3 GOTY et Mes Pronostics TGA */}
      <Top3GotyModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        year={selectedYear}
        userGames={userGames || []}
        candidatePool={candidatePoolForYear}
        officialCategories={effectiveCategories}
        initialTab={shareModalInitialTab}
        onToggleGotyCandidate={handleToggleLibraryGotyCandidate}
        onOpenGameDetail={onOpenGameDetail}
      />

      {/* Sélecteur visuel avec recherche pour les pronostics anticipés */}
      {pickerTarget && (
        <TgaGamePickerModal
          open={Boolean(pickerTarget)}
          onOpenChange={(open) => {
            if (!open) setPickerTarget(null);
          }}
          categoryName={pickerTarget.categoryName}
          slotType={pickerTarget.slotType}
          selectedGameId={
            pickerTarget.slotType === 'favorite'
              ? predictionsMap.get(pickerTarget.categorySlug)?.favoriteGameId
              : predictionsMap.get(pickerTarget.categorySlug)?.predictedGameId
          }
          candidates={
            pickerTarget.isMostAnticipated
              ? pickerAnticipatedCandidates
              : pickerBaseCandidates
          }
          onSelectGame={(picked) => {
            setCustomPickedGames((prev) => {
              const next = new Map(prev);
              next.set(picked.igdbId, {
                igdbId: picked.igdbId,
                title: picked.title,
                coverUrl: picked.coverUrl,
                releaseYear: picked.releaseYear,
                genres: [],
                platforms: [],
                criticRating: picked.criticRating,
              });
              return next;
            });
            void handleVoteOfficial(
              pickerTarget.categorySlug,
              pickerTarget.slotType,
              picked.igdbId
            );
          }}
        />
      )}
    </div>
  );
}

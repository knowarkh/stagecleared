import { useState, useRef, useEffect, useMemo } from 'react';
import { getTgaEdition, AVAILABLE_TGA_YEARS, TGA_EDITIONS, type NomineeItem, type CategoryItem } from '@/data/tga';
import { getLocalizedCategory, getCategoryType, isNonGameCategory } from '@/lib/tga-constants';
import { useTgaPredictions, useUserGames } from '@/db/hooks';
import { saveTgaPrediction, addGame, updateGame } from '@/db/operations';
import { getGotyPretenders } from '@/services/igdb';
import { captureElementToPng, downloadDataUrl, copyImageToClipboard } from '@/lib/export-image';
import { calculateCriticDelta, getRatingTier } from '@/lib/rating-utils';
import { useTranslation } from '@/lib/i18n';
import { haptics } from '@/lib/haptics';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Trophy,
  Crown,
  Sparkles,
  Heart,
  Eye,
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
  BookmarkCheck,
  Star,
  Mic,
  Tv,
  Award,
  Shield,
  UserCheck,
  Video,
  Gamepad2,
  Check,
} from 'lucide-react';
import type { NormalizedGame } from '@/types/igdb';
import type { UserGame } from '@/types/game';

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

// Catégories majeures sélectionnées pour l'export compact 16:9
const MAJOR_CATEGORY_SLUGS = [
  'best-game-direction',
  'best-narrative',
  'best-art-direction',
  'best-score-and-music',
  'best-performance',
  'best-independent-game',
  'best-action-adventure-game',
  'best-role-playing-game',
] as const;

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

  // Année sélectionnée (défaut : 2026, avec historique 2025, 2024 accessible)
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const currentEdition = useMemo(() => getTgaEdition(selectedYear), [selectedYear]);
  const categories = currentEdition.categories;

  // Données réactives IndexedDB (Local-First)
  const predictions = useTgaPredictions(selectedYear);
  const userGames = useUserGames();

  // Indexation des jeux de la ludothèque par igdbId pour calcul du Delta en O(1)
  const userGamesMap = useMemo(() => {
    return new Map(userGames?.map((g) => [g.igdbId, g]) || []);
  }, [userGames]);

  // Candidats GOTY tagués dans la ludothèque pour l'année sélectionnée
  const myGotyGamesForYear = useMemo(() => {
    return (userGames || []).filter((g) => g.isGotyCandidate && g.releaseYear === selectedYear);
  }, [userGames, selectedYear]);

  // Ensemble des igdbId nommés officiellement dans l'édition
  const officialNomineeIgdbIds = useMemo(() => {
    const set = new Set<number>();
    for (const cat of categories) {
      for (const nom of cat.nominees) {
        set.add(nom.igdbId);
      }
    }
    return set;
  }, [categories]);

  // Jeux du joueur tagués GOTY qui n'ont pas été nommés par l'académie ("Les Oubliés des TGA")
  const snubbedGames = useMemo(() => {
    if (categories.length === 0) return [];
    return myGotyGamesForYear.filter((g) => !officialNomineeIgdbIds.has(g.igdbId));
  }, [myGotyGamesForYear, officialNomineeIgdbIds, categories]);

  // Mode de sous-onglet : 'pretenders' (course en cours), 'official' (palmarès officiel), 'hall-of-fame' (histoire des GOTY)
  const [activeSubView, setActiveSubView] = useState<'pretenders' | 'official' | 'hall-of-fame'>(
    selectedYear === 2026 ? 'pretenders' : 'official'
  );

  const [ceremonyMode, setCeremonyMode] = useState<boolean>(selectedYear < 2026);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);

  // Bascule de l'édition TGA (année)
  const handleSelectYear = (yr: number) => {
    haptics.selection();
    setSelectedYear(yr);
    setActiveSubView('official');
    if (yr < 2026) {
      setCeremonyMode(true);
    }
  };

  // État du flux dynamique des Prétendants GOTY
  const [pretenders, setPretenders] = useState<NormalizedGame[]>([]);
  const [isLoadingPretenders, setIsLoadingPretenders] = useState<boolean>(false);
  const [pretendersError, setPretendersError] = useState<string | null>(null);
  const [addingWishlistId, setAddingWishlistId] = useState<number | null>(null);

  // Références DOM pour export d'images HD
  const officialExportRef = useRef<HTMLDivElement>(null);
  const majorAwardsExportRef = useRef<HTMLDivElement>(null);
  const hallOfFameExportRef = useRef<HTMLDivElement>(null);
  const pretendersExportRef = useRef<HTMLDivElement>(null);

  // Tous les vainqueurs GOTY depuis la création de l'événement en 2014 (Hall of Fame)
  const hallOfFameWinners = useMemo(() => {
    const list: Array<{ year: number; winner: NomineeItem; category: CategoryItem }> = [];
    for (const yr of AVAILABLE_TGA_YEARS) {
      if (yr === 2026) continue;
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

  const hallOfFameInLibraryCount = useMemo(() => {
    return hallOfFameWinners.filter((e) => userGamesMap.has(e.winner.igdbId)).length;
  }, [hallOfFameWinners, userGamesMap]);

  // GOTY de l'édition sélectionnée pour la carte d'exportation 16:9
  const gotyWinner = useMemo(() => {
    const gotyCat = categories.find((c) => c.slug === 'game-of-the-year');
    return gotyCat?.nominees.find((n) => n.winner) || gotyCat?.nominees[0] || null;
  }, [categories]);

  const majorAwards = useMemo(() => {
    return MAJOR_CATEGORY_SLUGS.map((slug) => categories.find((c) => c.slug === slug)).filter(
      (c): c is CategoryItem => Boolean(c)
    );
  }, [categories]);

  // Indexation des pronostics par catégorie
  const predictionsMap = useMemo(() => {
    return new Map(predictions?.map((p) => [p.categorySlug, p]) || []);
  }, [predictions]);

  // Chargement du flux des Prétendants GOTY via le proxy IGDB
  useEffect(() => {
    let isCancelled = false;

    async function fetchPretenders() {
      // Les Prétendants GOTY sont exclusifs à l'édition courante en cours
      if (selectedYear !== 2026) {
        setPretenders([]);
        return;
      }

      setIsLoadingPretenders(true);
      setPretendersError(null);
      try {
        const res = await getGotyPretenders({ year: selectedYear, limit: 30 });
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

  // Vote anticipé : "Mon GOTY de cœur" parmi les prétendants
  const handleVotePretenderGoty = async (igdbId: number) => {
    const currentFavorite = predictionsMap.get('goty-pretender')?.favoriteGameId;
    const newFavorite = currentFavorite === igdbId ? undefined : igdbId;

    await saveTgaPrediction({
      categorySlug: 'goty-pretender',
      year: selectedYear,
      favoriteGameId: newFavorite,
    });

    haptics.vote();
  };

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
  const handleAddPretenderToWishlist = async (game: NormalizedGame) => {
    setAddingWishlistId(game.igdbId);
    try {
      await addGame({
        igdbId: game.igdbId,
        title: game.title,
        coverUrl: game.coverUrl,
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

  // Calcul du score en mode cérémonie
  let correctCount = 0;
  let totalEvaluated = 0;

  for (const cat of categories) {
    const winner = cat.nominees.find((n) => n.winner);
    const pred = predictionsMap.get(cat.slug);
    if (winner && pred?.predictedGameId) {
      totalEvaluated++;
      if (pred.predictedGameId === winner.igdbId) {
        correctCount++;
      }
    }
  }

  const accuracyPct =
    totalEvaluated > 0 ? Math.round((correctCount / totalEvaluated) * 100) : 0;

  // Export d'image HD Retina vers un élément cible
  const handleExportTarget = async (targetElement: HTMLElement, fileName: string) => {
    setIsExporting(true);
    try {
      const dataUrl = await captureElementToPng(targetElement, {
        fileName,
        pixelRatio: 2,
      });
      downloadDataUrl(dataUrl, `${fileName}.png`);
      haptics.success();
      setIsExportModalOpen(false);
    } catch (err) {
      console.error('Erreur export TGA:', err);
      haptics.warning();
    } finally {
      setIsExporting(false);
    }
  };

  // Copie dans le presse-papier depuis un élément cible
  const handleCopyClipboardTarget = async (targetElement: HTMLElement, fileName: string) => {
    setIsExporting(true);
    try {
      const dataUrl = await captureElementToPng(targetElement, { pixelRatio: 2 });
      const copied = await copyImageToClipboard(dataUrl);
      haptics.success();
      setIsExportModalOpen(false);
      if (copied) {
        setCopyFeedback(
          isEn ? 'Image copied to clipboard!' : 'Image copiée dans le presse-papier !'
        );
      } else {
        downloadDataUrl(dataUrl, `${fileName}.png`);
        setCopyFeedback(isEn ? 'Downloaded as PNG!' : 'Téléchargé en PNG !');
      }
      setTimeout(() => setCopyFeedback(null), 3000);
    } catch (err) {
      console.error('Erreur copie:', err);
      haptics.warning();
    } finally {
      setIsExporting(false);
    }
  };

  // Export universel selon l'onglet actif
  const handleExportPng = async () => {
    if (activeSubView === 'official') {
      setIsExportModalOpen(true);
      return;
    }

    const targetRef =
      activeSubView === 'hall-of-fame'
        ? hallOfFameExportRef
        : pretendersExportRef;

    if (!targetRef.current) return;
    const fileName =
      activeSubView === 'hall-of-fame'
        ? 'stagecleared-tga-hall-of-fame-goty'
        : `stagecleared-goty-pretenders-${selectedYear}`;

    await handleExportTarget(targetRef.current, fileName);
  };

  // Copie universelle selon l'onglet actif
  const handleCopyClipboard = async () => {
    if (activeSubView === 'official') {
      setIsExportModalOpen(true);
      return;
    }

    const targetRef =
      activeSubView === 'hall-of-fame'
        ? hallOfFameExportRef
        : pretendersExportRef;

    if (!targetRef.current) return;
    const fileName =
      activeSubView === 'hall-of-fame'
        ? 'stagecleared-tga-hall-of-fame-goty'
        : `stagecleared-goty-pretenders-${selectedYear}`;

    await handleCopyClipboardTarget(targetRef.current, fileName);
  };

  // Jeu sélectionné comme Prétendant GOTY de cœur
  const currentPretenderGotyId = predictionsMap.get('goty-pretender')?.favoriteGameId;
  const currentPretenderGotyGame = useMemo(() => {
    if (!currentPretenderGotyId) return null;
    return (
      pretenders.find((p) => p.igdbId === currentPretenderGotyId) ||
      userGamesMap.get(currentPretenderGotyId) ||
      null
    );
  }, [currentPretenderGotyId, pretenders, userGamesMap]);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Panneau de Contrôle Supérieur TGA */}
      <div className="p-4 sm:p-6 rounded-3xl bg-card border border-border shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Trophy className="w-6 h-6 text-amber-500" />
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                {activeSubView === 'hall-of-fame'
                  ? `${t.tga.title} • Hall of Fame GOTY`
                  : `${t.tga.title} ${selectedYear}`}
              </h2>
              <Badge
                variant="outline"
                className="text-xs border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold"
              >
                {activeSubView === 'hall-of-fame'
                  ? isEn
                    ? '2014 - Present'
                    : '2014 - Aujourd’hui'
                  : selectedYear === 2026
                  ? isEn
                    ? 'Race to GOTY'
                    : 'Course au GOTY'
                  : isEn
                  ? 'Official Archive'
                  : 'Palmarès Officiel'}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
              {activeSubView === 'hall-of-fame'
                ? t.tga.hallOfFameSubtitle
                : activeSubView === 'pretenders'
                ? t.tga.pretendersSubtitle
                : t.tga.subtitle}
            </p>
          </div>

          {/* Actions d'export et Mode Cérémonie */}
          <div className="flex flex-wrap items-center gap-2">
            {activeSubView === 'official' && categories.length > 0 && selectedYear === 2026 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCeremonyMode((prev) => !prev)}
                className={`h-9 text-xs rounded-xl flex items-center gap-2 transition-all ${
                  ceremonyMode
                    ? 'bg-amber-500 text-neutral-950 font-bold border-amber-400 shadow-md shadow-amber-500/20'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted'
                }`}
              >
                <Eye className="w-4 h-4" />
                <span>
                  {ceremonyMode
                    ? isEn
                      ? 'Winners Active'
                      : 'Lauréats Visibles'
                    : isEn
                    ? 'Show Winners'
                    : 'Afficher Lauréats'}
                </span>
              </Button>
            )}

            <Button
              size="sm"
              variant="outline"
              onClick={handleCopyClipboard}
              disabled={isExporting}
              className="h-9 text-xs rounded-xl border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted flex items-center gap-1.5"
              title={isEn ? 'Copy image to clipboard' : "Copier l'image"}
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              <span>{isEn ? 'Share' : 'Partager'}</span>
            </Button>

            <Button
              size="sm"
              onClick={handleExportPng}
              disabled={isExporting}
              className="h-9 text-xs rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold flex items-center gap-1.5 shadow-md shadow-amber-500/20"
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isEn ? 'HD Export' : 'Export Image HD'}</span>
            </Button>
          </div>
        </div>

        {/* Ligne 2 : Sélecteur d'Édition (Année) & Sous-onglets */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-border/70">
          {/* Sous-onglets de navigation TGA */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {selectedYear === 2026 && (
              <Button
                size="sm"
                variant={activeSubView === 'pretenders' ? 'default' : 'outline'}
                onClick={() => {
                  haptics.selection();
                  setActiveSubView('pretenders');
                }}
                className={`h-8 text-xs rounded-xl transition-all flex items-center gap-2 ${
                  activeSubView === 'pretenders'
                    ? 'bg-amber-500 text-neutral-950 font-bold shadow-md shadow-amber-500/20'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.tga.tabPretenders}</span>
                {pretenders.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-md text-[10px] bg-neutral-950/20 font-mono font-bold">
                    {pretenders.length}
                  </span>
                )}
              </Button>
            )}

            <Button
              size="sm"
              variant={activeSubView === 'official' ? 'default' : 'outline'}
              onClick={() => {
                haptics.selection();
                setActiveSubView('official');
              }}
              className={`h-8 text-xs rounded-xl transition-all flex items-center gap-2 ${
                activeSubView === 'official'
                  ? 'bg-amber-500 text-neutral-950 font-bold shadow-md shadow-amber-500/20'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>
                {selectedYear === 2026
                  ? t.tga.tabOfficialGrid
                  : isEn
                  ? `Palmarès ${selectedYear}`
                  : `Palmarès ${selectedYear}`}
              </span>
              {categories.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-md text-[10px] bg-neutral-950/20 font-mono font-bold">
                  {categories.length}
                </span>
              )}
            </Button>

            <Button
              size="sm"
              variant={activeSubView === 'hall-of-fame' ? 'default' : 'outline'}
              onClick={() => {
                haptics.selection();
                setActiveSubView('hall-of-fame');
              }}
              className={`h-8 text-xs rounded-xl transition-all flex items-center gap-2 ${
                activeSubView === 'hall-of-fame'
                  ? 'bg-amber-500 text-neutral-950 font-bold shadow-md shadow-amber-500/20'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
            >
              <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>{t.tga.tabHallOfFame}</span>
              <span className="px-1.5 py-0.2 rounded-md text-[10px] bg-neutral-950/20 font-mono font-bold">
                {hallOfFameWinners.length}
              </span>
            </Button>
          </div>

          {/* Sélecteur d'Édition / Années disponibles (défilement horizontal fluide) */}
          <div className="flex items-center gap-1 self-start sm:self-auto bg-muted/60 p-1 rounded-xl border border-border overflow-x-auto no-scrollbar max-w-full">
            <span className="text-[10px] font-semibold text-muted-foreground px-1.5 flex items-center gap-1 shrink-0">
              <History className="w-3 h-3" />
              <span className="hidden sm:inline">{t.tga.editionSelector} :</span>
            </span>
            {AVAILABLE_TGA_YEARS.map((yr) => (
              <button
                key={yr}
                onClick={() => handleSelectYear(yr)}
                className={`px-2 py-0.5 rounded-lg text-xs font-semibold transition-all shrink-0 ${
                  selectedYear === yr && activeSubView !== 'hall-of-fame'
                    ? 'bg-card text-foreground shadow-xs font-bold border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {yr} {yr === 2026 ? '✨' : ''}
              </button>
            ))}
          </div>
        </div>
      </div>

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
          {/* Bannière du favori présélectionné par le joueur */}
          {currentPretenderGotyGame && (
            <div className="p-4 sm:p-5 rounded-3xl bg-linear-to-r from-amber-500/15 via-rose-500/10 to-transparent border border-amber-500/30 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="relative w-12 h-16 rounded-xl overflow-hidden border border-amber-500/40 shrink-0 shadow-md">
                  <img
                    src={currentPretenderGotyGame.coverUrl}
                    alt={currentPretenderGotyGame.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-1 left-1 p-0.5 rounded-full bg-rose-600 text-white shadow-xs">
                    <Heart className="w-2.5 h-2.5 fill-current" />
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-amber-500 text-neutral-950">
                      {t.tga.gotyPickBadge}
                    </span>
                    <span className="text-xs text-muted-foreground">{selectedYear}</span>
                  </div>
                  <h3 className="text-base font-bold text-foreground mt-0.5">
                    {currentPretenderGotyGame.title}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {isEn
                      ? 'Your personal anticipation pick for the Game of the Year trophy.'
                      : 'Votre pronostic de cœur pour la statuette suprême du Game of the Year.'}
                  </p>
                </div>
              </div>

              <Button
                size="sm"
                variant="outline"
                onClick={() => currentPretenderGotyId && handleVotePretenderGoty(currentPretenderGotyId)}
                className="h-8 text-xs rounded-xl border-amber-500/40 text-muted-foreground hover:text-foreground self-start sm:self-auto"
              >
                {isEn ? 'Change selection' : 'Modifier mon choix'}
              </Button>
            </div>
          )}

          {/* Section : Candidats GOTY tagués dans ma collection */}
          {myGotyGamesForYear.length > 0 && (
            <div className="p-4 sm:p-5 rounded-3xl bg-card border border-border shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <div className="flex items-center gap-2">
                  <BookmarkCheck className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm font-bold text-foreground">
                    {t.tga.myGotyShortlistTitle}
                  </h3>
                  <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-600 dark:text-amber-400">
                    {myGotyGamesForYear.length}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  {t.tga.myGotyShortlistDesc}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {myGotyGamesForYear.map((g) => (
                  <div
                    key={g.igdbId}
                    className="relative flex flex-col rounded-xl border border-amber-500/40 bg-amber-500/5 p-2 space-y-1.5"
                  >
                    <div className="relative aspect-[3/4] w-full rounded-lg overflow-hidden bg-muted">
                      <img src={g.coverUrl} alt={g.title} className="w-full h-full object-cover" />
                      <div className="absolute top-1 right-1">
                        <span className="p-1 rounded-md bg-amber-500 text-neutral-950 font-bold text-[9px] shadow-xs flex items-center gap-0.5">
                          <Trophy className="w-2.5 h-2.5" /> GOTY
                        </span>
                      </div>
                    </div>
                    <div>
                      <h4
                        className="text-xs font-bold line-clamp-1 cursor-pointer hover:text-amber-500"
                        title={g.title}
                        onClick={() => onOpenGameDetail?.(g.igdbId)}
                      >
                        {g.title}
                      </h4>
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground mt-0.5">
                        <span>★ {g.rating > 0 ? `${g.rating}/100` : 'Non noté'}</span>
                        <button
                          onClick={() => handleToggleLibraryGotyCandidate(g)}
                          className="text-muted-foreground hover:text-rose-500"
                          title={t.tga.removeFromGotyTop}
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Zone capturable pour export image HD des Prétendants */}
          <div
            ref={pretendersExportRef}
            className="space-y-6 p-4 sm:p-6 rounded-3xl bg-card border border-border shadow-sm dark:bg-neutral-950/90 dark:border-neutral-800/80"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border dark:border-neutral-800/80 pb-4">
              <div>
                <h3 className="text-lg font-bold text-foreground tracking-tight flex items-center gap-2">
                  <Flame className="w-5 h-5 text-amber-500" />
                  {isEn
                    ? `Top Rated Contenders of ${selectedYear}`
                    : `Meilleures Évaluations Presse ${selectedYear}`}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {isEn
                    ? 'Original games, remakes and remasters with aggregated critic score ≥ 80.'
                    : 'Jeux originaux, remakes et remasters majeurs affichant une moyenne presse ≥ 80.'}
                </p>
              </div>

              <Badge
                variant="outline"
                className="text-xs border-border bg-muted/40 font-mono self-start sm:self-auto"
              >
                {pretenders.length} {isEn ? 'pretenders' : 'prétendants'}
              </Badge>
            </div>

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
            {!isLoadingPretenders && !pretendersError && pretenders.length === 0 && (
              <div className="p-12 text-center text-muted-foreground text-sm space-y-2">
                <Trophy className="w-10 h-10 text-muted-foreground/40 mx-auto" />
                <p className="font-semibold text-foreground">{t.tga.pretendersEmpty}</p>
              </div>
            )}

            {/* Grille des Prétendants */}
            {!isLoadingPretenders && !pretendersError && pretenders.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
                {pretenders.map((game) => {
                  const localUserGame = userGamesMap.get(game.igdbId);
                  const isFavoritePick = currentPretenderGotyId === game.igdbId;
                  const isAddingWishlist = addingWishlistId === game.igdbId;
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
                        isFavoritePick
                          ? 'border-rose-500/80 bg-rose-500/5 shadow-md shadow-rose-500/10 ring-1 ring-rose-500/40'
                          : isLibraryGoty
                          ? 'border-amber-500/70 bg-amber-500/5 shadow-sm'
                          : 'border-border bg-card dark:border-neutral-800/80 dark:bg-neutral-900/40 hover:border-amber-500/50'
                      }`}
                    >
                      {/* Jaquette du jeu */}
                      <div className="relative aspect-[3/4] w-full bg-muted dark:bg-neutral-900 overflow-hidden">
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

                        {/* Badges sur la jaquette */}
                        <div className="absolute top-1.5 left-1.5 flex flex-col gap-1 pointer-events-none">
                          {isFavoritePick && (
                            <span className="p-1 rounded-md bg-rose-600 text-white shadow-md flex items-center gap-1 text-[10px] font-bold">
                              <Heart className="w-3 h-3 fill-current" />
                              <span className="hidden sm:inline">GOTY</span>
                            </span>
                          )}
                          {isLibraryGoty && (
                            <span className="p-1 rounded-md bg-amber-500 text-neutral-950 shadow-md flex items-center gap-1 text-[10px] font-bold">
                              <Trophy className="w-3 h-3" />
                              <span className="hidden sm:inline">Top</span>
                            </span>
                          )}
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
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {game.releaseYear}
                          </span>

                          {/* Statut ou Note dans la collection locale */}
                          <div className="mt-1.5 pt-1.5 border-t border-border/60 flex items-center justify-between text-[10px]">
                            {localUserGame ? (
                              <div className="flex items-center gap-1">
                                {localUserGame.rating > 0 ? (
                                  <span className="font-bold text-foreground">
                                    ★ {localUserGame.rating}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground text-[9px]">
                                    {isEn ? 'In Library' : 'En collection'}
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
                                {isEn ? 'Not owned' : 'Non possédé'}
                              </span>
                            )}

                            {onOpenGameDetail && (
                              <button
                                onClick={() => onOpenGameDetail(game.igdbId)}
                                className="text-muted-foreground hover:text-foreground transition-colors p-0.5"
                                title={isEn ? 'View Game Sheet' : 'Accéder à la fiche'}
                              >
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Boutons d'Action (Vote Cœur GOTY + Toggle Candidat GOTY Ludothèque) */}
                        <div className="pt-2 border-t border-border/70 flex items-center gap-1" data-export-ignore="true">
                          <button
                            onClick={() => handleVotePretenderGoty(game.igdbId)}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 transition-all ${
                              isFavoritePick
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-muted text-muted-foreground hover:text-rose-600 hover:bg-muted/80'
                            }`}
                            title={t.tga.myGotyPick}
                          >
                            <Heart className={`w-3 h-3 ${isFavoritePick ? 'fill-current' : ''}`} />
                            <span>{isEn ? 'Heart' : 'Cœur'}</span>
                          </button>

                          {localUserGame ? (
                            <button
                              onClick={() => handleToggleLibraryGotyCandidate(localUserGame)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-all flex items-center gap-0.5 ${
                                isLibraryGoty
                                  ? 'bg-amber-500 text-neutral-950 font-bold shadow-xs'
                                  : 'bg-muted text-muted-foreground hover:text-amber-500'
                              }`}
                              title={isLibraryGoty ? t.tga.removeFromGotyTop : t.tga.addToGotyTop}
                            >
                              <Star className={`w-3 h-3 ${isLibraryGoty ? 'fill-current' : ''}`} />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleAddPretenderToWishlist(game)}
                              disabled={isAddingWishlist}
                              className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80 flex items-center justify-center transition-all"
                              title={t.tga.addQuick}
                            >
                              {isAddingWishlist ? (
                                <Loader2 className="w-3 h-3 animate-spin text-brand" />
                              ) : (
                                <Plus className="w-3 h-3" />
                              )}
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
                  ? `GOTY Pretenders Radar ${selectedYear} • Generated on StageCleared.com`
                  : `Radar des Prétendants GOTY ${selectedYear} • Généré sur StageCleared.com`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VUE 2 : GRILLE OFFICIELLE & ARCHIVES (2026, 2025, 2024...) */}
      {/* ======================================================== */}
      {activeSubView === 'official' && (
        <div className="space-y-6">
          {/* Cas de l'édition 2026 : Nominations officielles non encore publiées */}
          {categories.length === 0 && (
            <div className="p-8 sm:p-12 rounded-3xl bg-card border border-border shadow-sm text-center space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center mx-auto">
                <Trophy className="w-8 h-8" />
              </div>
              <div className="space-y-1.5 max-w-xl mx-auto">
                <h3 className="text-xl font-bold text-foreground">
                  {t.tga.officialPendingTitle}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t.tga.officialPendingDesc}
                </p>
              </div>

              {/* Raccourcis vers les archives officielles ou prétendants */}
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                <Button
                  size="sm"
                  onClick={() => setActiveSubView('pretenders')}
                  className="rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold"
                >
                  <Sparkles className="w-4 h-4 mr-1.5" />
                  {isEn ? 'View 2026 Pretenders' : 'Voir les Prétendants 2026'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleSelectYear(2025)}
                  className="rounded-xl border-border"
                >
                  <History className="w-4 h-4 mr-1.5" />
                  {isEn ? 'Explore 2025 Palmarès' : 'Explorer le Palmarès 2025'}
                </Button>
              </div>
            </div>
          )}

          {/* Bannière récapitulative Mode Cérémonie (uniquement pour l'édition courante 2026 avec votes évalués) */}
          {selectedYear === 2026 && categories.length > 0 && ceremonyMode && totalEvaluated > 0 && (
            <div className="p-5 rounded-2xl bg-card border border-amber-500/40 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500">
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
                  <Badge variant="outline" className="text-[10px] border-purple-500/30 text-purple-600 dark:text-purple-400">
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

          {/* Grille des Catégories Officielles (capturable pour export image) */}
          {categories.length > 0 && (
            <div
              ref={officialExportRef}
              className="space-y-10 p-3 sm:p-5 rounded-3xl bg-card border border-border shadow-sm dark:bg-neutral-950/90 dark:border-neutral-800/80"
            >
              {categories.map((category) => {
                const userPred = predictionsMap.get(category.slug);
                const officialWinner = category.nominees.find((n) => n.winner);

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
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border dark:border-neutral-800/80 pb-3">
                      <div>
                        <h3 className="text-lg font-bold text-foreground tracking-tight flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                          {locCat.name}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5">{locCat.description}</p>
                      </div>

                      {ceremonyMode && officialWinner && (
                        <Badge
                          variant="outline"
                          className="text-xs border-amber-500/50 bg-amber-500/10 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300 flex items-center gap-1 self-start sm:self-auto font-semibold"
                        >
                          <Trophy className="w-3.5 h-3.5 text-amber-500" />{' '}
                          {isEn ? 'Winner' : 'Lauréat'} : {officialWinner.title}
                        </Badge>
                      )}
                    </div>

                    {/* Liste des Nommés */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                      {category.nominees.map((nominee) => {
                        const isFavorite = userPred?.favoriteGameId === nominee.igdbId;
                        const isPredicted = userPred?.predictedGameId === nominee.igdbId;
                        const isWinner = nominee.winner === true;
                        const localUserGame = userGamesMap.get(nominee.igdbId);
                        const isInMyGotyTop = localUserGame?.isGotyCandidate === true;
                        const isNonGame = isNonGameCategory(category.slug);
                        const isArchiveYear = selectedYear < 2026;

                        let borderClass =
                          'border-border bg-card dark:border-neutral-800/80 dark:bg-neutral-900/40 shadow-xs';
                        if (ceremonyMode) {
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
                            key={nominee.igdbId}
                            className={`relative flex flex-col rounded-2xl border ${borderClass} overflow-hidden transition-all`}
                          >
                            {/* Jaquette du jeu ou Visuel Spécialisé non-game */}
                            <div className="relative">
                              <NomineeVisual
                                coverUrl={nominee.coverUrl}
                                title={nominee.title}
                                categorySlug={category.slug}
                                winner={isWinner}
                                ceremonyMode={ceremonyMode}
                                isEn={isEn}
                              />

                              {/* Badges de vote actif (édition courante) */}
                              {!isArchiveYear && (
                                <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between pointer-events-none">
                                  {isFavorite && (
                                    <span className="p-1 rounded-md bg-rose-600/90 text-white shadow-md">
                                      <Heart className="w-3 h-3 fill-current" />
                                    </span>
                                  )}
                                  {isInMyGotyTop && (
                                    <span
                                      className="p-1 rounded-md bg-amber-500 text-neutral-950 font-bold shadow-md text-[9px]"
                                      title={t.tga.inMyTopGotyBadge}
                                    >
                                      <Trophy className="w-3 h-3" />
                                    </span>
                                  )}
                                  {isPredicted && (
                                    <span className="p-1 rounded-md bg-amber-500/90 text-neutral-950 font-bold shadow-md ml-auto">
                                      <Trophy className="w-3 h-3 fill-current" />
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Infos et actions (adaptées au mode Archive vs Édition courante) */}
                            <div className="p-2.5 flex-1 flex flex-col justify-between">
                              <div>
                                {nominee.title.includes(' as ') && nominee.title.includes(' – ') ? (
                                  <div>
                                    <h4
                                      className="font-bold text-xs text-foreground line-clamp-1 hover:text-amber-500 transition-colors cursor-pointer"
                                      title={nominee.title}
                                      onClick={() => onOpenGameDetail?.(nominee.igdbId)}
                                    >
                                      {nominee.title.split(' – ')[0]}
                                    </h4>
                                    <p
                                      className="text-[10px] text-amber-500/90 dark:text-amber-400 font-medium line-clamp-1 cursor-pointer hover:underline mt-0.5"
                                      title={nominee.title.split(' – ')[1]}
                                      onClick={() => onOpenGameDetail?.(nominee.igdbId)}
                                    >
                                      {nominee.title.split(' – ')[1]}
                                    </p>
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
                                        className="w-full h-7 text-[10px] rounded-lg border-border hover:bg-muted font-medium flex items-center justify-center gap-1 text-muted-foreground hover:text-foreground"
                                      >
                                        {addingNomineeId === nominee.igdbId ? (
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                        ) : (
                                          <Plus className="w-3 h-3" />
                                        )}
                                        <span>{isEn ? 'Add to Library' : 'Ajouter à ma ludothèque'}</span>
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
                                    onClick={() =>
                                      handleVoteOfficial(category.slug, 'favorite', nominee.igdbId)
                                    }
                                    className={`flex-1 py-1 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 transition-all ${
                                      isFavorite
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'bg-muted text-muted-foreground hover:text-rose-600 dark:hover:text-rose-300 hover:bg-muted/80'
                                    }`}
                                    title={t.tga.heartPick}
                                  >
                                    <Heart
                                      className={`w-3 h-3 ${isFavorite ? 'fill-current' : ''}`}
                                    />
                                    <span className="hidden sm:inline">
                                      {isEn ? 'Heart' : 'Cœur'}
                                    </span>
                                  </button>

                                  <button
                                    onClick={() =>
                                      handleVoteOfficial(category.slug, 'prediction', nominee.igdbId)
                                    }
                                    className={`flex-1 py-1 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 transition-all ${
                                      isPredicted
                                        ? 'bg-amber-500 text-neutral-950 shadow-xs font-bold'
                                        : 'bg-muted text-muted-foreground hover:text-amber-600 dark:hover:text-amber-300 hover:bg-muted/80'
                                    }`}
                                    title={t.tga.predictionPick}
                                  >
                                    <Trophy
                                      className={`w-3 h-3 ${isPredicted ? 'fill-current' : ''}`}
                                    />
                                    <span className="hidden sm:inline">
                                      {isEn ? 'Bet' : 'Pari'}
                                    </span>
                                  </button>
                                </div>
                              )}

                              {/* Indicateur résultat en mode cérémonie pour l'édition courante */}
                              {!isArchiveYear && ceremonyMode && isPredicted && (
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
                  </div>
                );
              })}

              {/* Filigrane d'exportation officiel */}
              <div className="pt-4 border-t border-border dark:border-neutral-900 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {isEn
                    ? `TGA ${selectedYear} Official Grid • Generated on StageCleared.com`
                    : `Grille officielle TGA ${selectedYear} • Généré sur StageCleared.com`}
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

              <Badge
                variant="outline"
                className="text-xs border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold self-start sm:self-auto px-3 py-1"
              >
                {t.tga.hallOfFameStats(hallOfFameWinners.length, hallOfFameInLibraryCount)}
              </Badge>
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
                        loading="lazy"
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
                            className="w-full h-7 text-[10px] rounded-lg border-border hover:bg-muted font-medium flex items-center justify-center gap-1 text-muted-foreground hover:text-foreground"
                          >
                            {isAdding ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Plus className="w-3 h-3" />
                            )}
                            <span>{isEn ? 'Add to Library' : 'Ajouter à ma ludothèque'}</span>
                          </Button>
                        )}

                        <button
                          onClick={() => {
                            haptics.selection();
                            setSelectedYear(entry.year);
                            setActiveSubView('official');
                            setCeremonyMode(true);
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
                  ? `The Game Awards • Hall of Fame GOTY (2014 - 2025) • Generated on StageCleared.com`
                  : `The Game Awards • Hall of Fame GOTY (2014 - 2025) • Généré sur StageCleared.com`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Carte capturable du Palmarès Majeur HD (Format 16:9) */}
      <div
        ref={majorAwardsExportRef}
        style={{ width: '1200px' }}
        className="fixed -left-[9999px] top-0 bg-neutral-950 text-neutral-100 p-8 rounded-3xl border border-amber-500/30 shadow-2xl space-y-6 select-none"
      >
        {/* Header de la carte */}
        <div className="flex items-center justify-between border-b border-amber-500/20 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
                THE GAME AWARDS {selectedYear}
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 uppercase font-bold">
                  {isEn ? 'Official Palmarès' : 'Palmarès Majeur Officiel'}
                </span>
              </h2>
              <p className="text-xs text-neutral-400">
                {isEn
                  ? 'The most prestigious gaming honors of the year'
                  : 'Les distinctions suprêmes de l’industrie du jeu vidéo'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-sm font-black text-amber-400 tracking-wider">
              STAGECLEARED.COM
            </span>
            <p className="text-[10px] text-neutral-400">
              {isEn ? 'Personal Gaming Tracker' : 'Tracker Ludique & Palmarès'}
            </p>
          </div>
        </div>

        {/* Corps : Hero GOTY (gauche) + 6 à 8 Catégories majeures (droite) */}
        <div className="grid grid-cols-12 gap-6 items-stretch">
          {/* Colonne Hero : GOTY */}
          <div className="col-span-5 flex flex-col justify-between p-5 rounded-2xl bg-linear-to-b from-amber-500/15 via-neutral-900 to-neutral-900 border border-amber-500/40 shadow-lg">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-black uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
                  <Crown className="w-4 h-4 fill-amber-400" />
                  {isEn ? 'Game of the Year (GOTY)' : 'Jeu de l’Année (GOTY)'}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-500 text-neutral-950 font-black text-[10px]">
                  {selectedYear}
                </span>
              </div>

              {gotyWinner ? (
                <div className="space-y-3">
                  <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden shadow-2xl border border-white/10">
                    <img
                      src={gotyWinner.coverUrl}
                      alt={gotyWinner.title}
                      className="w-full h-full object-cover"
                      crossOrigin="anonymous"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-linear-to-t from-black/90 via-black/50 to-transparent">
                      <span className="px-2 py-0.5 rounded bg-amber-500 text-black font-black text-[10px] uppercase tracking-wider">
                        🏆 {isEn ? 'TGA Winner' : 'Lauréat GOTY'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-white line-clamp-2">
                      {gotyWinner.title}
                    </h3>
                    <p className="text-xs text-neutral-400 font-mono mt-0.5">
                      {isEn ? 'Official GOTY Winner' : 'Sacre absolu de l’année'} • {gotyWinner.releaseYear}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-neutral-400 text-xs">
                  {isEn ? 'Awaiting GOTY announcement' : 'En attente de l’annonce officielle'}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-amber-400/80">
              <span>The Game Awards Academy</span>
              <span>★ 100/100 Metacritic Tier</span>
            </div>
          </div>

          {/* Colonne droite : Catégories majeures */}
          <div className="col-span-7 grid grid-cols-2 gap-3">
            {majorAwards.map((cat) => {
              const winner = cat.nominees.find((n) => n.winner);
              const loc = getLocalizedCategory(cat.slug, cat.name, undefined, resolvedLanguage);
              const isNonGame = isNonGameCategory(cat.slug);

              return (
                <div
                  key={cat.slug}
                  className="p-3 rounded-xl bg-neutral-900/90 border border-neutral-800 flex items-center gap-3 shadow-xs"
                >
                  <div className="w-14 h-18 rounded-lg overflow-hidden shrink-0 bg-neutral-800 border border-white/5 relative">
                    {winner && winner.coverUrl && !winner.coverUrl.includes('nocover') && !isNonGame ? (
                      <img
                        src={winner.coverUrl}
                        alt={winner.title}
                        className="w-full h-full object-cover"
                        crossOrigin="anonymous"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-1 text-center bg-neutral-800">
                        <Trophy className="w-5 h-5 text-amber-400" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block truncate">
                      {loc.name}
                    </span>
                    <h4 className="text-xs font-bold text-white truncate mt-0.5" title={winner?.title}>
                      {winner ? (
                        winner.title.includes(' as ') && winner.title.includes(' – ')
                          ? winner.title.split(' – ')[0]
                          : winner.title
                      ) : (
                        <span className="text-neutral-500 font-normal italic">
                          {isEn ? 'Nominees announced' : 'En délibération'}
                        </span>
                      )}
                    </h4>
                    {winner && winner.title.includes(' as ') && winner.title.includes(' – ') && (
                      <p className="text-[9px] text-amber-300/80 truncate">
                        {winner.title.split(' – ')[1]}
                      </p>
                    )}
                    {winner && (
                      <span className="inline-block mt-1 px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-400 text-[9px] font-semibold border border-amber-500/30">
                        Lauréat {selectedYear}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer filigrane */}
        <div className="pt-3 border-t border-neutral-800 flex items-center justify-between text-[11px] text-neutral-400">
          <div className="flex items-center gap-2">
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span>#TheGameAwards • {selectedYear} Official Grid</span>
          </div>
          <span>Généré sur StageCleared.com • 100% Local-First Gaming Tracker</span>
        </div>
      </div>

      {/* Modal de Sélection du Format d'Export TGA */}
      {isExportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setIsExportModalOpen(false)}
        >
          <div
            className="bg-card border border-border rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <Share2 className="w-5 h-5 text-amber-500" />
                  {t.tga.exportModalTitle}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t.tga.exportModalSubtitle}
                </p>
              </div>
              <button
                onClick={() => setIsExportModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-sm p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              {/* Option 1 : Palmarès Majeur 16:9 (Recommandé) */}
              <div className="p-4 rounded-2xl border-2 border-amber-500/40 bg-amber-500/5 hover:border-amber-500 space-y-3 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-amber-500 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    {t.tga.exportMajorAwards}
                  </span>
                  <Badge variant="outline" className="text-[10px] border-amber-500/50 bg-amber-500/10 text-amber-500 font-bold">
                    {t.tga.majorAwardsLabel}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t.tga.majorAwardsDesc}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="sm"
                    onClick={() => {
                      if (majorAwardsExportRef.current) {
                        handleExportTarget(majorAwardsExportRef.current, `stagecleared-tga-${selectedYear}-major-awards`);
                      }
                    }}
                    disabled={isExporting}
                    className="flex-1 h-8 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs"
                  >
                    {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Download className="w-3.5 h-3.5 mr-1.5" />}
                    {t.tga.downloadImage}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (majorAwardsExportRef.current) {
                        handleCopyClipboardTarget(majorAwardsExportRef.current, `stagecleared-tga-${selectedYear}-major-awards`);
                      }
                    }}
                    disabled={isExporting}
                    className="h-8 rounded-xl border-border text-xs"
                  >
                    <Share2 className="w-3.5 h-3.5 mr-1.5" />
                    {t.tga.copyImage}
                  </Button>
                </div>
              </div>

              {/* Option 2 : Grille Complète (30+ catégories) */}
              <div className="p-4 rounded-2xl border border-border bg-card hover:border-border/80 space-y-3 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <History className="w-4 h-4 text-muted-foreground" />
                    {t.tga.exportFullGrid}
                  </span>
                  <Badge variant="outline" className="text-[10px] border-border text-muted-foreground">
                    {t.tga.fullGridLabel}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t.tga.fullGridDesc}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (officialExportRef.current) {
                        handleExportTarget(officialExportRef.current, `stagecleared-tga-${selectedYear}-full-grid`);
                      }
                    }}
                    disabled={isExporting}
                    className="flex-1 h-8 rounded-xl border-border text-xs"
                  >
                    {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Download className="w-3.5 h-3.5 mr-1.5" />}
                    {t.tga.downloadImage}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (officialExportRef.current) {
                        handleCopyClipboardTarget(officialExportRef.current, `stagecleared-tga-${selectedYear}-full-grid`);
                      }
                    }}
                    disabled={isExporting}
                    className="h-8 rounded-xl border-border text-xs"
                  >
                    <Share2 className="w-3.5 h-3.5 mr-1.5" />
                    {t.tga.copyImage}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

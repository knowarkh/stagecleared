import { useState, useRef, useEffect, useMemo } from 'react';
import { getTgaEdition, AVAILABLE_TGA_YEARS } from '@/data/tga';
import { getLocalizedCategory } from '@/lib/tga-constants';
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
} from 'lucide-react';
import type { NormalizedGame } from '@/types/igdb';
import type { UserGame } from '@/types/game';

interface TgaViewProps {
  onOpenGameDetail?: (igdbId: number) => void;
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

  // Mode de sous-onglet par défaut :
  // - Pour 2026 : 'pretenders' (course en cours)
  // - Pour les archives (2025, 2024...) : 'official' (palmarès scellé)
  const [activeSubView, setActiveSubView] = useState<'pretenders' | 'official'>(
    selectedYear === 2026 ? 'pretenders' : 'official'
  );

  const [ceremonyMode, setCeremonyMode] = useState<boolean>(selectedYear < 2026);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // Bascule de l'édition TGA (année)
  const handleSelectYear = (yr: number) => {
    haptics.selection();
    setSelectedYear(yr);
    setActiveSubView(yr === 2026 ? 'pretenders' : 'official');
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
  const pretendersExportRef = useRef<HTMLDivElement>(null);

  // Indexation des pronostics par catégorie
  const predictionsMap = useMemo(() => {
    return new Map(predictions?.map((p) => [p.categorySlug, p]) || []);
  }, [predictions]);

  // Chargement du flux des Prétendants GOTY via le proxy IGDB
  useEffect(() => {
    let isCancelled = false;

    async function fetchPretenders() {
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

  // Export d'image HD Retina
  const handleExportPng = async () => {
    const targetRef = activeSubView === 'official' ? officialExportRef : pretendersExportRef;
    if (!targetRef.current) return;
    setIsExporting(true);
    try {
      const fileName =
        activeSubView === 'official'
          ? `stagecleared-tga-${selectedYear}-grid`
          : `stagecleared-goty-pretenders-${selectedYear}`;

      const dataUrl = await captureElementToPng(targetRef.current, {
        fileName,
        pixelRatio: 2,
      });
      downloadDataUrl(dataUrl, `${fileName}.png`);
      haptics.success();
    } catch (err) {
      console.error('Erreur export TGA:', err);
      haptics.warning();
    } finally {
      setIsExporting(false);
    }
  };

  // Copie dans le presse-papier
  const handleCopyClipboard = async () => {
    const targetRef = activeSubView === 'official' ? officialExportRef : pretendersExportRef;
    if (!targetRef.current) return;
    setIsExporting(true);
    try {
      const fileName =
        activeSubView === 'official'
          ? `stagecleared-tga-${selectedYear}-grid`
          : `stagecleared-goty-pretenders-${selectedYear}`;

      const dataUrl = await captureElementToPng(targetRef.current, { pixelRatio: 2 });
      const copied = await copyImageToClipboard(dataUrl);
      haptics.success();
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
                {t.tga.title} {selectedYear}
              </h2>
              <Badge
                variant="outline"
                className="text-xs border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold"
              >
                {selectedYear === 2026
                  ? isEn
                    ? 'Race to GOTY'
                    : 'Course au GOTY'
                  : isEn
                  ? 'Official Archive'
                  : 'Palmarès Officiel'}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
              {activeSubView === 'pretenders'
                ? t.tga.pretendersSubtitle
                : t.tga.subtitle}
            </p>
          </div>

          {/* Actions d'export et Mode Cérémonie */}
          <div className="flex flex-wrap items-center gap-2">
            {activeSubView === 'official' && categories.length > 0 && (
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
          {/* Sous-onglets : Prétendants GOTY vs Grille Officielle */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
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
                {selectedYear === 2026 ? t.tga.tabOfficialGrid : t.tga.archiveBadge}
              </span>
              {categories.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-md text-[10px] bg-neutral-950/20 font-mono font-bold">
                  {categories.length}
                </span>
              )}
            </Button>
          </div>

          {/* Sélecteur d'Édition / Années disponibles */}
          <div className="flex items-center gap-1 self-start sm:self-auto bg-muted/60 p-1 rounded-xl border border-border">
            <span className="text-[10px] font-semibold text-muted-foreground px-1.5 flex items-center gap-1">
              <History className="w-3 h-3" />
              <span className="hidden sm:inline">{t.tga.editionSelector} :</span>
            </span>
            {AVAILABLE_TGA_YEARS.map((yr) => (
              <button
                key={yr}
                onClick={() => handleSelectYear(yr)}
                className={`px-2 py-0.5 rounded-lg text-xs font-semibold transition-all ${
                  selectedYear === yr
                    ? 'bg-card text-foreground shadow-xs font-bold'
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

          {/* Bannière récapitulative Mode Cérémonie */}
          {categories.length > 0 && ceremonyMode && (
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

                        let borderClass =
                          'border-border bg-card dark:border-neutral-800/80 dark:bg-neutral-900/40 shadow-xs';
                        if (ceremonyMode) {
                          if (isWinner) {
                            borderClass =
                              'border-amber-500/80 bg-amber-500/15 dark:bg-amber-950/20 shadow-md shadow-amber-500/10';
                          } else if (isPredicted && !isWinner) {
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
                            {/* Image de jaquette */}
                            <div className="relative aspect-[3/4] w-full bg-muted dark:bg-neutral-900 overflow-hidden">
                              <img
                                src={nominee.coverUrl}
                                alt={nominee.title}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />

                              {/* Badges de vote actif */}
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

                              {/* Badge Gagnant en Mode Cérémonie */}
                              {ceremonyMode && isWinner && (
                                <div className="absolute inset-x-0 bottom-0 py-1 bg-amber-500 text-neutral-950 text-[10px] font-bold text-center tracking-wider uppercase flex items-center justify-center gap-1 shadow-sm">
                                  <Trophy className="w-3 h-3" /> {isEn ? 'TGA Winner' : 'Lauréat TGA'}
                                </div>
                              )}
                            </div>

                            {/* Infos et boutons de vote */}
                            <div className="p-2.5 flex-1 flex flex-col justify-between">
                              <div>
                                <h4
                                  className="font-semibold text-xs text-foreground line-clamp-1 cursor-pointer hover:text-amber-500 transition-colors"
                                  title={nominee.title}
                                  onClick={() => onOpenGameDetail?.(nominee.igdbId)}
                                >
                                  {nominee.title}
                                </h4>
                                <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono mt-0.5">
                                  <span>{nominee.releaseYear}</span>
                                  {localUserGame && localUserGame.rating > 0 && (
                                    <span className="font-bold text-foreground">
                                      ★ {localUserGame.rating}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Boutons Double-Vote */}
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

                              {/* Indicateur résultat en mode cérémonie */}
                              {ceremonyMode && isPredicted && (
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
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { StatusDot, STATUS_DOT_VARIANTS } from '@/components/ui/status-dot';
import { GameRatingGauge } from './game-rating-gauge';
import { GameDeleteConfirmDialog } from './game-delete-confirm-dialog';
import { updateGame, deleteGame } from '@/db/operations';
import { getIgdbGameById } from '@/services/igdb';
import { buildIgdbMetadataPatch, hasValidCriticRating } from '@/lib/igdb-utils';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { useTranslation } from '@/lib/i18n';
import {
  formatFlexibleCompletedDate,
  parseFlexibleCompletedDate,
  buildFlexibleCompletedDate,
  getMonthsList,
} from '@/lib/date-utils';
import { APP_PLATFORMS, type UserGame, type GameStatus } from '@/types/game';
import {
  Calendar,
  Clock,
  Trophy,
  Trash2,
  Save,
  CheckCircle2,
  Gamepad,
  Sparkles,
  Plus,
  Pencil,
  Building2,
  Laptop,
  CalendarCheck,
  Quote,
  X,
  Star,
  Loader2,
} from 'lucide-react';

interface GameDetailDialogProps {
  game: UserGame | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated?: () => void;
  onDeleted?: () => void;
}

interface GameDetailContentProps {
  game: UserGame;
  onOpenChange: (open: boolean) => void;
  onUpdated?: () => void;
  onDeleted?: () => void;
}

const LIBRARY_TRANSITION_STATUSES: ReadonlySet<GameStatus> = new Set([
  'playing',
  'backlog',
  'completed',
  'mastered',
]);

function needsSilentIgdbEnrichment(game: UserGame): boolean {
  return (
    Boolean(game.igdbId) &&
    (!hasValidCriticRating(game.criticRating) ||
      !game.releaseDateUnix ||
      !game.developers?.length ||
      !game.publishers?.length ||
      !game.genres?.length)
  );
}

function GameDetailContent({
  game,
  onOpenChange,
  onUpdated,
  onDeleted,
}: GameDetailContentProps) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';

  // État local du jeu (permet d'actualiser immédiatement la vue consultation après édition ou auto-enrichissement)
  const [currentGame, setCurrentGame] = useState<UserGame>(game);

  // Mode consultation (readonly) par défaut
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);

  // Formulaire d'édition (initialisé à partir de currentGame)
  const [rating, setRating] = useState<number>(currentGame.rating || 0);
  const [status, setStatus] = useState<GameStatus>(currentGame.status);
  const [platform, setPlatform] = useState<string>(currentGame.platform || 'PC');
  const [hoursPlayed, setHoursPlayed] = useState<number>(currentGame.hoursPlayed || 0);

  // Date flexible (année + mois optionnel)
  const parsedDate = parseFlexibleCompletedDate(currentGame.completedAt);
  const [completedYear, setCompletedYear] = useState<string>(parsedDate.year);
  const [completedMonth, setCompletedMonth] = useState<string>(parsedDate.month);

  const [userReview, setUserReview] = useState<string>(currentGame.userReview || '');
  const [isGotyCandidate, setIsGotyCandidate] = useState<boolean>(Boolean(currentGame.isGotyCandidate));

  // Liste des statuts traduits
  const allStatuses: Array<{ id: GameStatus; label: string }> = [
    { id: 'playing', label: t.status.playing },
    { id: 'completed', label: t.status.completed },
    { id: 'mastered', label: t.status.mastered },
    { id: 'backlog', label: t.status.backlog },
    { id: 'wishlist', label: isEn ? 'Wishlist (Radar)' : 'Wishlist (Radar)' },
    { id: 'dropped', label: t.status.dropped },
  ];

  // Liste des années disponibles pour le sélecteur souple (de l'année prochaine jusqu'à 1980)
  const currentYearNum = new Date().getFullYear();
  const availableYears = Array.from(
    { length: currentYearNum - 1980 + 2 },
    (_, i) => currentYearNum + 1 - i
  );
  const monthsList = getMonthsList(resolvedLanguage);

  // État pour la synchronisation manuelle à la demande
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const hasMissingCredits = !currentGame.developers?.length || !currentGame.publishers?.length;
  const hasMissingCriticRating = !hasValidCriticRating(currentGame.criticRating);
  const hasMissingReleaseDate = !currentGame.releaseDateUnix;
  const isWishlistGame = currentGame.status === 'wishlist';
  const showIgdbSyncBanner =
    Boolean(currentGame.igdbId) &&
    (hasMissingCredits || hasMissingCriticRating || hasMissingReleaseDate || isWishlistGame);

  const igdbSyncPromptText =
    hasMissingCredits && hasMissingCriticRating
      ? isEn
        ? 'Missing credits or press score?'
        : 'Crédits ou note presse incomplets ?'
      : hasMissingCredits
      ? isEn
        ? 'Missing credits from IGDB?'
        : 'Crédits créatifs incomplets ?'
      : hasMissingCriticRating
      ? isEn
        ? 'Missing IGDB press score?'
        : 'Note presse IGDB manquante ?'
      : isEn
      ? 'Refresh release date & IGDB info?'
      : 'Actualiser la date et les infos IGDB ?';

  // Enrichissement silencieux non bloquant lors du passage Wishlist (Radar) -> Ludothèque
  const enrichGameAfterWishlistTransition = async (savedGame: UserGame) => {
    if (!savedGame.id || !savedGame.igdbId) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    try {
      const fresh = await getIgdbGameById(savedGame.igdbId);
      if (!fresh) return;

      const patch = buildIgdbMetadataPatch(savedGame, fresh, {
        refreshReleaseInfo: true,
        refreshCriticRating: true,
      });

      if (Object.keys(patch).length === 0) return;

      await updateGame(savedGame.id, patch);

      if (isMountedRef.current) {
        setCurrentGame((prev) => ({
          ...prev,
          ...patch,
          updatedAt: Date.now(),
        }));
        onUpdated?.();
      }
    } catch (err) {
      // Échec réseau silencieux pour préserver la fluidité Local-First et le mode hors-ligne
      console.warn(`Enrichissement IGDB silencieux ignoré pour ${savedGame.title}:`, err);
    }
  };

  // Synchronisation unitaire manuelle avec IGDB (à la demande du joueur)
  const handleSyncMetadata = async () => {
    if (!currentGame.igdbId) return;
    setIsSyncing(true);
    haptics.selection();
    try {
      const fresh = await getIgdbGameById(currentGame.igdbId);
      if (!fresh) {
        toast.error(isEn ? 'Failed to fetch from IGDB' : 'Échec de synchronisation IGDB');
        return;
      }

      const patch = buildIgdbMetadataPatch(currentGame, fresh, {
        refreshReleaseInfo: true,
        refreshCriticRating: true,
      });

      if (Object.keys(patch).length === 0) {
        toast.info(isEn ? 'Already up to date on IGDB' : 'Déjà à jour sur IGDB', {
          description: isEn
            ? 'No new metadata or press score available yet.'
            : 'Aucune nouvelle métadonnée ou note presse disponible pour le moment.',
        });
        return;
      }

      if (currentGame.id) {
        await updateGame(currentGame.id, patch);
      }

      if (isMountedRef.current) {
        setCurrentGame((prev) => ({
          ...prev,
          ...patch,
          updatedAt: Date.now(),
        }));
        onUpdated?.();
      }

      haptics.success();
      toast.success(isEn ? 'Metadata updated from IGDB' : 'Métadonnées synchronisées depuis IGDB', {
        description: currentGame.title,
      });
    } catch {
      toast.error(isEn ? 'Failed to fetch from IGDB' : 'Échec de synchronisation IGDB');
    } finally {
      if (isMountedRef.current) {
        setIsSyncing(false);
      }
    }
  };

  // Bascule vers le mode édition en réinitialisant le formulaire avec les valeurs actuelles
  const handleStartEditing = () => {
    haptics.selection();
    setRating(currentGame.rating || 0);
    setStatus(currentGame.status);
    setPlatform(currentGame.platform || 'PC');
    setHoursPlayed(currentGame.hoursPlayed || 0);
    const pd = parseFlexibleCompletedDate(currentGame.completedAt);
    setCompletedYear(pd.year);
    setCompletedMonth(pd.month);
    setUserReview(currentGame.userReview || '');
    setIsGotyCandidate(Boolean(currentGame.isGotyCandidate));
    setIsEditing(true);
  };

  // Annulation de l'édition
  const handleCancelEditing = () => {
    haptics.selection();
    setIsEditing(false);
  };

  // Changement de statut en mode édition avec auto-remplissage souple si complété
  const handleStatusChange = (newStatus: GameStatus) => {
    setStatus(newStatus);
    if ((newStatus === 'completed' || newStatus === 'mastered') && !completedYear) {
      const now = new Date();
      setCompletedYear(String(now.getFullYear()));
      setCompletedMonth(String(now.getMonth() + 1).padStart(2, '0'));
    }
  };

  // Enregistrement des modifications dans Dexie
  const handleSave = async () => {
    if (!currentGame.id) return;
    try {
      const previousStatus = currentGame.status;
      const formattedCompletedAt = buildFlexibleCompletedDate(completedYear, completedMonth);

      const updatedFields: Partial<Omit<UserGame, 'id' | 'createdAt' | 'updatedAt'>> = {
        rating,
        status,
        platform,
        hoursPlayed: Math.max(0, hoursPlayed),
        completedAt: formattedCompletedAt,
        userReview: userReview.trim() || undefined,
        isGotyCandidate,
      };

      await updateGame(currentGame.id, updatedFields);

      // Mise à jour de l'état local pour rafraîchir immédiatement la vue consultation
      const updatedGame: UserGame = {
        ...currentGame,
        ...updatedFields,
        updatedAt: Date.now(),
      };
      setCurrentGame(updatedGame);

      haptics.success();
      setIsSaved(true);

      toast.success(t.gameDetail.saveSuccess, {
        description: currentGame.title,
        imageUrl: currentGame.coverUrl,
      });

      onUpdated?.();

      // Transition Wishlist -> Ludothèque : enrichissement silencieux en arrière-plan si note presse/métadonnées manquantes
      if (
        previousStatus === 'wishlist' &&
        LIBRARY_TRANSITION_STATUSES.has(status) &&
        needsSilentIgdbEnrichment(updatedGame)
      ) {
        void enrichGameAfterWishlistTransition(updatedGame);
      }

      // Repasse immédiatement en mode consultation propre
      setTimeout(() => {
        if (isMountedRef.current) {
          setIsSaved(false);
          setIsEditing(false);
        }
      }, 250);
    } catch (err) {
      console.error('Erreur mise à jour jeu:', err);
      haptics.warning();
      toast.error(isEn ? 'Error saving changes' : 'Erreur lors de l\'enregistrement', {
        description: isEn ? 'Failed to save changes.' : 'Impossible de sauvegarder les modifications.',
      });
    }
  };

  // Suppression
  const handleDeleteClick = () => {
    if (!currentGame.id) return;
    setConfirmDeleteOpen(true);
  };

  const handleExecuteDelete = async () => {
    if (!currentGame.id) return;
    try {
      await deleteGame(currentGame.id);
      haptics.success();
      toast.info(t.library.deleteSuccessToast, {
        description: currentGame.title,
      });
      onDeleted?.();
      onOpenChange(false);
    } catch (err) {
      console.error('Erreur suppression:', err);
      toast.error(t.common.error);
    }
  };

  return (
    <>
      {/* ─────────────────────────────────────────────────────────────
          MODE CONSULTATION (READONLY PAR DÉFAUT)
         ───────────────────────────────────────────────────────────── */}
      {!isEditing ? (
        <>
          {/* Header Hero Consultation */}
          <DialogHeader className="p-4 pr-12 sm:p-6 sm:pr-14 border-b border-border bg-gradient-to-b from-muted/50 to-muted/20">
            <div className="flex gap-4 sm:gap-5 items-start">
              {/* Jaquette HD Retina avec bordure soignée */}
              <div className="relative shrink-0 group">
                <img
                  src={currentGame.coverUrl}
                  alt={currentGame.title}
                  className="w-20 h-28 sm:w-24 sm:h-34 object-cover rounded-2xl bg-muted shadow-2xl border border-border/80"
                />
              </div>

              {/* Titre, Métadonnées & Badges */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <DialogTitle className="text-lg sm:text-2xl font-black tracking-tight text-foreground leading-snug">
                      {currentGame.title}
                    </DialogTitle>
                  </div>
                </div>

                {/* Studios de développement & Éditeur (Ligne Header lisible) */}
                {(Boolean(currentGame.developers?.length) || Boolean(currentGame.publishers?.length)) && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs mt-1.5">
                    {currentGame.developers && currentGame.developers.length > 0 && (
                      <span className="flex items-center gap-1.5 text-foreground font-semibold">
                        <Laptop className="w-3.5 h-3.5 text-brand shrink-0" />
                        <span className="truncate">{currentGame.developers.join(', ')}</span>
                      </span>
                    )}

                    {currentGame.publishers && currentGame.publishers.length > 0 && (
                      <span className="flex items-center gap-1.5 text-muted-foreground font-medium">
                        <Building2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate">{currentGame.publishers.join(', ')}</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Badges : Année, Statut & Plateforme */}
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-2.5">
                  <Badge
                    variant="readonly"
                    className="text-xs font-mono font-bold border-border bg-muted/60 text-muted-foreground rounded-lg"
                  >
                    {currentGame.releaseYear}
                  </Badge>

                  <Badge className="bg-card border-border text-foreground px-2.5 py-0.5 rounded-lg flex items-center gap-1.5 font-semibold text-xs shadow-xs">
                    <StatusDot
                      variant={STATUS_DOT_VARIANTS[currentGame.status]}
                      size="sm"
                      pulse={currentGame.status === 'playing'}
                    />
                    <span>
                      {allStatuses.find((s) => s.id === currentGame.status)?.label || currentGame.status}
                    </span>
                  </Badge>

                  <Badge className="bg-muted/70 border-border text-muted-foreground px-2 py-0.5 rounded-lg flex items-center gap-1 font-medium text-xs">
                    <Gamepad className="w-3 h-3 text-muted-foreground" />
                    <span>{currentGame.platform}</span>
                  </Badge>
                </div>

                {/* Genres */}
                {currentGame.genres && currentGame.genres.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {currentGame.genres.slice(0, 4).map((genre) => (
                      <Badge
                        key={genre}
                        variant="readonly"
                        className="text-[10px] sm:text-[11px] font-medium px-2 py-0.5 rounded-md bg-muted/50 border border-border/80 text-muted-foreground"
                      >
                        {genre}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </DialogHeader>

          {/* Corps Consultation (Centré sur les métriques essentielles pour passionnés) */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
            {/* Section Double Jauge Centésimale & Divergence Critique */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <span>{isEn ? 'Rating & Critical Divergence' : 'Notation Centésimale & Écart Presse'}</span>
              </h4>

              {currentGame.rating > 0 ? (
                <GameRatingGauge
                  playerRating={currentGame.rating}
                  criticRating={
                    hasValidCriticRating(currentGame.criticRating)
                      ? currentGame.criticRating
                      : undefined
                  }
                  isEditable={false}
                />
              ) : (
                <div className="p-4 rounded-2xl bg-muted/20 border border-dashed border-border flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Star className="w-4 h-4 text-amber-400" />
                      <span>{t.gameDetail.notRatedYet}</span>
                    </p>
                    {hasValidCriticRating(currentGame.criticRating) ? (
                      <p className="text-[11px] text-muted-foreground">
                        {isEn ? 'Press Score: ' : 'Note Presse IGDB : '}
                        <span className="font-bold text-foreground">{currentGame.criticRating}/100</span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        {isEn ? 'Give your personal score from 0 to 100.' : 'Attribuez votre note personnelle de 0 à 100.'}
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleStartEditing}
                    className="rounded-xl text-xs font-semibold h-8 border-brand/40 text-brand hover:bg-brand/10 shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5 mr-1.5" />
                    <span>{t.gameDetail.rateGamePrompt}</span>
                  </Button>
                </div>
              )}

              {/* Bouton d'enrichissement manuel si note presse, crédits ou date IGDB manquants / wishlist */}
              {showIgdbSyncBanner && (
                <div className="px-3.5 py-2.5 rounded-xl bg-muted/25 border border-border/70 flex items-center justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground">{igdbSyncPromptText}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleSyncMetadata}
                    disabled={isSyncing}
                    className="h-7 text-[11px] px-2.5 rounded-lg border-brand/40 text-brand hover:bg-brand/10 shrink-0"
                  >
                    {isSyncing ? (
                      <>
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                        <span>{isEn ? 'Syncing...' : 'Synchronisation...'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3 mr-1" />
                        <span>{isEn ? 'Sync with IGDB' : 'Synchroniser IGDB'}</span>
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>

            {/* Grille de statistiques : Temps de jeu, Date de complétion, Date de sortie */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Date de complétion flexible */}
              <div className="p-3.5 rounded-2xl bg-muted/30 border border-border/80 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center shrink-0 text-muted-foreground">
                  <CalendarCheck className="w-4 h-4 text-brand" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t.gameDetail.completedDateLabel}
                  </p>
                  <p className="text-xs font-bold text-foreground truncate mt-0.5">
                    {currentGame.completedAt
                      ? formatFlexibleCompletedDate(currentGame.completedAt, resolvedLanguage)
                      : currentGame.status === 'completed' || currentGame.status === 'mastered'
                      ? t.common.notRecorded
                      : isEn
                      ? 'Not finished'
                      : 'Non terminé'}
                  </p>
                </div>
              </div>

              {/* Temps de jeu */}
              <div className="p-3.5 rounded-2xl bg-muted/30 border border-border/80 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center shrink-0 text-muted-foreground">
                  <Clock className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t.gameDetail.hoursPlayed}
                  </p>
                  <p className="text-xs font-bold text-foreground truncate mt-0.5">
                    {currentGame.hoursPlayed > 0 ? `${currentGame.hoursPlayed} h` : t.common.notRecorded}
                  </p>
                </div>
              </div>

              {/* Date de sortie */}
              <div className="p-3.5 rounded-2xl bg-muted/30 border border-border/80 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center shrink-0 text-muted-foreground">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t.gameDetail.releaseDate}
                  </p>
                  <p className="text-xs font-bold text-foreground truncate mt-0.5">
                    {currentGame.releaseDateText || currentGame.releaseYear || t.common.unspecified}
                  </p>
                </div>
              </div>
            </div>

            {/* Candidat GOTY Personnel (si sélectionné) */}
            {currentGame.isGotyCandidate && (
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/15 via-amber-500/10 to-yellow-500/15 border border-amber-500/40 shadow-sm flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-neutral-950 flex items-center justify-center shrink-0 shadow-md shadow-amber-500/20">
                  <Trophy className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-bold text-foreground">
                      {t.gameDetail.gotyCandidateBadge}
                    </span>
                    <Badge className="bg-amber-500 text-neutral-950 font-extrabold text-[10px] px-1.5 py-0 rounded-md">
                      TOP 10
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {isEn
                      ? 'Preselected in your contenders for the annual Game of the Year retrospective.'
                      : 'Présélectionné dans vos prétendants pour le Bilan Annuel et Top 10 Game of the Year.'}
                  </p>
                </div>
              </div>
            )}

            {/* Micro-critique / Avis personnel */}
            {currentGame.userReview && (
              <div className="p-4 rounded-2xl bg-muted/30 border border-border/80 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Quote className="w-3.5 h-3.5 text-brand" />
                  <span>{t.gameDetail.userReview}</span>
                </h4>
                <p className="text-xs sm:text-sm text-foreground/95 italic leading-relaxed whitespace-pre-wrap pl-2 border-l-2 border-brand/60">
                  « {currentGame.userReview} »
                </p>
              </div>
            )}

            {/* Carte Équipe de Création (Studios & Éditeur à la fin de la fiche) */}
            <div className="p-4 rounded-2xl bg-muted/30 border border-border/80 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Studio(s) de développement */}
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center shrink-0 text-brand">
                  <Laptop className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t.gameDetail.developersLabel}
                  </p>
                  {currentGame.developers && currentGame.developers.length > 0 ? (
                    <p className="text-xs sm:text-sm font-bold text-foreground mt-0.5 leading-snug">
                      {currentGame.developers.join(', ')}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground mt-0.5 italic">
                      {t.common.unspecified}
                    </p>
                  )}
                </div>
              </div>

              {/* Éditeur */}
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center shrink-0 text-indigo-400">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t.gameDetail.publisherLabel}
                  </p>
                  {currentGame.publishers && currentGame.publishers.length > 0 ? (
                    <p className="text-xs sm:text-sm font-bold text-foreground mt-0.5 leading-snug">
                      {currentGame.publishers.join(', ')}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground mt-0.5 italic">
                      {t.common.unspecified}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Footer Consultation : Supprimer & Modifier */}
          <div className="p-4 sm:p-5 border-t border-border bg-muted/30 flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleDeleteClick}
              className="h-10 px-3.5 rounded-xl text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>{t.gameDetail.deleteButton}</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={handleStartEditing}
              style={{ background: 'var(--brand-gradient)' }}
              className="h-10 px-5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-brand/25 transition-all active:scale-95 cursor-pointer text-white border border-white/10 hover:opacity-95"
            >
              <Pencil className="w-4 h-4" />
              <span>{t.gameDetail.editButton}</span>
            </Button>
          </div>
        </>
      ) : (
        /* ─────────────────────────────────────────────────────────────
            MODE ÉDITION
           ───────────────────────────────────────────────────────────── */
        <>
          {/* Header Mode Édition */}
          <DialogHeader className="p-4 pr-12 sm:p-6 sm:pr-14 border-b border-border bg-muted/30">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={currentGame.coverUrl}
                  alt={currentGame.title}
                  className="w-12 h-16 sm:w-14 sm:h-20 object-cover rounded-xl bg-muted shadow-md border border-border shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <DialogTitle className="text-base sm:text-lg font-extrabold tracking-tight text-foreground truncate">
                      {currentGame.title}
                    </DialogTitle>
                    <Badge className="bg-brand/15 text-brand border-brand/30 text-[10px] font-bold px-2 py-0.5 rounded-md">
                      {t.gameDetail.editTitle}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {isEn ? 'Modify your rating, status and completion dates.' : 'Ajustez votre note, statut et date de fin.'}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCancelEditing}
                className="h-8 px-2.5 rounded-lg text-xs text-muted-foreground hover:text-foreground hidden sm:flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t.gameDetail.cancelButton}</span>
              </Button>
            </div>
          </DialogHeader>

          {/* Corps Formulaire d'Édition */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* COLONNE GAUCHE (Desktop) : Slider Notation & Micro-Critique */}
              <div className="md:col-span-7 space-y-6">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                    <span>{isEn ? '100-Point Rating & Critical Divergence' : 'Notation Centésimale & Écart Presse'}</span>
                  </h4>
                  <GameRatingGauge
                    playerRating={rating}
                    criticRating={
                      hasValidCriticRating(currentGame.criticRating)
                        ? currentGame.criticRating
                        : undefined
                    }
                    isEditable={true}
                    onRatingChange={setRating}
                  />
                </div>

                {/* Micro-critique personnelle */}
                <div className="space-y-2">
                  <label
                    htmlFor="user-review-input"
                    className="text-xs font-semibold text-foreground flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-brand" />
                    <span>{t.gameDetail.userReview} :</span>
                  </label>
                  <textarea
                    id="user-review-input"
                    rows={4}
                    value={userReview}
                    onChange={(e) => setUserReview(e.target.value)}
                    placeholder={t.gameDetail.reviewPlaceholder}
                    className="w-full rounded-2xl bg-muted/40 border border-border text-foreground text-base sm:text-xs p-3.5 placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40 focus:border-brand shadow-inner transition-all"
                  />
                </div>
              </div>

              {/* COLONNE DROITE (Desktop) : Statut, Plateforme, Date Flexible, GOTY */}
              <div className="md:col-span-5 space-y-6">
                {/* Statut du cycle de vie */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t.gameDetail.statusLabel}
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {allStatuses.map((st) => {
                      const isSelected = status === st.id;
                      return (
                        <Button
                          key={st.id}
                          type="button"
                          size="sm"
                          variant={isSelected ? 'default' : 'outline'}
                          onClick={() => handleStatusChange(st.id)}
                          className={`h-9 text-xs justify-start px-3 rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
                            isSelected
                              ? 'bg-brand hover:brightness-110 text-white font-semibold shadow-md shadow-brand/20'
                              : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted'
                          }`}
                        >
                          <StatusDot
                            variant={STATUS_DOT_VARIANTS[st.id]}
                            size="sm"
                            pulse={st.id === 'playing' && isSelected}
                          />
                          <span className="truncate">{st.label}</span>
                        </Button>
                      );
                    })}
                  </div>
                </div>

                {/* Support / Plateforme */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Gamepad className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>{t.gameDetail.platformLabel} :</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {APP_PLATFORMS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPlatform(p)}
                        className={`text-xs px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer ${
                          platform === p
                            ? 'bg-foreground text-background font-semibold border-foreground shadow-sm'
                            : 'bg-card border-border text-muted-foreground hover:text-foreground hover:bg-muted'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Temps de jeu */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="hours-played-input"
                      className="text-xs font-semibold text-foreground flex items-center gap-1.5"
                    >
                      <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>{t.gameDetail.hoursPlayed} :</span>
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setHoursPlayed((prev) => Math.max(0, prev - 1))}
                        className="px-2 py-0.5 text-[11px] rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        -1h
                      </button>
                      <button
                        type="button"
                        onClick={() => setHoursPlayed((prev) => prev + 1)}
                        className="px-2 py-0.5 text-[11px] rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        +1h
                      </button>
                      <button
                        type="button"
                        onClick={() => setHoursPlayed((prev) => prev + 5)}
                        className="px-2 py-0.5 text-[11px] rounded-lg bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        +5h
                      </button>
                    </div>
                  </div>
                  <Input
                    id="hours-played-input"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={hoursPlayed || ''}
                    onChange={(e) => setHoursPlayed(parseInt(e.target.value, 10) || 0)}
                    placeholder="Ex: 45"
                    className="bg-muted/50 border-border text-foreground h-10 sm:h-9 rounded-xl"
                  />
                </div>

                {/* Sélecteur souple "Terminé le" (Année obligatoire si rempli, Mois optionnel) */}
                <div className="space-y-2 p-3.5 rounded-2xl bg-muted/30 border border-border/80">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <CalendarCheck className="w-3.5 h-3.5 text-brand" />
                      <span>{t.gameDetail.completedDateLabel} :</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const now = new Date();
                          setCompletedYear(String(now.getFullYear()));
                          setCompletedMonth(String(now.getMonth() + 1).padStart(2, '0'));
                        }}
                        className="text-[11px] font-semibold text-brand hover:underline cursor-pointer"
                      >
                        {t.gameDetail.quickFillToday}
                      </button>
                      {(Boolean(completedYear) || Boolean(completedMonth)) && (
                        <button
                          type="button"
                          onClick={() => {
                            setCompletedYear('');
                            setCompletedMonth('');
                          }}
                          className="text-[11px] text-muted-foreground hover:text-rose-400 cursor-pointer"
                        >
                          {t.gameDetail.clearDate}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {/* Année */}
                    <div>
                      <label className="text-[10px] font-medium text-muted-foreground block mb-1">
                        {t.gameDetail.flexibleYearLabel}
                      </label>
                      <select
                        value={completedYear}
                        onChange={(e) => setCompletedYear(e.target.value)}
                        className="w-full h-10 sm:h-9 px-2.5 rounded-xl bg-card border border-border text-foreground text-xs font-semibold focus:ring-2 focus:ring-brand/40 focus:outline-none cursor-pointer"
                      >
                        <option value="">{isEn ? '-- Select year --' : '-- Année --'}</option>
                        {availableYears.map((y) => (
                          <option key={y} value={String(y)}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Mois optionnel */}
                    <div>
                      <label className="text-[10px] font-medium text-muted-foreground block mb-1">
                        {t.gameDetail.flexibleMonthLabel}
                      </label>
                      <select
                        value={completedMonth}
                        onChange={(e) => setCompletedMonth(e.target.value)}
                        disabled={!completedYear}
                        className="w-full h-10 sm:h-9 px-2.5 rounded-xl bg-card border border-border text-foreground text-xs font-semibold focus:ring-2 focus:ring-brand/40 focus:outline-none disabled:opacity-40 cursor-pointer"
                      >
                        <option value="">{t.gameDetail.noMonth}</option>
                        {monthsList.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Aperçu en direct */}
                  {completedYear && (
                    <p className="text-[11px] text-muted-foreground pt-1">
                      {isEn ? 'Preview: ' : 'Affichage : '}
                      <span className="text-foreground font-semibold">
                        {formatFlexibleCompletedDate(
                          buildFlexibleCompletedDate(completedYear, completedMonth),
                          resolvedLanguage
                        )}
                      </span>
                    </p>
                  )}
                </div>

                {/* Carte Toggle Candidat GOTY Personnel */}
                <div
                  onClick={() => {
                    haptics.toggle();
                    setIsGotyCandidate(!isGotyCandidate);
                  }}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-center justify-between gap-3.5 ${
                    isGotyCandidate
                      ? 'bg-gradient-to-br from-amber-500/15 via-amber-500/10 to-yellow-500/15 border-amber-500/50 shadow-md shadow-amber-500/10 ring-1 ring-amber-500/30'
                      : 'bg-muted/40 border-border hover:border-amber-500/30 hover:bg-muted/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all ${
                        isGotyCandidate
                          ? 'bg-amber-500 text-neutral-950 shadow-lg shadow-amber-500/30 rotate-[-4deg] scale-105'
                          : 'bg-muted border border-border text-muted-foreground'
                      }`}
                    >
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-bold text-foreground truncate">
                          {t.gameDetail.gotyCandidateBadge}
                        </span>
                        {isGotyCandidate && (
                          <Badge className="bg-amber-500 text-neutral-950 font-extrabold text-[10px] px-1.5 py-0 rounded-md">
                            TOP 10
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                        {isGotyCandidate
                          ? isEn
                            ? 'Preselected for your annual Top 10 retrospective.'
                            : 'Présélectionné pour votre rétrospective & Top 10 annuel.'
                          : isEn
                          ? 'Include this title in your contenders for the annual Top 10.'
                          : 'Inclure ce titre dans vos prétendants au Top 10 annuel.'}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant={isGotyCandidate ? 'default' : 'outline'}
                      className={`h-8 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                        isGotyCandidate
                          ? 'bg-amber-500 hover:bg-amber-400 text-neutral-950 shadow-sm'
                          : 'border-border bg-card text-muted-foreground hover:text-foreground'
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        haptics.toggle();
                        setIsGotyCandidate(!isGotyCandidate);
                      }}
                    >
                      {isGotyCandidate ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-neutral-950" />
                          <span>{isEn ? 'Selected' : 'Sélectionné'}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Add' : 'Ajouter'}</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Mode Édition : Annuler & Enregistrer */}
          <div className="p-4 sm:p-5 border-t border-border bg-muted/30 flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCancelEditing}
              className="h-10 px-4 rounded-xl text-xs font-semibold border-border hover:bg-muted text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{t.gameDetail.cancelButton}</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              style={{ background: isSaved ? undefined : 'var(--brand-gradient)' }}
              className={`h-10 px-5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-md shadow-brand/25 transition-all active:scale-95 cursor-pointer text-white border border-white/10 ${
                isSaved ? 'bg-emerald-600' : 'bg-primary hover:opacity-95'
              }`}
            >
              {isSaved ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isEn ? 'Saved!' : 'Enregistré !'}</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{t.common.save}</span>
                </>
              )}
            </Button>
          </div>
        </>
      )}

      {/* Modal de confirmation de suppression */}
      <GameDeleteConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        game={currentGame}
        onConfirm={handleExecuteDelete}
      />
    </>
  );
}

export function GameDetailDialog({
  game,
  open,
  onOpenChange,
  onUpdated,
  onDeleted,
}: GameDetailDialogProps) {
  if (!game) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        mobileSheet
        className="w-full sm:max-w-3xl lg:max-w-4xl max-h-[92dvh] sm:max-h-[90dvh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border shadow-2xl rounded-t-3xl sm:rounded-3xl"
      >
        <GameDetailContent
          key={game.id}
          game={game}
          onOpenChange={onOpenChange}
          onUpdated={onUpdated}
          onDeleted={onDeleted}
        />
      </DialogContent>
    </Dialog>
  );
}

import { useState } from 'react';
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
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { useTranslation } from '@/lib/i18n';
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

function GameDetailContent({
  game,
  onOpenChange,
  onUpdated,
  onDeleted,
}: GameDetailContentProps) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';

  const allStatuses: Array<{ id: GameStatus; label: string }> = [
    { id: 'playing', label: t.status.playing },
    { id: 'completed', label: t.status.completed },
    { id: 'mastered', label: t.status.mastered },
    { id: 'backlog', label: t.status.backlog },
    { id: 'wishlist', label: t.status.wishlist },
    { id: 'dropped', label: t.status.dropped },
  ];

  // Initialisation directe sans useEffect grâce au 'key' prop du composant parent
  const [rating, setRating] = useState<number>(game.rating || 0);
  const [status, setStatus] = useState<GameStatus>(game.status);
  const [platform, setPlatform] = useState<string>(game.platform || 'PC');
  const [hoursPlayed, setHoursPlayed] = useState<number>(game.hoursPlayed || 0);
  const [completedAt, setCompletedAt] = useState<string>(game.completedAt || '');
  const [userReview, setUserReview] = useState<string>(game.userReview || '');
  const [isGotyCandidate, setIsGotyCandidate] = useState<boolean>(Boolean(game.isGotyCandidate));
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState<boolean>(false);

  const handleStatusChange = (newStatus: GameStatus) => {
    setStatus(newStatus);
    if ((newStatus === 'completed' || newStatus === 'mastered') && !completedAt) {
      setCompletedAt(new Date().toISOString().split('T')[0]);
    }
  };

  const handleSave = async () => {
    if (!game.id) return;
    try {
      await updateGame(game.id, {
        rating,
        status,
        platform,
        hoursPlayed: Math.max(0, hoursPlayed),
        completedAt: completedAt || undefined,
        userReview: userReview || undefined,
        isGotyCandidate,
      });

      // Feedback haptique & visuel immédiat sur le bouton
      haptics.success();
      setIsSaved(true);

      // Notification toast immédiate
      toast.success(isEn ? 'Changes saved' : 'Modifications enregistrées', {
        description: game.title,
        imageUrl: game.coverUrl,
      });

      onUpdated?.();

      // Fermeture fluide de la modale
      setTimeout(() => {
        onOpenChange(false);
        setIsSaved(false);
      }, 350);
    } catch (err) {
      console.error('Erreur mise à jour jeu:', err);
      haptics.warning();
      toast.error(isEn ? 'Error saving changes' : 'Erreur lors de l\'enregistrement', {
        description: isEn ? 'Failed to save changes.' : 'Impossible de sauvegarder les modifications.',
      });
    }
  };

  const handleDeleteClick = () => {
    if (!game.id) return;
    setConfirmDeleteOpen(true);
  };

  const handleExecuteDelete = async () => {
    if (!game.id) return;
    try {
      await deleteGame(game.id);
      haptics.success();
      toast.info(t.library.deleteSuccessToast, {
        description: game.title,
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
      <DialogHeader className="p-4 pr-12 sm:p-6 sm:pr-12 border-b border-border bg-muted/30">
        <div className="flex gap-4 items-start">
          <img
            src={game.coverUrl}
            alt={game.title}
            className="w-18 h-26 sm:w-20 sm:h-28 object-cover rounded-2xl bg-muted shadow-xl border border-border shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <DialogTitle className="text-lg sm:text-xl font-extrabold tracking-tight text-foreground">
                {game.title}
              </DialogTitle>
              <Badge
                variant="readonly"
                className="text-xs font-mono font-bold border-border bg-muted/60 text-muted-foreground rounded-lg"
              >
                {game.releaseYear}
              </Badge>
            </div>

            {game.genres && game.genres.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {game.genres.map((genre) => (
                  <Badge
                    key={genre}
                    variant="readonly"
                    className="text-[11px] font-medium px-2 py-0.5 rounded-lg bg-muted/60 border border-border text-muted-foreground"
                  >
                    {genre}
                  </Badge>
                ))}
              </div>
            )}

            {game.releaseDateText && (
              <p className="text-xs text-muted-foreground mt-2">
                {isEn ? 'Release: ' : 'Sortie : '}<span className="text-foreground font-medium">{game.releaseDateText}</span>
              </p>
            )}
          </div>
        </div>
      </DialogHeader>

      <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* COLONNE GAUCHE (Desktop) : Notation & Écart Presse + Micro-Critique */}
          <div className="md:col-span-7 space-y-6">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                <span>{isEn ? '100-Point Rating & Critical Divergence' : 'Notation Centésimale & Écart Presse'}</span>
              </h4>
              <GameRatingGauge
                playerRating={rating}
                criticRating={game.criticRating}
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
                rows={3}
                value={userReview}
                onChange={(e) => setUserReview(e.target.value)}
                placeholder={t.gameDetail.reviewPlaceholder}
                className="w-full rounded-2xl bg-muted/40 border border-border text-foreground text-base sm:text-xs p-3.5 placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40 focus:border-brand shadow-inner transition-all"
              />
            </div>
          </div>

          {/* COLONNE DROITE (Desktop) : Statut, Plateforme, Temps & Date, GOTY */}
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
                      className={`h-9 text-xs justify-start px-3 rounded-xl transition-all flex items-center gap-2 ${
                        isSelected
                          ? 'bg-brand hover:brightness-110 text-white font-semibold shadow-md shadow-brand/20'
                          : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted'
                      }`}
                    >
                      <StatusDot variant={STATUS_DOT_VARIANTS[st.id]} size="sm" pulse={st.id === 'playing' && isSelected} />
                      <span>{st.label}</span>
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
                    onClick={() => {
                      setPlatform(p);
                    }}
                    className={`text-xs px-2.5 py-1.5 rounded-xl border transition-all ${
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

            {/* Temps de jeu & Date de fin */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="hours-played-input"
                  className="text-xs font-semibold text-foreground flex items-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>{isEn ? 'Playtime (hours):' : 'Temps de jeu (h) :'}</span>
                </label>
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

              <div className="space-y-1.5">
                <label
                  htmlFor="completion-date-input"
                  className="text-xs font-semibold text-foreground flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>{isEn ? 'Completion date:' : 'Date de complétion :'}</span>
                </label>
                <Input
                  id="completion-date-input"
                  type="date"
                  value={completedAt}
                  onChange={(e) => setCompletedAt(e.target.value)}
                  className="bg-muted/50 border-border text-foreground h-10 sm:h-9 rounded-xl"
                />
              </div>
            </div>

            {/* Carte Candidat GOTY Personnel (Prestigieuse & Compréhensible) */}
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
                      ? (isEn ? 'Preselected for your annual Top 10 retrospective.' : 'Présélectionné pour votre rétrospective & Top 10 annuel.')
                      : (isEn ? 'Include this title in your contenders for the annual Top 10.' : 'Inclure ce titre dans vos prétendants au Top 10 annuel.')}
                  </p>
                </div>
              </div>

              {/* Bouton Toggle / Action */}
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

      {/* Footer avec actions de sauvegarde (Boutons avec radius moderne) */}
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

      {/* Modal de confirmation de suppression */}
      <GameDeleteConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        game={game}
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

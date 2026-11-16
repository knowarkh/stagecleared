import { useState, useId } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { StatusDot, STATUS_DOT_VARIANTS } from '@/components/ui/status-dot';
import { useTranslation } from '@/lib/i18n';
import { useAppSettings } from '@/lib/theme';
import { haptics } from '@/lib/haptics';
import { getRatingTier, calculateCriticDelta } from '@/lib/rating-utils';
import { APP_PLATFORMS, type GameStatus } from '@/types/game';
import type { NormalizedGame } from '@/types/igdb';
import {
  Plus,
  Loader2,
  Sparkles,
  Equal,
  TrendingUp,
  TrendingDown,
  RotateCcw,
} from 'lucide-react';

export interface AddGameParams {
  game: NormalizedGame;
  status: GameStatus;
  platform: string;
  rating: number;
}

interface GameAddConfirmModalProps {
  game: NormalizedGame | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultStatus?: GameStatus;
  onConfirmAdd: (params: AddGameParams) => Promise<void>;
}

export function GameAddConfirmModal({
  game,
  open,
  onOpenChange,
  defaultStatus = 'backlog',
  onConfirmAdd,
}: GameAddConfirmModalProps) {
  if (!game) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <GameAddConfirmContent
        key={game.igdbId}
        game={game}
        defaultStatus={defaultStatus}
        onClose={() => onOpenChange(false)}
        onConfirmAdd={onConfirmAdd}
      />
    </Dialog>
  );
}

interface GameAddConfirmContentProps {
  game: NormalizedGame;
  defaultStatus: GameStatus;
  onClose: () => void;
  onConfirmAdd: (params: AddGameParams) => Promise<void>;
}

function GameAddConfirmContent({
  game,
  defaultStatus,
  onClose,
  onConfirmAdd,
}: GameAddConfirmContentProps) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const { settings } = useAppSettings();
  const sliderId = useId();

  // 1. Initialisation du Statut
  const [status, setStatus] = useState<GameStatus>(defaultStatus);

  // 2. Initialisation de la Plateforme
  const availablePlatforms = Array.from(
    new Set([
      ...(game.platforms || []),
      ...(settings.defaultPlatform && settings.defaultPlatform !== 'Aucune'
        ? [settings.defaultPlatform]
        : []),
      ...APP_PLATFORMS,
    ])
  );

  const initialPlatform =
    settings.defaultPlatform && settings.defaultPlatform !== 'Aucune'
      ? settings.defaultPlatform
      : game.platforms[0] || 'PC';

  const [platform, setPlatform] = useState<string>(initialPlatform);

  // 3. Initialisation de la Note personnelle (optionnelle, 0 = non noté)
  const [rating, setRating] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Options de statuts présentées à l'utilisateur
  const statusOptions: Array<{ id: GameStatus; label: string }> = [
    { id: 'wishlist', label: isEn ? 'Wishlist (Radar)' : 'Wishlist (Radar)' },
    { id: 'backlog', label: t.status.backlog },
    { id: 'playing', label: t.status.playing },
    { id: 'completed', label: t.status.completed },
    { id: 'dropped', label: t.status.dropped },
  ];

  // Calculs visuels pour la note
  const hasRating = rating > 0;
  const ratingTier = hasRating ? getRatingTier(rating, resolvedLanguage) : null;
  const deltaInfo = hasRating ? calculateCriticDelta(rating, game.criticRating, resolvedLanguage) : null;

  const DeltaIcon =
    deltaInfo?.type === 'marginal_favorite' || deltaInfo?.type === 'enthusiastic'
      ? TrendingUp
      : deltaInfo?.type === 'aligned'
      ? Equal
      : TrendingDown;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onConfirmAdd({
        game,
        status,
        platform,
        rating: hasRating ? rating : 0,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DialogContent
      mobileSheet
      className="w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[85dvh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border shadow-2xl rounded-t-3xl sm:rounded-3xl"
    >
      <DialogHeader className="p-4 pr-12 sm:p-5 sm:pr-12 border-b border-border bg-muted/40">
        <DialogTitle className="text-base sm:text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-brand" />
          {t.addConfirm.title}
        </DialogTitle>
        <DialogDescription className="text-xs sm:text-sm text-muted-foreground mt-0.5">
          {t.addConfirm.subtitle}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {/* Carte d'aperçu du jeu sélectionné */}
          <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-muted/40 border border-border/80">
            <div className="relative w-16 sm:w-20 aspect-[3/4] rounded-xl overflow-hidden bg-muted shrink-0 shadow-md border border-border/80">
              <img
                src={game.coverUrl}
                alt={game.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="font-bold text-sm sm:text-base text-foreground truncate" title={game.title}>
                {game.title}
              </h4>
              {game.developers && game.developers.length > 0 && (
                <p className="text-[11px] font-semibold text-brand truncate mt-0.5">
                  {game.developers.join(', ')}
                </p>
              )}
              <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                {game.releaseYear && (
                  <span className="font-semibold text-foreground/90">{game.releaseYear}</span>
                )}
                {game.criticRating !== undefined && (
                  <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-muted border border-border text-foreground">
                    IGDB {game.criticRating}/100
                  </span>
                )}
              </div>
              {game.genres.length > 0 && (
                <p className="text-[11px] text-muted-foreground mt-1 truncate">
                  {game.genres.slice(0, 3).join(' • ')}
                </p>
              )}
            </div>
          </div>

          {/* 1. Sélection du Statut */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              <span>{t.addConfirm.statusLabel}</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {statusOptions.map((opt) => {
                const isSelected = status === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setStatus(opt.id);
                    }}
                    className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer select-none active:scale-95 ${
                      isSelected
                        ? 'bg-brand text-white shadow-md shadow-brand/25 ring-1 ring-brand/40'
                        : 'border border-border bg-card dark:bg-neutral-900/60 text-muted-foreground hover:text-brand hover:border-brand/40 hover:bg-brand/10'
                    }`}
                  >
                    <StatusDot
                      variant={STATUS_DOT_VARIANTS[opt.id]}
                      size="sm"
                      pulse={opt.id === 'playing' && isSelected}
                    />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Sélection de la Plateforme */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t.addConfirm.platformLabel}
            </label>
            <div className="flex flex-wrap gap-2">
              {availablePlatforms.map((plat) => {
                const isSelected = platform === plat;
                return (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setPlatform(plat);
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer select-none active:scale-95 ${
                      isSelected
                        ? 'bg-brand text-white shadow-sm ring-1 ring-brand/40 font-bold'
                        : 'border border-border bg-card dark:bg-neutral-900/60 text-muted-foreground hover:text-foreground hover:border-brand/40'
                    }`}
                  >
                    {plat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Note personnelle optionnelle */}
          <div className="space-y-2.5 p-3.5 rounded-2xl border border-border/80 bg-muted/30">
            <div className="flex items-center justify-between">
              <label htmlFor={sliderId} className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t.addConfirm.ratingLabel}
              </label>
              {hasRating ? (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-brand">
                    {rating}/100
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setRating(0);
                    }}
                    className="text-[11px] text-muted-foreground hover:text-rose-500 flex items-center gap-1 transition-colors cursor-pointer"
                    title={t.addConfirm.withoutRating}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isEn ? 'Clear' : 'Retirer'}</span>
                  </button>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground italic">
                  {t.addConfirm.withoutRating}
                </span>
              )}
            </div>

            <Slider
              id={sliderId}
              min={0}
              max={100}
              step={1}
              value={[rating]}
              onValueChange={(vals) => {
                const numericVal = Array.isArray(vals) ? (vals[0] ?? 0) : (vals as number);
                setRating(numericVal);
              }}
              className="py-1 cursor-pointer"
            />

            {hasRating && ratingTier && (
              <div className="flex items-center justify-between pt-1">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-lg border shadow-2xs ${ratingTier.badgeClass}`}>
                  {ratingTier.label}
                </span>

                {deltaInfo && (
                  <div
                    className={`flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-lg border ${deltaInfo.badgeClass}`}
                    title={deltaInfo.description}
                  >
                    <DeltaIcon className="w-3 h-3" />
                    <span>
                      Δ {deltaInfo.formattedDelta}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4. Message d'accompagnement clair */}
          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-brand/10 border border-brand/25 text-xs text-foreground">
            <Sparkles className="w-4 h-4 text-brand shrink-0" />
            <p className="leading-snug font-medium">
              {status === 'wishlist'
                ? isEn
                  ? 'Tracked in your Release Radar. You can fine-tune details anytime.'
                  : 'Ce jeu sera suivi dans votre Radar de sorties. Vous pourrez saisir le détail une fois ajouté.'
                : t.addConfirm.detailHint}
            </p>
          </div>
        </div>

        {/* Pied d'actions de confirmation */}
        <div className="p-4 sm:p-5 border-t border-border bg-muted/40 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-11 sm:h-10 px-4 rounded-xl text-xs font-semibold cursor-pointer active:scale-95"
          >
            {t.common.cancel}
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-11 sm:h-10 px-5 rounded-xl bg-brand hover:brightness-110 text-white font-semibold flex items-center gap-2 cursor-pointer shadow-md shadow-brand/25 active:scale-95"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>
              {isSubmitting
                ? t.addConfirm.addingButton
                : status === 'wishlist'
                ? (isEn ? 'Add to Radar' : 'Ajouter au Radar')
                : t.addConfirm.confirmButton}
            </span>
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}

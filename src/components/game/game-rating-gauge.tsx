import { useId } from 'react';
import {
  getRatingTier,
  calculateCriticDelta,
  triggerHapticFeedback,
} from '@/lib/rating-utils';
import { useTranslation } from '@/lib/i18n';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Sparkles, TrendingUp, TrendingDown, Equal } from 'lucide-react';

interface GameRatingGaugeProps {
  playerRating: number;
  criticRating?: number;
  criticRatingCount?: number;
  isEditable?: boolean;
  onRatingChange?: (newRating: number) => void;
  className?: string;
}

export function GameRatingGauge({
  playerRating,
  criticRating,
  criticRatingCount,
  isEditable = false,
  onRatingChange,
  className = '',
}: GameRatingGaugeProps) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const sliderId = useId();
  const playerTier = getRatingTier(playerRating, resolvedLanguage);
  const criticTier = criticRating ? getRatingTier(criticRating, resolvedLanguage) : null;
  const deltaInfo = calculateCriticDelta(playerRating, criticRating, resolvedLanguage);

  const handleSliderChange = (val: number | readonly number[]) => {
    const numericVal = Array.isArray(val) ? val[0] : (val as number);
    triggerHapticFeedback(10);
    onRatingChange?.(numericVal);
  };

  const DeltaIcon =
    deltaInfo?.type === 'marginal_favorite' || deltaInfo?.type === 'enthusiastic'
      ? TrendingUp
      : deltaInfo?.type === 'aligned'
      ? Equal
      : TrendingDown;

  return (
    <div
      className={`rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col gap-4 shadow-sm ${className}`}
    >
      {/* En-tête : Les deux scores côte à côte */}
      <div className="grid grid-cols-2 gap-4 divide-x divide-border">
        {/* Mon Avis */}
        <div className="flex flex-col">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t.rating.userScore}
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
                playerRating > 0 ? playerTier.text : 'text-muted-foreground'
              }`}
            >
              {playerRating > 0 ? playerRating : '—'}
            </span>
            <span className="text-xs text-muted-foreground font-medium">/100</span>
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5 truncate">
            {playerRating > 0 ? playerTier.label : isEn ? 'Unrated' : 'Non noté'}
          </span>
        </div>

        {/* Presse Internationale (IGDB) */}
        <div className="flex flex-col pl-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t.rating.criticScore}
            </span>
            {criticRatingCount !== undefined && criticRatingCount > 0 && (
              <span className="text-[10px] text-muted-foreground font-medium hidden sm:inline">
                ({criticRatingCount} {isEn ? 'reviews' : 'tests'})
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
                criticTier ? criticTier.text : 'text-muted-foreground'
              }`}
            >
              {criticRating !== undefined ? criticRating : '—'}
            </span>
            <span className="text-xs text-muted-foreground font-medium">/100</span>
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5 truncate">
            {criticTier ? criticTier.label : isEn ? 'Unlisted' : 'Non répertorié'}
          </span>
        </div>
      </div>

      {/* Barres de progression comparatives */}
      <div className="space-y-2.5 pt-1">
        {/* Jauge Joueur */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-foreground">
              {isEn ? 'Your Rating' : 'Votre appréciation'}
            </span>
            <span className={playerRating > 0 ? playerTier.text : 'text-muted-foreground'}>
              {playerRating}%
            </span>
          </div>
          <div className="h-2 w-full bg-muted rounded-full overflow-hidden border border-border">
            <div
              className={`h-full transition-all duration-300 ${
                playerRating > 0 ? playerTier.progressBg : 'bg-muted'
              }`}
              style={{ width: `${Math.min(Math.max(playerRating, 0), 100)}%` }}
            />
          </div>
        </div>

        {/* Jauge Presse */}
        {criticRating !== undefined && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-muted-foreground">
                {isEn ? 'Critic Consensus' : 'Consensus critique'}
              </span>
              <span className={criticTier?.text}>{criticRating}%</span>
            </div>
            <div className="h-2 w-full bg-muted rounded-full overflow-hidden border border-border">
              <div
                className={`h-full transition-all duration-300 ${
                  criticTier ? criticTier.progressBg : 'bg-muted'
                }`}
                style={{ width: `${Math.min(Math.max(criticRating, 0), 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Slider interactif & saisie manuelle si en mode édition */}
      {isEditable && (
        <div className="pt-3 border-t border-border space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand shrink-0 shadow-sm">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <label
                  htmlFor={sliderId}
                  className="text-xs font-bold text-foreground block cursor-pointer"
                >
                  {isEn ? 'Adjust my score' : 'Ajuster ma note'}
                </label>
                <span className="text-[11px] text-muted-foreground">
                  {isEn
                    ? 'Drag the slider or enter score directly'
                    : 'Glissez le curseur ou saisissez directement votre note'}
                </span>
              </div>
            </div>

            {/* Saisie manuelle de la note avec indicateur / 100 */}
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <div className="flex items-center bg-muted/80 border border-border focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/30 rounded-xl px-2.5 py-1 transition-all shadow-inner">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100}
                  step={1}
                  value={playerRating > 0 ? playerRating : ''}
                  placeholder="0"
                  onChange={(e) => {
                    const raw = parseInt(e.target.value, 10);
                    const clamped = isNaN(raw) ? 0 : Math.min(100, Math.max(0, raw));
                    triggerHapticFeedback(10);
                    onRatingChange?.(clamped);
                  }}
                  className="w-11 text-right font-mono font-extrabold text-base bg-transparent text-foreground focus:outline-none"
                  aria-label={
                    isEn ? 'Enter game score out of 100' : 'Saisir la note du jeu sur 100'
                  }
                />
                <span className="text-xs font-bold text-muted-foreground ml-1 select-none">
                  / 100
                </span>
              </div>

              {/* Raccourcis incrémentaux -5 / -1 / +1 / +5 pour réglage précis au pouce */}
              <div className="flex items-center gap-1">
                {([-5, -1, 1, 5] as const).map((step) => {
                  const label = step > 0 ? `+${step}` : `${step}`;
                  return (
                    <button
                      key={step}
                      type="button"
                      onClick={() => {
                        const next = Math.min(100, Math.max(0, playerRating + step));
                        triggerHapticFeedback(10);
                        onRatingChange?.(next);
                      }}
                      className="min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] px-1.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-bold text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors active:scale-95 cursor-pointer select-none"
                      title={
                        step < 0
                          ? isEn
                            ? `Decrease by ${Math.abs(step)}`
                            : `Diminuer de ${Math.abs(step)}`
                          : isEn
                            ? `Increase by ${step}`
                            : `Augmenter de ${step}`
                      }
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Slider tactile et haute visibilité */}
          <div className="pt-1 px-1">
            <Slider
              id={sliderId}
              value={[playerRating]}
              min={0}
              max={100}
              step={1}
              onValueChange={handleSliderChange}
              className="py-1 cursor-pointer"
            />
            {/* Repères gradués 0, 25, 50, 75, 100 */}
            <div className="flex justify-between text-[10px] text-muted-foreground font-mono font-medium px-0.5 pt-1.5 select-none">
              <span>0</span>
              <span>25</span>
              <span>50</span>
              <span>75</span>
              <span>100</span>
            </div>
          </div>
        </div>
      )}

      {/* Indice de Divergence Critique (Le Delta Δ) */}
      {deltaInfo && (
        <div className="mt-1 pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className={`text-xs px-2.5 py-0.5 font-bold flex items-center gap-1.5 ${deltaInfo.badgeClass}`}
            >
              <DeltaIcon className="w-3.5 h-3.5" />
              <span>{deltaInfo.formattedDelta}</span>
            </Badge>
            <span className="text-xs font-medium text-foreground">
              {deltaInfo.title}
            </span>
          </div>
          <span className="text-[11px] text-muted-foreground text-right">
            {deltaInfo.description}
          </span>
        </div>
      )}
    </div>
  );
}


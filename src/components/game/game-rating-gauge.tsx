import { useId } from 'react';
import {
  getRatingTier,
  calculateCriticDelta,
  triggerHapticFeedback,
} from '@/lib/rating-utils';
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
  const sliderId = useId();
  const playerTier = getRatingTier(playerRating);
  const criticTier = criticRating ? getRatingTier(criticRating) : null;
  const deltaInfo = calculateCriticDelta(playerRating, criticRating);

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
      className={`rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 sm:p-5 flex flex-col gap-4 ${className}`}
    >
      {/* En-tête : Les deux scores côte à côte */}
      <div className="grid grid-cols-2 gap-4 divide-x divide-neutral-800/80">
        {/* Mon Avis */}
        <div className="flex flex-col">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Mon Avis
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
                playerRating > 0 ? playerTier.text : 'text-neutral-500'
              }`}
            >
              {playerRating > 0 ? playerRating : '—'}
            </span>
            <span className="text-xs text-neutral-500 font-medium">/100</span>
          </div>
          <span className="text-[10px] text-neutral-400 mt-0.5 truncate">
            {playerRating > 0 ? playerTier.label : 'Non noté'}
          </span>
        </div>

        {/* Presse Internationale (IGDB) */}
        <div className="flex flex-col pl-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Presse IGDB
            </span>
            {criticRatingCount !== undefined && criticRatingCount > 0 && (
              <span className="text-[10px] text-neutral-500 font-medium hidden sm:inline">
                ({criticRatingCount} tests)
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
                criticTier ? criticTier.text : 'text-neutral-500'
              }`}
            >
              {criticRating !== undefined ? criticRating : '—'}
            </span>
            <span className="text-xs text-neutral-500 font-medium">/100</span>
          </div>
          <span className="text-[10px] text-neutral-400 mt-0.5 truncate">
            {criticTier ? criticTier.label : 'Non répertorié'}
          </span>
        </div>
      </div>

      {/* Barres de progression comparatives */}
      <div className="space-y-2.5 pt-1">
        {/* Jauge Joueur */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-neutral-300">Votre appréciation</span>
            <span className={playerRating > 0 ? playerTier.text : 'text-neutral-500'}>
              {playerRating}%
            </span>
          </div>
          <div className="h-2 w-full bg-neutral-950 rounded-full overflow-hidden border border-neutral-800">
            <div
              className={`h-full transition-all duration-300 ${
                playerRating > 0 ? playerTier.progressBg : 'bg-neutral-800'
              }`}
              style={{ width: `${Math.min(Math.max(playerRating, 0), 100)}%` }}
            />
          </div>
        </div>

        {/* Jauge Presse */}
        {criticRating !== undefined && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-neutral-400">Consensus critique</span>
              <span className={criticTier?.text}>{criticRating}%</span>
            </div>
            <div className="h-2 w-full bg-neutral-950 rounded-full overflow-hidden border border-neutral-800">
              <div
                className={`h-full transition-all duration-300 ${
                  criticTier ? criticTier.progressBg : 'bg-neutral-800'
                }`}
                style={{ width: `${Math.min(Math.max(criticRating, 0), 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Slider interactif si en mode édition */}
      {isEditable && (
        <div className="pt-2 border-t border-neutral-800/80 space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor={sliderId}
              className="text-xs font-medium text-neutral-300 flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Ajuster ma note (0 à 100) :</span>
            </label>
            <span className="text-xs font-mono font-bold text-indigo-400">
              {playerRating} pts
            </span>
          </div>

          <Slider
            id={sliderId}
            value={[playerRating]}
            min={0}
            max={100}
            step={1}
            onValueChange={handleSliderChange}
            className="py-1 cursor-pointer"
          />
        </div>
      )}

      {/* Indice de Divergence Critique (Le Delta Δ) */}
      {deltaInfo && (
        <div className="mt-1 pt-3 border-t border-neutral-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className={`text-xs px-2.5 py-0.5 font-bold flex items-center gap-1.5 ${deltaInfo.badgeClass}`}
            >
              <DeltaIcon className="w-3.5 h-3.5" />
              <span>{deltaInfo.formattedDelta}</span>
            </Badge>
            <span className="text-xs font-medium text-neutral-200">
              {deltaInfo.title}
            </span>
          </div>
          <span className="text-[11px] text-neutral-400 text-right">
            {deltaInfo.description}
          </span>
        </div>
      )}
    </div>
  );
}


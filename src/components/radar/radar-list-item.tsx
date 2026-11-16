import {
  Calendar,
  Flame,
  Check,
  Plus,
  Loader2,
  Trophy,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { NormalizedGame } from '@/types/igdb';
import type { UserGame } from '@/types/game';
import { getReleaseCountdown, formatReadableDate } from '@/lib/date-utils';
import { useTranslation } from '@/lib/i18n';

interface RadarGlobalListItemProps {
  game: NormalizedGame;
  localGame?: UserGame;
  isAdding?: boolean;
  onAddToWishlist: (game: NormalizedGame) => void;
  onOpenGameDetail?: (igdbId: number) => void;
}

export function RadarGlobalListItem({
  game,
  localGame,
  isAdding,
  onAddToWishlist,
  onOpenGameDetail,
}: RadarGlobalListItemProps) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const countdown = getReleaseCountdown(game.releaseDateUnix, resolvedLanguage);

  const handleClick = () => {
    if (localGame) {
      onOpenGameDetail?.(game.igdbId);
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`group relative flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-2xl border border-border bg-card hover:border-brand/50 hover:bg-muted/40 transition-all duration-200 shadow-xs active:scale-[0.995] ${
        localGame ? 'cursor-pointer' : ''
      }`}
    >
      {/* Côté Gauche : Affiche miniature + Titre et métadonnées */}
      <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
        <div className="relative w-12 h-16 sm:w-14 sm:h-18 rounded-xl overflow-hidden shrink-0 bg-muted border border-border/80 shadow-xs">
          <img
            src={game.coverUrl}
            alt={game.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
          {game.hypes !== undefined && game.hypes > 0 && (
            <div className="absolute top-1 left-1">
              <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-amber-500 text-neutral-950 flex items-center gap-0.5 shadow-xs">
                <Flame className="w-2.5 h-2.5 fill-neutral-950" />
                <span>{game.hypes}</span>
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h4
              className="text-xs sm:text-sm font-bold text-foreground group-hover:text-brand transition-colors truncate"
              title={game.title}
            >
              {game.title}
            </h4>
            <span
              className={`text-[10px] font-bold px-2 py-0.2 rounded-md border ${countdown.badgeClass}`}
            >
              {countdown.text}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
            <span className="flex items-center gap-1 text-[11px] font-mono">
              <Calendar className="w-3 h-3 text-brand" />
              <span>{formatReadableDate(game.releaseDateUnix, resolvedLanguage)}</span>
            </span>

            <span className="text-[11px] font-medium text-foreground/80 truncate max-w-[200px]">
              •{' '}
              {game.platforms
                .map((p) => {
                  if (p.includes('Switch 2')) return 'Switch 2';
                  if (p.includes('PlayStation 5') || p.includes('PS5')) return 'PS5';
                  if (p.includes('Xbox Series')) return 'Xbox';
                  if (p.includes('Nintendo Switch')) return 'Switch';
                  if (p.includes('PC')) return 'PC';
                  return p;
                })
                .slice(0, 3)
                .join(', ')}
            </span>
          </div>

          {game.genres && game.genres.length > 0 && (
            <p className="hidden md:block text-[11px] text-muted-foreground truncate">
              {game.genres.slice(0, 3).join(' • ')}
            </p>
          )}
        </div>
      </div>

      {/* Côté Droit : Bouton d'action Wishlist */}
      <div className="shrink-0 ml-2">
        {localGame ? (
          <Badge
            variant="readonly"
            className="text-[10px] px-2.5 py-1 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/15 flex items-center gap-1 font-semibold rounded-xl"
          >
            <Check className="w-3.5 h-3.5" />
            <span>
              {localGame.status === 'wishlist'
                ? isEn
                  ? 'In Radar'
                  : 'Dans le Radar'
                : t.radar.alreadyInLibrary}
            </span>
          </Badge>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={isAdding}
            onClick={(e) => {
              e.stopPropagation();
              onAddToWishlist(game);
            }}
            className="h-8 text-xs border-brand/40 bg-brand/10 hover:bg-brand/20 text-brand font-semibold rounded-xl flex items-center gap-1.5 px-3 cursor-pointer shadow-xs"
          >
            {isAdding ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>{t.radar.addToWishlist}</span>
          </Button>
        )}
      </div>
    </div>
  );
}

interface RadarPersonalListItemProps {
  game: UserGame;
  onOpenGameDetail?: (igdbId: number) => void;
}

export function RadarPersonalListItem({
  game,
  onOpenGameDetail,
}: RadarPersonalListItemProps) {
  const { t, resolvedLanguage } = useTranslation();
  const countdown = getReleaseCountdown(game.releaseDateUnix, resolvedLanguage);

  return (
    <div
      onClick={() => onOpenGameDetail?.(game.igdbId)}
      className="group relative flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-2xl border border-border bg-card hover:border-brand/50 hover:bg-muted/40 transition-all duration-200 cursor-pointer shadow-xs active:scale-[0.995]"
    >
      <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
        <div className="relative w-12 h-16 sm:w-14 sm:h-18 rounded-xl overflow-hidden shrink-0 bg-muted border border-border/80 shadow-xs">
          <img
            src={game.coverUrl}
            alt={game.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
          {game.isGotyCandidate && (
            <div className="absolute bottom-1 left-1">
              <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-amber-500 text-neutral-950 flex items-center shadow-xs">
                <Trophy className="w-2.5 h-2.5 fill-neutral-950" />
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h4
              className="text-xs sm:text-sm font-bold text-foreground group-hover:text-brand transition-colors truncate"
              title={game.title}
            >
              {game.title}
            </h4>
            <span
              className={`text-[10px] font-bold px-2 py-0.2 rounded-md border ${countdown.badgeClass}`}
            >
              {countdown.text}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
            <span className="flex items-center gap-1 text-[11px] font-mono">
              <Calendar className="w-3 h-3 text-brand" />
              <span>{game.releaseDateText || formatReadableDate(game.releaseDateUnix, resolvedLanguage)}</span>
            </span>
            <span className="text-[10px] px-1.5 py-0.2 rounded border font-medium bg-muted text-foreground">
              {game.platform}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 ml-2">
        <Badge
          variant="readonly"
          className="text-[10px] px-2 py-0.5 rounded-lg border text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10 font-semibold"
        >
          {t.status[game.status] || game.status}
        </Badge>
      </div>
    </div>
  );
}

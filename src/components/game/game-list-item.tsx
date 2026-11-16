import React from 'react';
import {
  Clock,
  Trophy,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import type { UserGame, GameStatus } from '@/types/game';
import { calculateCriticDelta, getRatingTier } from '@/lib/rating-utils';
import { formatCompletedDate, getReleaseCountdown } from '@/lib/date-utils';
import { useTranslation } from '@/lib/i18n';
import { Badge } from '@/components/ui/badge';
import { StatusDot, STATUS_DOT_VARIANTS } from '@/components/ui/status-dot';

interface GameListItemProps {
  game: UserGame;
  onOpenDetail: (game: UserGame) => void;
  onDeleteClick: (game: UserGame, e: React.MouseEvent) => void;
  statusLabels: Record<GameStatus, { label: string; color: string }>;
  platformBadgeClass: string;
}

export function GameListItem({
  game,
  onOpenDetail,
  onDeleteClick,
  statusLabels,
  platformBadgeClass,
}: GameListItemProps) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const playerTier = getRatingTier(game.rating, resolvedLanguage);
  const deltaInfo = calculateCriticDelta(game.rating, game.criticRating, resolvedLanguage);
  const isWishlist = game.status === 'wishlist';
  const hasHours = game.hoursPlayed && game.hoursPlayed > 0;

  return (
    <div
      onClick={() => onOpenDetail(game)}
      className="group relative flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-2xl border border-border bg-card hover:border-brand/50 hover:bg-muted/40 transition-all duration-200 cursor-pointer shadow-xs active:scale-[0.995]"
    >
      {/* Côté Gauche : Jaquette miniature + Infos principales */}
      <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
        {/* Miniature avec aspect ratio 3:4 */}
        <div className="relative w-12 h-16 sm:w-14 sm:h-18 rounded-xl overflow-hidden shrink-0 bg-muted border border-border/80 shadow-xs">
          <img
            src={game.coverUrl}
            alt={game.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />

          {/* Badge GOTY discret sur la miniature */}
          {game.isGotyCandidate && (
            <div className="absolute bottom-1 left-1">
              <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-amber-500 text-neutral-950 flex items-center shadow-xs">
                <Trophy className="w-2.5 h-2.5 fill-neutral-950" />
              </span>
            </div>
          )}
        </div>

        {/* Détails textuels */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h4
              className="text-xs sm:text-sm font-bold text-foreground group-hover:text-brand transition-colors truncate"
              title={game.title}
            >
              {game.title}
            </h4>

            {/* Badge Statut */}
            <span
              className={`text-[10px] font-medium px-2 py-0.5 rounded-lg border flex items-center gap-1.5 ${
                statusLabels[game.status]?.color || ''
              }`}
            >
              <StatusDot variant={STATUS_DOT_VARIANTS[game.status]} size="sm" pulse={game.status === 'playing'} />
              <span>{statusLabels[game.status]?.label || game.status}</span>
            </span>
          </div>

          {/* Plateforme, Année & Genres */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
            <Badge
              variant="readonly"
              className={`text-[10px] px-2 py-0.5 rounded-md border font-medium ${platformBadgeClass}`}
            >
              {game.platform}
            </Badge>

            <span className="text-[11px] font-mono">
              {game.releaseYear}
            </span>

            {game.genres && game.genres.length > 0 && (
              <span className="hidden md:inline text-[11px] text-muted-foreground/80 truncate">
                • {game.genres.slice(0, 2).join(', ')}
              </span>
            )}
          </div>

          {/* Métadonnées contextuelles : Date de fin ou Compte à rebours Wishlist */}
          {game.completedAt && (game.status === 'completed' || game.status === 'mastered') && (
            <div className="text-[10px] text-muted-foreground font-mono flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-blue-400" />
              <span>{isEn ? 'Completed on' : 'Terminé le'} {formatCompletedDate(game.completedAt, resolvedLanguage)}</span>
            </div>
          )}

          {isWishlist && (
            <div className="text-[10px] flex items-center gap-1">
              {(() => {
                const countdown = getReleaseCountdown(game.releaseDateUnix, resolvedLanguage);
                return (
                  <span className={`px-1.5 py-0.2 rounded font-medium border ${countdown.badgeClass}`}>
                    {countdown.isReleased ? t.common.available : countdown.text}
                  </span>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Côté Droit : Statistiques & Actions */}
      <div className="flex items-center gap-3 sm:gap-6 shrink-0">
        {/* Temps de jeu (si renseigné) */}
        {hasHours && (
          <div className="hidden sm:flex flex-col items-end">
            <div className="flex items-center gap-1 text-xs font-semibold text-foreground">
              <Clock className="w-3 h-3 text-purple-400" />
              <span>{game.hoursPlayed} h</span>
            </div>
            <span className="text-[10px] text-muted-foreground">
              {isEn ? 'Time played' : 'Temps passé'}
            </span>
          </div>
        )}

        {/* Bloc Notation Joueur & Presse */}
        <div className="flex flex-col items-end min-w-[70px] sm:min-w-[90px]">
          <div className="flex items-center gap-1.5">
            {game.rating > 0 ? (
              <span className={`text-xs sm:text-sm font-bold ${playerTier.text}`}>
                {game.rating}/100
              </span>
            ) : (
              <span className="text-muted-foreground text-[11px]">
                {isEn ? 'Unrated' : 'Non noté'}
              </span>
            )}

            {deltaInfo && (
              <span
                className={`text-[9px] px-1 py-0.2 rounded border font-mono font-bold ${deltaInfo.badgeClass}`}
                title={deltaInfo.description}
              >
                {deltaInfo.formattedDelta}
              </span>
            )}
          </div>

          {game.criticRating !== undefined && (
            <div className="text-[10px] text-muted-foreground flex items-center gap-1">
              <span>{isEn ? 'Critic:' : 'Presse :'}</span>
              <span className="font-semibold text-foreground font-mono">{game.criticRating}</span>
            </div>
          )}
        </div>

        {/* Bouton de suppression */}
        <button
          type="button"
          onClick={(e) => onDeleteClick(game, e)}
          aria-label={isEn ? 'Remove from library' : 'Supprimer de la ludothèque'}
          className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 p-1.5 rounded-xl transition-colors cursor-pointer shrink-0"
          title={isEn ? 'Remove from library' : 'Supprimer de la ludothèque'}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

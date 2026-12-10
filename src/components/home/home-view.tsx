import { useState, useMemo } from 'react';
import { useUserGames, useCompletedGamesForYear, useLibraryStats } from '@/db/hooks';
import { updateGame } from '@/db/operations';
import { getReleaseCountdown, formatReadableDate } from '@/lib/date-utils';
import { getRatingTier } from '@/lib/rating-utils';
import { toast } from '@/lib/toast';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusDot } from '@/components/ui/status-dot';
import {
  Gamepad2,
  Compass,
  Sparkles,
  Clock,
  Plus,
  Flame,
  CheckCircle2,
  ChevronRight,
  Trophy,
  ArrowRight,
  Library,
  CalendarCheck,
  Layers,
} from 'lucide-react';
import { QuickCompleteModal } from '@/components/home/quick-complete-modal';
import type { UserGame } from '@/types/game';
import type { ActiveView } from '@/components/layout/bottom-dock';

interface HomeViewProps {
  onOpenSearch: () => void;
  onSelectGame: (game: UserGame) => void;
  onNavigateToView: (view: ActiveView) => void;
  onOpenLibraryStatus?: (status: 'playing' | 'backlog' | 'wishlist' | 'completed' | 'mastered' | 'all') => void;
}

export function HomeView({
  onOpenSearch,
  onSelectGame,
  onNavigateToView,
  onOpenLibraryStatus,
}: HomeViewProps) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const [currentYear] = useState(() => new Date().getFullYear());
  const [currentTimestamp] = useState(() => Date.now());
  const [completeModalGame, setCompleteModalGame] = useState<UserGame | null>(null);

  // Données réactives IndexedDB
  const playingGames = useUserGames('playing');
  const wishlistGames = useUserGames('wishlist');
  const completedThisYear = useCompletedGamesForYear(currentYear);
  const libraryStats = useLibraryStats();

  // Filtrage et tri des prochaines sorties de la Wishlist personnelle
  const upcomingWishlistGames = useMemo(() => {
    if (!wishlistGames) return [];

    // Priorité aux jeux avec releaseDateUnix future ou récente
    return [...wishlistGames]
      .filter((g) => {
        // Inclure si date unix future ou date textuelle présente
        if (g.releaseDateUnix && g.releaseDateUnix >= currentTimestamp - 86400000 * 2) return true;
        if (g.releaseDateText && !g.releaseDateUnix) return true;
        return false;
      })
      .sort((a, b) => {
        const timeA = a.releaseDateUnix || Infinity;
        const timeB = b.releaseDateUnix || Infinity;
        return timeA - timeB;
      });
  }, [wishlistGames, currentTimestamp]);

  // Statistiques de l'année en cours pour le module Bilan Express
  const yearStats = useMemo(() => {
    if (!completedThisYear || completedThisYear.length === 0) {
      return { count: 0, hours: 0, avgRating: 0 };
    }
    let totalHours = 0;
    let sumRating = 0;
    let ratedCount = 0;

    for (const g of completedThisYear) {
      totalHours += g.hoursPlayed || 0;
      if (g.rating > 0) {
        sumRating += g.rating;
        ratedCount++;
      }
    }

    return {
      count: completedThisYear.length,
      hours: totalHours,
      avgRating: ratedCount > 0 ? Math.round(sumRating / ratedCount) : 0,
    };
  }, [completedThisYear]);

  // Action rapide : ajouter +1 heure de jeu
  const handleQuickAddHour = async (e: React.MouseEvent, game: UserGame) => {
    e.stopPropagation();
    if (!game.id) return;
    const newHours = (game.hoursPlayed || 0) + 1;
    await updateGame(game.id, { hoursPlayed: newHours });
    toast.success(
      isEn
        ? `+1 h on "${game.title}" (${newHours} h total)`
        : `+1 h sur « ${game.title} » (${newHours} h au total)`
    );
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300">
      {/* 1. Grand Bouton Rechercher / Ajouter Épuré avec micro-animation originale */}
      <div className="relative group">
        {/* Halo d'ambiance avec lueur diffuse aux couleurs du thème au survol */}
        <div className="absolute -inset-0.5 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-brand/35 via-brand/15 to-brand/35 opacity-0 group-hover:opacity-100 blur-lg transition-all duration-500 pointer-events-none" />

        <button
          type="button"
          onClick={() => {
            onOpenSearch();
          }}
          className="relative w-full py-4 sm:py-5 px-4 sm:px-6 rounded-2xl sm:rounded-3xl bg-card border border-border group-hover:border-brand/60 shadow-xs group-hover:shadow-lg group-hover:shadow-brand/10 transition-all duration-300 flex items-center justify-between gap-3.5 sm:gap-4 text-left cursor-pointer group-hover:-translate-y-0.5 active:translate-y-0 select-none min-h-[72px] sm:min-h-[80px]"
        >
          {/* Côté gauche : Icône Sonar Gaming + Textes stimulants */}
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            {/* Icône Sonar Radar interactive */}
            <div className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-2xl overflow-hidden flex items-center justify-center shrink-0 border border-brand/25 bg-brand/10 transition-all duration-300 group-hover:border-brand/70 group-hover:shadow-md group-hover:shadow-brand/20">
              {/* Sonar pulse ring */}
              <span className="absolute inset-0 rounded-2xl bg-brand/10 group-hover:bg-brand/25 transition-colors" />
              <span className="absolute -inset-1 rounded-2xl border border-brand/40 opacity-0 group-hover:opacity-100 group-hover:scale-125 transition-all duration-700 pointer-events-none" />

              {/* Shimmer sweep lumineux qui traverse au survol */}
              <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full duration-700 bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform ease-out pointer-events-none" />

              {/* Icône Plus gaming avec animation de rotation douce au survol */}
              <Plus className="w-6 h-6 text-brand transition-all duration-300 group-hover:scale-125 group-hover:rotate-90" />
            </div>

            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold text-foreground group-hover:text-brand transition-colors truncate">
                {t.common.addGame}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 hidden sm:block truncate">
                {isEn
                  ? 'Official IGDB catalog • Add to your collection or find your games'
                  : 'Catalogue officiel IGDB • Ajoutez à votre collection ou retrouvez vos jeux'}
              </p>
            </div>
          </div>

          {/* Côté droit : Badge de raccourci ⌘K & Flèche dynamique */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-muted/80 text-muted-foreground border border-border group-hover:border-brand/30 group-hover:text-foreground transition-all">
              <kbd className="font-mono text-[11px] bg-background px-1.5 py-0.5 rounded border border-border shadow-2xs">⌘K</kbd>
              <span className="text-xs">{t.common.addGame}</span>
            </span>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-muted/70 group-hover:bg-brand group-hover:text-white flex items-center justify-center text-muted-foreground transition-all duration-300 group-hover:translate-x-0.5 shadow-2xs">
              <ArrowRight className="w-4 h-4" />
            </div>
          </div>
        </button>
      </div>

      {/* 2. Cockpit : Résumé Global de la Ludothèque (6 KPIs interactifs) */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3">
        {/* Total Collection */}
        <button
          type="button"
          onClick={() => {
            if (onOpenLibraryStatus) {
              onOpenLibraryStatus('all');
            } else {
              onNavigateToView('library');
            }
          }}
          className="p-3 sm:p-3.5 rounded-2xl border border-border bg-card hover:border-brand/50 hover:shadow-md hover:shadow-brand/5 transition-all text-left flex items-center gap-2.5 sm:gap-3 select-none cursor-pointer group active:scale-98"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Trophy className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="min-w-0 flex-1">
            {libraryStats === undefined ? (
              <Skeleton className="h-6 w-12 rounded-lg mb-1" />
            ) : (
              <div className="text-lg sm:text-xl font-black tracking-tight text-card-foreground group-hover:text-brand transition-colors">
                {libraryStats.totalGames}
              </div>
            )}
            <div className="text-[11px] sm:text-xs text-muted-foreground truncate">{t.home.totalGames}</div>
          </div>
        </button>

        {/* En cours */}
        <button
          type="button"
          onClick={() => {
            if (onOpenLibraryStatus) {
              onOpenLibraryStatus('playing');
            } else {
              onNavigateToView('library');
            }
          }}
          className="p-3 sm:p-3.5 rounded-2xl border border-border bg-card hover:border-emerald-500/50 hover:shadow-md hover:shadow-emerald-500/5 transition-all text-left flex items-center gap-2.5 sm:gap-3 select-none cursor-pointer group active:scale-98"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Flame className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="min-w-0 flex-1">
            {libraryStats === undefined ? (
              <Skeleton className="h-6 w-10 rounded-lg mb-1" />
            ) : (
              <div className="text-lg sm:text-xl font-black tracking-tight text-card-foreground group-hover:text-emerald-500 transition-colors">
                {libraryStats.counts.playing}
              </div>
            )}
            <div className="text-[11px] sm:text-xs text-muted-foreground truncate">{t.status.playing}</div>
            <div className="text-[10px] text-emerald-500/90 font-medium truncate mt-0.5 hidden sm:block">
              {isEn ? 'Active sessions' : 'Sessions actives'}
            </div>
          </div>
        </button>

        {/* Finis cette année */}
        <button
          type="button"
          onClick={() => {
            onNavigateToView('wrapped');
          }}
          className="p-3 sm:p-3.5 rounded-2xl border border-border bg-card hover:border-sky-500/50 hover:shadow-md hover:shadow-sky-500/5 transition-all text-left flex items-center gap-2.5 sm:gap-3 select-none cursor-pointer group active:scale-98"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <CalendarCheck className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="min-w-0 flex-1">
            {completedThisYear === undefined ? (
              <Skeleton className="h-6 w-10 rounded-lg mb-1" />
            ) : (
              <div className="text-lg sm:text-xl font-black tracking-tight text-card-foreground group-hover:text-sky-500 transition-colors">
                {yearStats.count}
              </div>
            )}
            <div className="text-[11px] sm:text-xs text-muted-foreground truncate">
              {isEn ? `Cleared ${currentYear}` : `Finis en ${currentYear}`}
            </div>
            {yearStats.hours > 0 && (
              <div className="text-[10px] text-sky-500/90 font-medium truncate mt-0.5 hidden sm:block">
                {yearStats.hours} {t.common.hoursAbbr}
              </div>
            )}
          </div>
        </button>

        {/* Backlog */}
        <button
          type="button"
          onClick={() => {
            if (onOpenLibraryStatus) {
              onOpenLibraryStatus('backlog');
            } else {
              onNavigateToView('library');
            }
          }}
          className="p-3 sm:p-3.5 rounded-2xl border border-border bg-card hover:border-amber-500/50 hover:shadow-md hover:shadow-amber-500/5 transition-all text-left flex items-center gap-2.5 sm:gap-3 select-none cursor-pointer group active:scale-98"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Layers className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="min-w-0 flex-1">
            {libraryStats === undefined ? (
              <Skeleton className="h-6 w-10 rounded-lg mb-1" />
            ) : (
              <div className="text-lg sm:text-xl font-black tracking-tight text-card-foreground group-hover:text-amber-500 transition-colors">
                {libraryStats.counts.backlog}
              </div>
            )}
            <div className="text-[11px] sm:text-xs text-muted-foreground truncate">{t.status.backlog}</div>
            <div className="text-[10px] text-amber-500/90 font-medium truncate mt-0.5 hidden sm:block">
              {isEn ? 'Waiting to play' : 'En attente'}
            </div>
          </div>
        </button>

        {/* Terminés (total) */}
        <button
          type="button"
          onClick={() => {
            if (onOpenLibraryStatus) {
              onOpenLibraryStatus('completed');
            } else {
              onNavigateToView('library');
            }
          }}
          className="p-3 sm:p-3.5 rounded-2xl border border-border bg-card hover:border-blue-500/50 hover:shadow-md hover:shadow-blue-500/5 transition-all text-left flex items-center gap-2.5 sm:gap-3 select-none cursor-pointer group active:scale-98"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <CheckCircle2 className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="min-w-0 flex-1">
            {libraryStats === undefined ? (
              <Skeleton className="h-6 w-10 rounded-lg mb-1" />
            ) : (
              <div className="text-lg sm:text-xl font-black tracking-tight text-card-foreground group-hover:text-blue-500 transition-colors">
                {(libraryStats.counts.completed || 0) + (libraryStats.counts.mastered || 0)}
              </div>
            )}
            <div className="text-[11px] sm:text-xs text-muted-foreground truncate">{t.home.completedGames}</div>
            {libraryStats && libraryStats.counts.mastered > 0 && (
              <div className="text-[10px] text-purple-400 font-medium truncate mt-0.5 hidden sm:block">
                {isEn ? `${libraryStats.counts.mastered} Platinum` : `dont ${libraryStats.counts.mastered} Platine`}
              </div>
            )}
          </div>
        </button>

        {/* Temps de jeu */}
        <button
          type="button"
          onClick={() => {
            onNavigateToView('wrapped');
          }}
          className="p-3 sm:p-3.5 rounded-2xl border border-border bg-card hover:border-purple-500/50 hover:shadow-md hover:shadow-purple-500/5 transition-all text-left flex items-center gap-2.5 sm:gap-3 select-none cursor-pointer group active:scale-98"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Clock className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="min-w-0 flex-1">
            {libraryStats === undefined ? (
              <Skeleton className="h-6 w-14 rounded-lg mb-1" />
            ) : (
              <div className="text-lg sm:text-xl font-black tracking-tight text-card-foreground group-hover:text-purple-500 transition-colors">
                {libraryStats.totalHours} <span className="text-xs font-normal text-muted-foreground">{t.common.hoursAbbr}</span>
              </div>
            )}
            <div className="text-[11px] sm:text-xs text-muted-foreground truncate">{t.home.hoursEstimated}</div>
            {libraryStats && libraryStats.averageRating > 0 && (
              <div className="text-[10px] text-muted-foreground/80 truncate mt-0.5 hidden sm:block">
                {isEn ? `Avg: ${libraryStats.averageRating}/100` : `Moy. : ${libraryStats.averageRating}/100`}
              </div>
            )}
          </div>
        </button>
      </section>

      {/* 3. MODULE 1 : En ce moment (Jeux en cours) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
              <Gamepad2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-foreground">
                {t.home.inProgressTitle} ({playingGames?.length || 0})
              </h3>
              <p className="text-[11px] text-muted-foreground">{t.home.inProgressSubtitle}</p>
            </div>
          </div>

          {playingGames && playingGames.length > 0 && (
            <button
              onClick={() => {
                if (onOpenLibraryStatus) {
                  onOpenLibraryStatus('playing');
                } else {
                  onNavigateToView('library');
                }
              }}
              className="text-xs text-brand hover:underline font-medium flex items-center gap-1 py-1.5 px-2 -mr-2 rounded-lg select-none"
            >
              <span>{isEn ? 'View all' : 'Voir tout'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {playingGames && playingGames.length > 0 ? (
          <div className="flex flex-wrap justify-center items-stretch gap-3.5 sm:gap-4">
            {playingGames.map((game) => {
              const tier = game.rating > 0 ? getRatingTier(game.rating, resolvedLanguage) : null;
              return (
                <div
                  key={game.id}
                  onClick={() => {
                    onSelectGame(game);
                  }}
                  className={`group relative p-3.5 sm:p-4 rounded-2xl border border-border bg-card hover:border-brand/50 hover:shadow-lg hover:shadow-brand/5 transition-all cursor-pointer flex gap-3.5 sm:gap-4 items-center justify-between min-w-0 ${
                    playingGames.length === 1
                      ? 'w-full max-w-lg shadow-sm'
                      : 'w-full sm:w-[calc(50%-0.6rem)] lg:w-[calc(33.333%-0.75rem)] max-w-md'
                  }`}
                >
                  {/* Jaquette */}
                  <div className="relative w-14 h-19 sm:w-16 sm:h-22 rounded-xl overflow-hidden bg-muted shrink-0 shadow-xs">
                    <img
                      src={game.coverUrl}
                      alt={game.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                    <div className="absolute top-1 left-1">
                      <StatusDot variant="emerald" size="sm" pulse />
                    </div>
                  </div>

                  {/* Infos du jeu */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
                    <div>
                      <h4 className="font-bold text-xs sm:text-sm text-foreground truncate group-hover:text-brand transition-colors">
                        {game.title}
                      </h4>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="readonly" className="text-[10px] py-0 px-1.5 rounded-md border-border text-muted-foreground">
                          {game.platform}
                        </Badge>
                        {tier && (
                          <span className={`text-[11px] font-mono font-bold ${tier.text}`}>
                            {game.rating}/100
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Heures & Actions rapides +1h et Terminé 🏆 */}
                    <div className="flex items-center justify-between pt-2 border-t border-border/60 mt-1">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="w-3.5 h-3.5 text-brand" />
                        <span className="font-semibold text-foreground font-mono">{game.hoursPlayed || 0}</span>
                        <span>{t.common.hoursAbbr}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => handleQuickAddHour(e, game)}
                          title="+1"
                          className="min-h-[32px] sm:min-h-0 text-xs sm:text-[11px] font-semibold px-2.5 py-1 sm:py-0.5 rounded-lg bg-brand/10 hover:bg-brand text-brand hover:text-white border border-brand/25 transition-all flex items-center gap-1 select-none active:scale-95 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>1 {t.common.hoursAbbr}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCompleteModalGame(game);
                          }}
                          title={t.home.completeAction}
                          className="min-h-[32px] sm:min-h-0 text-xs sm:text-[11px] font-semibold px-2.5 py-1 sm:py-0.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-400 hover:text-white border border-emerald-500/30 transition-all flex items-center gap-1 select-none active:scale-95 cursor-pointer shadow-2xs"
                        >
                          <Trophy className="w-3 h-3" />
                          <span>{t.home.completeAction}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* État vide chaleureux quand aucun jeu n'est en cours */
          <div className="p-6 sm:p-8 rounded-3xl border border-dashed border-border bg-card/60 flex flex-col items-center text-center max-w-xl mx-auto w-full">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500 mb-3 shadow-xs">
              <Gamepad2 className="w-6 h-6" />
            </div>
            <h4 className="text-sm sm:text-base font-bold text-foreground">
              {t.home.noPlayingGames}
            </h4>
            <p className="text-xs text-muted-foreground max-w-sm mt-1 mb-4">
              {isEn
                ? 'Move a game from your Backlog to "Playing" or search a new title to get started.'
                : 'Passez un jeu de votre Backlog en statut « En cours » ou recherchez une nouveauté pour démarrer votre suivi.'}
            </p>
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (onOpenLibraryStatus) {
                    onOpenLibraryStatus('backlog');
                  } else {
                    onNavigateToView('library');
                  }
                }}
                className="rounded-full text-xs flex items-center gap-1.5"
              >
                <Library className="w-3.5 h-3.5" />
                <span>{isEn ? 'Open my Backlog' : 'Ouvrir mon Backlog'}</span>
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  onOpenSearch();
                }}
                className="rounded-full bg-brand text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.common.addGame}</span>
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Grille 2 colonnes : Radar Personnel + Bilan Express */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {/* 3. MODULE 2 : Radar Wishlist Perso */}
        <section className="space-y-3.5 flex flex-col">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-500">
                <Compass className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-foreground">
                  {isEn ? 'My Wishlist Radar' : 'Mon Radar Wishlist'}
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  {isEn ? 'Upcoming releases from your wishlist' : 'Prochaines sorties de vos souhaits'}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                onNavigateToView('radar');
              }}
              className="text-xs text-brand hover:underline font-medium flex items-center gap-1 py-1.5 px-2 -mr-2 rounded-lg select-none"
            >
              <span>{isEn ? 'Full Radar' : 'Tout le Radar'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingWishlistGames.length > 0 ? (
            <div className="flex-1 space-y-3">
              {/* Jeu vedette : le plus proche */}
              {(() => {
                const spotlight = upcomingWishlistGames[0];
                const countdown = getReleaseCountdown(spotlight.releaseDateUnix, resolvedLanguage);
                return (
                  <div
                    onClick={() => {
                      onSelectGame(spotlight);
                    }}
                    className="group p-3.5 sm:p-4 rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/10 via-card to-card hover:border-indigo-500/60 transition-all cursor-pointer shadow-xs flex gap-3.5 items-center"
                  >
                    <img
                      src={spotlight.coverUrl}
                      alt={spotlight.title}
                      className="w-14 h-19 sm:w-16 sm:h-22 rounded-xl object-cover bg-muted shrink-0 shadow-sm group-hover:scale-105 transition-transform"
                      loading="lazy"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-bold ${
                            countdown.isUrgent
                              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/40'
                              : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
                          }`}
                        >
                          <Flame className="w-3 h-3 mr-1 text-amber-500" />
                          {countdown.text}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground truncate">
                          {spotlight.releaseDateUnix
                            ? formatReadableDate(spotlight.releaseDateUnix, resolvedLanguage)
                            : spotlight.releaseDateText}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-foreground truncate mt-1.5 group-hover:text-brand transition-colors">
                        {spotlight.title}
                      </h4>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{spotlight.platform}</p>
                    </div>
                  </div>
                );
              })()}

              {/* Suivants dans la liste (si plus d'un) */}
              {upcomingWishlistGames.length > 1 && (
                <div className="space-y-2">
                  {upcomingWishlistGames.slice(1, 3).map((g) => {
                    const cd = getReleaseCountdown(g.releaseDateUnix, resolvedLanguage);
                    return (
                      <div
                        key={g.id}
                        onClick={() => {
                          onSelectGame(g);
                        }}
                        className="p-2.5 rounded-xl border border-border bg-card hover:border-brand/40 transition-all cursor-pointer flex items-center justify-between gap-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={g.coverUrl}
                            alt={g.title}
                            className="w-7 h-9 rounded-md object-cover bg-muted shrink-0"
                            loading="lazy"
                          />
                          <div className="min-w-0">
                            <h5 className="font-medium text-foreground truncate max-w-[160px] sm:max-w-[200px]">
                              {g.title}
                            </h5>
                            <span className="text-[10px] text-muted-foreground">{g.platform}</span>
                          </div>
                        </div>

                        <Badge variant="readonly" className="text-[10px] shrink-0 font-medium border-border">
                          {cd.text}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* État vide si aucune sortie dans la wishlist */
            <div className="flex-1 p-6 rounded-3xl border border-dashed border-border bg-card/60 flex flex-col items-center justify-center text-center">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-500 mb-2.5">
                <Compass className="w-5 h-5" />
              </div>
              <h4 className="text-xs sm:text-sm font-bold text-foreground">
                {isEn ? 'No dated releases in your wishlist' : 'Aucune sortie datée dans vos souhaits'}
              </h4>
              <p className="text-[11px] text-muted-foreground max-w-xs mt-0.5 mb-3">
                {isEn
                  ? 'Add games you are anticipating from the Radar to track their launches here.'
                  : 'Ajoutez les jeux qui vous font envie depuis le Radar pour suivre leurs lancements ici.'}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onNavigateToView('radar');
                }}
                className="rounded-full text-xs h-8"
              >
                <span>{isEn ? 'Explore Radar' : 'Explorer le Radar'}</span>
                <ArrowRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
          )}
        </section>

        {/* 4. MODULE 3 : Profil Gamer Express & Bilan Annuel */}
        <section className="space-y-3.5 flex flex-col">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500">
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-foreground">
                  {isEn ? `Progress ${currentYear}` : `Progression ${currentYear}`}
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  {isEn ? `Your summary for ${currentYear}` : `Votre bilan de l'année en cours`}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                onNavigateToView('wrapped');
              }}
              className="text-xs text-brand hover:underline font-medium flex items-center gap-1 py-1.5 px-2 -mr-2 rounded-lg select-none"
            >
              <span>Game Wrapped</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 p-5 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between space-y-4">
            {/* Grille de stats rapides de l'année */}
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-xl bg-muted/50 border border-border/80">
                <div className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-blue-500" />
                  <span>{t.status.completed}</span>
                </div>
                <div className="text-lg sm:text-xl font-black text-foreground mt-0.5">
                  {yearStats.count}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-muted/50 border border-border/80">
                <div className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
                  <Clock className="w-3 h-3 text-purple-500" />
                  <span>{isEn ? 'Time' : 'Temps'}</span>
                </div>
                <div className="text-lg sm:text-xl font-black text-foreground mt-0.5">
                  {yearStats.hours} <span className="text-[10px] font-normal text-muted-foreground">{t.common.hoursAbbr}</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-muted/50 border border-border/80">
                <div className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
                  <Sparkles className="w-3 h-3 text-emerald-500" />
                  <span>{isEn ? 'Average' : 'Moyenne'}</span>
                </div>
                <div className="text-lg sm:text-xl font-black text-foreground mt-0.5">
                  {yearStats.avgRating}{' '}
                  <span className="text-[10px] font-normal text-muted-foreground">/100</span>
                </div>
              </div>
            </div>

            {/* Bannière d'accès direct au Bilan Wrapped */}
            <Button
              onClick={() => {
                onNavigateToView('wrapped');
              }}
              className="w-full rounded-xl bg-gradient-to-r from-brand via-brand to-purple-600 hover:opacity-95 text-white font-semibold text-xs h-10 shadow-sm flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>
                {isEn
                  ? `Generate my ${currentYear} Game Wrapped Retrospective`
                  : `Générer ma Rétrospective Game Wrapped ${currentYear}`}
              </span>
              <ArrowRight className="w-3.5 h-3.5 ml-auto" />
            </Button>
          </div>
        </section>
      </div>

      {/* Modale d'action rapide pour terminer une session active */}
      <QuickCompleteModal
        game={completeModalGame}
        open={Boolean(completeModalGame)}
        onOpenChange={(open) => {
          if (!open) setCompleteModalGame(null);
        }}
      />
    </div>
  );
}

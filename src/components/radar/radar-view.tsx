import { useState, useEffect, useTransition, useMemo } from 'react';
import { getUpcomingIgdbGames } from '@/services/igdb';
import { useUserGames } from '@/db/hooks';
import { addGame } from '@/db/operations';
import { getReleaseCountdown, formatReadableDate } from '@/lib/date-utils';
import { useAppSettings } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import { haptics } from '@/lib/haptics';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { CustomSelect, type SelectOption } from '@/components/ui/select';
import { RadarGlobalListItem, RadarPersonalListItem } from './radar-list-item';
import {
  Compass,
  Bookmark,
  Calendar,
  Flame,
  Plus,
  Check,
  Loader2,
  AlertCircle,
  Clock,
  ArrowUpDown,
  Gamepad2,
  LayoutGrid,
  List,
  ArrowRight,
} from 'lucide-react';
import type { NormalizedGame } from '@/types/igdb';
import type { LibraryLayoutMode } from '@/types/game';

interface RadarViewProps {
  onOpenGameDetail?: (igdbId: number) => void;
  onOpenAddToRadar?: () => void;
}

export function RadarView({ onOpenGameDetail, onOpenAddToRadar }: RadarViewProps) {
  const [subTab, setSubTab] = useState<'personal' | 'global'>('personal');
  const [days, setDays] = useState<number>(90);
  const [sortOrder, setSortOrder] = useState<'date' | 'hypes'>('hypes');
  const [platformFilter, setPlatformFilter] = useState<string>('all');

  const { settings, updateSettings } = useAppSettings();
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const layoutMode: LibraryLayoutMode = settings.radarLayout || 'grid';

  const sortOptions: SelectOption<string>[] = useMemo(
    () => [
      { value: 'hypes', label: t.radar.sortHypes, icon: '🔥' },
      { value: 'date', label: t.radar.sortDate, icon: '📅' },
    ],
    [t]
  );

  const radarPlatforms: SelectOption<string>[] = useMemo(
    () => [
      { value: 'all', label: t.radar.allPlatforms },
      { value: 'PS5', label: 'PlayStation 5' },
      { value: 'Switch 2', label: 'Nintendo Switch 2' },
      { value: 'PC', label: 'PC (Windows)' },
      { value: 'Xbox', label: 'Xbox Series' },
      { value: 'Switch', label: 'Nintendo Switch' },
    ],
    [t]
  );

  const [globalGames, setGlobalGames] = useState<NormalizedGame[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [addingId, setAddingId] = useState<number | null>(null);

  // Jeux de la base locale pour comparaison
  const localGames = useUserGames();
  const localIgdbMap = new Map(localGames?.map((g) => [g.igdbId, g]) || []);

  // Force le retour en haut de page à chaque changement d'onglet
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [subTab]);

  // Chargement du Radar Global lors du changement d'univers ou d'horizon temporel
  useEffect(() => {
    if (subTab !== 'global') return;

    startTransition(async () => {
      const res = await getUpcomingIgdbGames({ days, limit: 50 });
      if (res.error) {
        setError(res.error);
        setGlobalGames([]);
      } else {
        setError(null);
        setGlobalGames(res.games);
      }
    });
  }, [subTab, days]);

  const handleAddToWishlist = async (game: NormalizedGame) => {
    setAddingId(game.igdbId);
    try {
      await addGame({
        igdbId: game.igdbId,
        title: game.title,
        coverUrl: game.coverUrl,
        summary: game.summary,
        developers: game.developers,
        publishers: game.publishers,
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
      setAddingId(null);
    }
  };

  // Filtrage intelligent par plateforme et tri cohérent
  const filteredGlobalGames = useMemo(() => {
    const list = globalGames.filter((g) => {
      if (platformFilter === 'all') return true;
      const filterLower = platformFilter.toLowerCase();

      return g.platforms.some((p) => {
        const pLower = p.toLowerCase();
        if (filterLower === 'switch 2') {
          return pLower.includes('switch 2');
        }
        if (filterLower === 'switch') {
          return pLower.includes('switch') && !pLower.includes('switch 2');
        }
        if (filterLower === 'ps5') {
          return pLower.includes('ps5') || pLower.includes('playstation 5');
        }
        if (filterLower === 'xbox') {
          return pLower.includes('xbox');
        }
        if (filterLower === 'pc') {
          return pLower.includes('pc') || pLower.includes('windows');
        }
        return pLower.includes(filterLower);
      });
    });

    if (sortOrder === 'date') {
      return [...list].sort((a, b) => {
        const dateDiff = (a.releaseDateUnix || 0) - (b.releaseDateUnix || 0);
        if (dateDiff !== 0) return dateDiff;
        return (b.hypes || 0) - (a.hypes || 0);
      });
    }

    return [...list].sort((a, b) => (b.hypes || 0) - (a.hypes || 0));
  }, [globalGames, platformFilter, sortOrder]);

  // Jeux pour "Mon Radar Perso" (jeux enregistrés en Wishlist/Radar)
  const personalRadarGames = useMemo(() => {
    return (localGames || [])
      .filter((g) => g.status === 'wishlist')
      .sort((a, b) => {
        const timeA = a.releaseDateUnix || Infinity;
        const timeB = b.releaseDateUnix || Infinity;
        if (timeA !== timeB) return timeA - timeB;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
  }, [localGames]);

  const handleSubTabChange = (tab: 'global' | 'personal') => {
    haptics.selection();
    setSubTab(tab);
  };

  const handleLayoutModeChange = (mode: LibraryLayoutMode) => {
    updateSettings({ radarLayout: mode });
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Onglets Majeurs du Radar : Mon Radar Perso en 1er, Sorties Mondiales en 2nd (Pleine Largeur) */}
      <nav
        aria-label="Univers du Radar de sorties"
        className="flex items-center gap-2 p-1.5 rounded-3xl bg-muted/70 border border-border/80 shadow-xs"
      >
        <button
          type="button"
          onClick={() => handleSubTabChange('personal')}
          className={`flex-1 min-h-[46px] sm:min-h-[42px] py-2 px-3 sm:px-4 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 ${
            subTab === 'personal'
              ? 'bg-brand text-white shadow-md shadow-brand/25 ring-1 ring-brand/40 font-extrabold'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          <span>{t.radar.tabPersonal}</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
              subTab === 'personal'
                ? 'bg-white/20 text-white'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            {personalRadarGames.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSubTabChange('global')}
          className={`flex-1 min-h-[46px] sm:min-h-[42px] py-2 px-3 sm:px-4 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 ${
            subTab === 'global'
              ? 'bg-brand text-white shadow-md shadow-brand/25 ring-1 ring-brand/40 font-extrabold'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>{isEn ? 'Global Releases' : 'Sorties Mondiales'}</span>
        </button>
      </nav>

      {/* 2. Panneau de Contrôle Radar : Outils de Tri, Filtres & Bascule Grille/Liste (Card dédiée) */}
      <section className="relative z-10 rounded-2xl border border-border/80 bg-card/60 dark:bg-neutral-900/40 p-2.5 sm:p-3 backdrop-blur-sm shadow-xs">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 text-xs">
          {subTab === 'global' ? (
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
              {/* Ligne 1 mobile : Fenêtre 30j/60j/90j + Bascule Grille/Liste mobile */}
              <div className="flex items-center justify-between gap-2 w-full sm:w-auto">
                <div
                  className="flex items-center gap-0.5 bg-card dark:bg-neutral-900/60 p-0.5 rounded-xl border border-border shadow-xs shrink-0"
                  title={isEn ? 'Upcoming releases window' : 'Période des sorties à venir'}
                >
                  {[30, 60, 90].map((d) => {
                    const isSelected = days === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setDays(d);
                        }}
                        className={`text-xs font-semibold px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-lg transition-all cursor-pointer select-none active:scale-95 ${
                          isSelected
                            ? 'bg-brand text-white shadow-xs'
                            : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
                        }`}
                      >
                        {d} {isEn ? 'd' : 'j'}
                      </button>
                    );
                  })}
                </div>

                {/* Bascule Grille / Liste (visible en Ligne 1 sur mobile uniquement) */}
                <div className="flex sm:hidden items-center bg-muted/60 dark:bg-neutral-900/70 p-0.5 rounded-xl border border-border shrink-0 shadow-inner">
                  <button
                    type="button"
                    onClick={() => handleLayoutModeChange('grid')}
                    className={`min-w-[34px] min-h-[34px] flex items-center justify-center p-1.5 rounded-lg transition-all cursor-pointer ${
                      layoutMode === 'grid'
                        ? 'bg-card text-foreground font-semibold shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    aria-label={isEn ? 'Grid cover view' : 'Affichage en Grille de jaquettes'}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLayoutModeChange('list')}
                    className={`min-w-[34px] min-h-[34px] flex items-center justify-center p-1.5 rounded-lg transition-all cursor-pointer ${
                      layoutMode === 'list'
                        ? 'bg-card text-foreground font-semibold shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    aria-label={isEn ? 'Detailed list view' : 'Affichage en Liste détaillée'}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Ligne 2 mobile : Tri + Plateforme en grille 50/50 */}
              <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:w-auto">
                <CustomSelect
                  value={sortOrder}
                  onChange={(val) => setSortOrder(val as 'date' | 'hypes')}
                  options={sortOptions}
                  icon={<ArrowUpDown className="w-3.5 h-3.5" />}
                  title={isEn ? 'Sort releases by' : 'Ordre de classement des sorties'}
                  className="w-full sm:w-auto"
                />

                <CustomSelect
                  value={platformFilter}
                  onChange={setPlatformFilter}
                  options={radarPlatforms}
                  icon={<Gamepad2 className="w-3.5 h-3.5" />}
                  isActive={platformFilter !== 'all'}
                  align="right"
                  title={isEn ? 'Filter by gaming platform' : 'Filtrer par plateforme de jeu'}
                  className="w-full sm:w-auto"
                />
              </div>
            </div>
          ) : (
            <div className="text-xs text-muted-foreground">
              {isEn
                ? 'Personal countdowns from your local Wishlist.'
                : 'Comptes à rebours personnalisés issus de votre Wishlist locale.'}
            </div>
          )}

          {/* Côté Droit : Bascule Grille/Liste (Desktop ou onglet Wishlist) & Compteur */}
          <div className={`${subTab === 'global' ? 'hidden sm:flex' : 'flex'} items-center gap-2.5 ml-auto`}>
            {/* Bascule Grille / Liste */}
            <div className="flex items-center bg-muted/60 dark:bg-neutral-900/70 p-0.5 rounded-xl border border-border shrink-0 shadow-inner">
              <button
                type="button"
                onClick={() => handleLayoutModeChange('grid')}
                className={`min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 rounded-lg transition-all cursor-pointer ${
                  layoutMode === 'grid'
                    ? 'bg-card text-foreground font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title={isEn ? 'Grid cover view' : 'Affichage en Grille de jaquettes'}
                aria-label={isEn ? 'Grid cover view' : 'Affichage en Grille de jaquettes'}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleLayoutModeChange('list')}
                className={`min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 rounded-lg transition-all cursor-pointer ${
                  layoutMode === 'list'
                    ? 'bg-card text-foreground font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title={isEn ? 'Detailed list view' : 'Affichage en Liste détaillée'}
                aria-label={isEn ? 'Detailed list view' : 'Affichage en Liste détaillée'}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Compteur de sorties */}
            <div className="text-[11px] text-muted-foreground font-medium shrink-0">
              {subTab === 'global' ? (
                isPending ? (
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Loader2 className="w-3 h-3 animate-spin text-brand" /> {isEn ? 'Scanning...' : 'Scan...'}
                  </span>
                ) : (
                  <span>
                    <strong className="text-foreground font-semibold">{filteredGlobalGames.length}</strong>{' '}
                    {isEn
                      ? filteredGlobalGames.length > 1
                        ? 'releases'
                        : 'release'
                      : 'sorties'}
                  </span>
                )
              ) : (
                <span>
                  <strong className="text-foreground font-semibold">{personalRadarGames.length}</strong>{' '}
                  {isEn
                    ? personalRadarGames.length > 1
                      ? 'games'
                      : 'game'
                    : personalRadarGames.length > 1
                    ? 'jeux'
                    : 'jeu'}
                </span>
              )}
            </div>

            {onOpenAddToRadar && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onOpenAddToRadar}
                className="hidden md:inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border-brand/40 bg-brand/10 hover:bg-brand text-brand hover:text-white text-xs font-bold shadow-xs transition-all cursor-pointer shrink-0 active:scale-95"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{t.radar.addToWishlist}</span>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Affichage : Radar Global */}
      {subTab === 'global' && (
        <div className="relative z-0">
          {isPending && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-brand/20 bg-brand/5 text-xs text-brand font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>
                  {isEn
                    ? `Scanning IGDB global releases over ${days} days...`
                    : `Scan des sorties mondiales IGDB sur ${days} jours en cours...`}
                </span>
              </div>

              {layoutMode === 'list' ? (
                /* Skeletons Liste Radar Global */
                <div className="flex flex-col gap-2 sm:gap-2.5">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-2xl border border-border bg-card/60 shadow-xs"
                    >
                      <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
                        <Skeleton className="w-12 h-16 sm:w-14 sm:h-18 rounded-xl shrink-0" />
                        <div className="min-w-0 flex-1 space-y-2">
                          <Skeleton className="h-4 w-44 max-w-[70%]" />
                          <div className="flex items-center gap-2">
                            <Skeleton className="h-3 w-16" />
                            <Skeleton className="h-3 w-28" />
                          </div>
                        </div>
                      </div>
                      <Skeleton className="h-8 w-24 rounded-xl shrink-0" />
                    </div>
                  ))}
                </div>
              ) : (
                /* Skeletons Grille Radar Global */
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div
                      key={i}
                      className="flex flex-col rounded-2xl border border-border bg-card overflow-hidden shadow-sm"
                    >
                      <div className="relative aspect-[3/4] w-full">
                        <Skeleton className="w-full h-full rounded-none" />
                        <div className="absolute top-2 left-2">
                          <Skeleton className="h-4 w-12 rounded-md" />
                        </div>
                      </div>
                      <div className="p-3 space-y-2">
                        <Skeleton className="h-3.5 w-4/5" />
                        <Skeleton className="h-3 w-1/2" />
                        <div className="pt-2 flex justify-between items-center">
                          <Skeleton className="h-6 w-16 rounded-md" />
                          <Skeleton className="h-7 w-7 rounded-lg" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {error && !isPending && (
            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-sm">{isEn ? 'Unable to load Radar' : 'Impossible de charger le Radar'}</p>
                <p className="text-muted-foreground text-xs mt-1">{error}</p>
              </div>
            </div>
          )}

          {!isPending && !error && filteredGlobalGames.length === 0 && (
            <div className="py-20 text-center text-muted-foreground text-sm">
              {isEn
                ? 'No releases found for this time window and filter.'
                : 'Aucun lancement trouvé pour cette période et ce filtre.'}
            </div>
          )}

          {!isPending && !error && filteredGlobalGames.length > 0 && (
            layoutMode === 'list' ? (
              /* Vue Liste Détaillée Radar Global */
              <div className="flex flex-col gap-2 sm:gap-2.5">
                {filteredGlobalGames.map((game) => (
                  <RadarGlobalListItem
                    key={game.igdbId}
                    game={game}
                    localGame={localIgdbMap.get(game.igdbId)}
                    isAdding={addingId === game.igdbId}
                    onAddToWishlist={handleAddToWishlist}
                    onOpenGameDetail={onOpenGameDetail}
                  />
                ))}
              </div>
            ) : (
              /* Vue Grille de Jaquettes HD Radar Global */
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                {filteredGlobalGames.map((game) => {
                  const countdown = getReleaseCountdown(game.releaseDateUnix, resolvedLanguage);
                  const localGame = localIgdbMap.get(game.igdbId);
                  const isAdding = addingId === game.igdbId;

                  return (
                    <div
                      key={game.igdbId}
                      className="group relative flex flex-col rounded-2xl border border-border bg-card overflow-hidden hover:border-brand/50 transition-all md:hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10 shadow-sm"
                    >
                      <div className="relative aspect-[3/4] w-full bg-muted overflow-hidden">
                        <img
                          src={game.coverUrl}
                          alt={game.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                        />
                        {/* Badge Compte à Rebours */}
                        <div className="absolute top-2 left-2 right-2 flex items-center justify-between">
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border backdrop-blur-md shadow-sm ${countdown.badgeClass}`}
                          >
                            {countdown.text}
                          </span>

                          {game.hypes !== undefined && game.hypes > 0 && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border backdrop-blur-md bg-amber-500/90 text-neutral-950 border-amber-400 flex items-center gap-1 shadow-sm">
                              <Flame className="w-3 h-3 text-neutral-950" />
                              {game.hypes}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-3 flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="font-semibold text-xs sm:text-sm text-card-foreground line-clamp-1" title={game.title}>
                            {game.title}
                          </h4>
                          <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-brand" />
                            <span>{formatReadableDate(game.releaseDateUnix, resolvedLanguage)}</span>
                          </p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-border/80 flex items-center justify-between text-xs gap-2">
                          <span
                            className="text-[11px] text-muted-foreground font-medium truncate max-w-[95px]"
                            title={game.platforms.join(', ')}
                          >
                            {game.platforms
                              .map((p) => {
                                if (p.includes('Switch 2')) return 'Switch 2';
                                if (p.includes('PlayStation 5') || p.includes('PS5')) return 'PS5';
                                if (p.includes('Xbox Series')) return 'Xbox';
                                if (p.includes('Nintendo Switch')) return 'Switch';
                                if (p.includes('PC')) return 'PC';
                                return p;
                              })
                              .slice(0, 2)
                              .join(', ')}
                          </span>

                          {localGame ? (
                            <Badge
                              variant="readonly"
                              className="text-[10px] px-2.5 py-1 rounded-xl text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/15 flex items-center gap-1 font-medium shadow-xs"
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
                              onClick={() => handleAddToWishlist(game)}
                              className="h-8 sm:h-7 text-xs rounded-xl border-brand/40 bg-brand/10 hover:bg-brand/20 text-brand font-medium flex items-center gap-1.5 px-3 sm:px-2.5 cursor-pointer shadow-xs transition-all hover:scale-[1.02] active:scale-95"
                            >
                              {isAdding ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Plus className="w-3 h-3" />
                              )}
                              Wishlist
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>
      )}

      {/* Affichage : Mon Radar Perso */}
      {subTab === 'personal' && (
        <div className="relative z-0">
          {personalRadarGames.length === 0 ? (
            <div className="py-16 sm:py-20 text-center flex flex-col items-center justify-center border border-dashed border-border rounded-3xl p-6 sm:p-10 bg-card/60 dark:bg-neutral-900/20 max-w-xl mx-auto shadow-xs">
              <div className="w-16 h-16 rounded-2xl bg-brand/10 border border-brand/25 flex items-center justify-center text-brand mb-4 shadow-sm">
                <Bookmark className="w-8 h-8" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-foreground">
                {isEn ? 'Your Personal Radar is empty' : 'Votre Radar Personnel est vide'}
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-md mt-1.5 mb-6 leading-relaxed">
                {isEn
                  ? 'No games tracked yet. Browse upcoming releases in the "Global Releases" tab (2nd tab) to add your anticipated titles with one tap.'
                  : 'Vous n’avez aucun jeu en attente. Découvrez les sorties mondiales à venir dans le second onglet et ajoutez vos jeux les plus attendus en 1 clic.'}
              </p>
              <Button
                onClick={() => setSubTab('global')}
                className="h-11 px-5 rounded-2xl bg-brand hover:bg-brand/90 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-brand/25 transition-all active:scale-95 cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                <span>{isEn ? 'Browse Global Releases (2nd tab)' : 'Découvrir les Sorties Mondiales (2ème onglet)'}</span>
                <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          ) : layoutMode === 'list' ? (
            /* Vue Liste Détaillée Mon Radar Perso */
            <div className="flex flex-col gap-2 sm:gap-2.5">
              {personalRadarGames.map((game) => (
                <RadarPersonalListItem
                  key={game.id}
                  game={game}
                  onOpenGameDetail={onOpenGameDetail}
                />
              ))}
            </div>
          ) : (
            /* Vue Grille Mon Radar Perso */
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
              {personalRadarGames.map((game) => {
                const countdown = getReleaseCountdown(game.releaseDateUnix, resolvedLanguage);

                return (
                  <div
                    key={game.id}
                    onClick={() => onOpenGameDetail?.(game.igdbId)}
                    className="group relative flex flex-col rounded-2xl border border-border bg-card overflow-hidden hover:border-brand/50 transition-all md:hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10 cursor-pointer shadow-sm"
                  >
                    <div className="relative aspect-[3/4] w-full bg-muted overflow-hidden">
                      <img
                        src={game.coverUrl}
                        alt={game.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                      <div className="absolute top-2 left-2">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border backdrop-blur-md shadow-sm ${countdown.badgeClass}`}
                        >
                          {countdown.text}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="font-semibold text-xs sm:text-sm text-card-foreground line-clamp-1" title={game.title}>
                          {game.title}
                        </h4>
                        <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-brand" />
                          <span>{game.releaseDateText || formatReadableDate(game.releaseDateUnix, resolvedLanguage)}</span>
                        </p>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-border/80 flex items-center justify-between text-xs text-muted-foreground">
                        <span className="font-medium text-foreground/80">{game.platform}</span>
                        <Badge
                          variant="readonly"
                          className="text-[10px] px-2 py-0.5 rounded-lg bg-muted text-foreground border border-border/80 font-medium"
                        >
                          {t.status[game.status] || game.status}
                        </Badge>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useState, useEffect, useTransition, useMemo } from 'react';
import { getUpcomingIgdbGames } from '@/services/igdb';
import { useUserGames } from '@/db/hooks';
import { addGame } from '@/db/operations';
import { getReleaseCountdown, formatReadableDate } from '@/lib/date-utils';
import { haptics } from '@/lib/haptics';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
} from 'lucide-react';
import type { NormalizedGame } from '@/types/igdb';

interface RadarViewProps {
  onOpenGameDetail?: (igdbId: number) => void;
}

export function RadarView({ onOpenGameDetail }: RadarViewProps) {
  const [subTab, setSubTab] = useState<'global' | 'personal'>('global');
  const [days, setDays] = useState<number>(90);
  const [sortOrder, setSortOrder] = useState<'date' | 'hypes'>('hypes');
  const [platformFilter, setPlatformFilter] = useState<string>('all');

  const [globalGames, setGlobalGames] = useState<NormalizedGame[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [addingId, setAddingId] = useState<number | null>(null);

  // Jeux de la base locale pour comparaison
  const localGames = useUserGames();
  const localIgdbMap = new Map(localGames?.map((g) => [g.igdbId, g]) || []);

  // Chargement du Radar Global lors du changement de filtre
  useEffect(() => {
    if (subTab !== 'global') return;

    startTransition(async () => {
      const res = await getUpcomingIgdbGames({ days, sort: sortOrder, limit: 50 });
      if (res.error) {
        setError(res.error);
        setGlobalGames([]);
      } else {
        setError(null);
        setGlobalGames(res.games);
      }
    });
  }, [subTab, days, sortOrder]);

  const handleAddToWishlist = async (game: NormalizedGame) => {
    setAddingId(game.igdbId);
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
      setAddingId(null);
    }
  };

  // Filtrage intelligent par plateforme côté client
  const filteredGlobalGames = globalGames.filter((g) => {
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

  // Heure de référence figée pour le rendu pur
  const [currentTimestamp] = useState(() => Date.now());

  // Jeux pour "Mon Radar Perso" (jeux en Wishlist ou futurs non parus)
  const personalRadarGames = useMemo(() => {
    return (localGames || [])
      .filter((g) => g.status === 'wishlist' || (g.releaseDateUnix && g.releaseDateUnix > currentTimestamp))
      .sort((a, b) => (a.releaseDateUnix || 9999999999999) - (b.releaseDateUnix || 9999999999999));
  }, [localGames, currentTimestamp]);

  return (
    <div className="space-y-6">
      {/* Sélecteur de sous-onglet : Radar Global vs Mon Radar Perso */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-2 rounded-2xl bg-card border border-border shadow-sm">
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={subTab === 'global' ? 'default' : 'ghost'}
            onClick={() => setSubTab('global')}
            className={`h-9 text-xs rounded-xl flex items-center gap-2 ${
              subTab === 'global'
                ? 'bg-brand hover:brightness-110 text-white font-semibold shadow-md shadow-brand/20'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Radar Global (Découverte)</span>
          </Button>

          <Button
            size="sm"
            variant={subTab === 'personal' ? 'default' : 'ghost'}
            onClick={() => setSubTab('personal')}
            className={`h-9 text-xs rounded-xl flex items-center gap-2 ${
              subTab === 'personal'
                ? 'bg-brand hover:brightness-110 text-white font-semibold shadow-md shadow-brand/20'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span>Mon Radar Perso ({personalRadarGames.length})</span>
          </Button>
        </div>

        {subTab === 'global' && (
          <div className="flex items-center gap-2 px-2 overflow-x-auto pb-1 sm:pb-0">
            {/* Fenêtre temporelle */}
            <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border shrink-0">
              {[30, 60, 90].map((d) => (
                <button
                  key={d}
                  onClick={() => setDays(d)}
                  className={`text-[11px] px-2.5 py-1 rounded-lg font-medium transition-colors ${
                    days === d
                      ? 'bg-card text-foreground font-semibold shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {d}j
                </button>
              ))}
            </div>

            {/* Tri */}
            <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border shrink-0">
              <button
                onClick={() => setSortOrder('date')}
                className={`text-[11px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 transition-colors ${
                  sortOrder === 'date'
                    ? 'bg-card text-foreground font-semibold shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Trier par date chronologique"
              >
                <Calendar className="w-3 h-3" /> Date
              </button>
              <button
                onClick={() => setSortOrder('hypes')}
                className={`text-[11px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 transition-colors ${
                  sortOrder === 'hypes'
                    ? 'bg-card text-foreground font-semibold shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Trier par popularité d'attente (Hype)"
              >
                <Flame className="w-3 h-3 text-amber-500" /> Hype
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Barre de filtre par plateforme pour le Radar Global */}
      {subTab === 'global' && (
        <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-border text-xs">
          <span className="text-muted-foreground mr-2">Plateformes :</span>
          {[
            { id: 'all', label: 'Toutes' },
            { id: 'PS5', label: 'PlayStation 5' },
            { id: 'Switch 2', label: 'Nintendo Switch 2' },
            { id: 'PC', label: 'PC' },
            { id: 'Xbox', label: 'Xbox' },
            { id: 'Switch', label: 'Switch 1' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setPlatformFilter(item.id)}
              className={`px-2.5 py-1 rounded-lg border text-xs transition-colors ${
                platformFilter === item.id
                  ? 'bg-foreground text-background font-semibold border-foreground shadow-sm'
                  : 'bg-card border-border text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Affichage : Radar Global */}
      {subTab === 'global' && (
        <div>
          {isPending && (
            <div className="py-20 text-center flex flex-col items-center justify-center">
              <Loader2 className="w-8 h-8 text-brand animate-spin mb-3" />
              <p className="text-sm text-muted-foreground">Scan des sorties mondiales IGDB sur {days} jours...</p>
            </div>
          )}

          {error && !isPending && (
            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-sm">Impossible de charger le Radar</p>
                <p className="text-muted-foreground text-xs mt-1">{error}</p>
              </div>
            </div>
          )}

          {!isPending && !error && filteredGlobalGames.length === 0 && (
            <div className="py-20 text-center text-muted-foreground text-sm">
              Aucun lancement trouvé pour cette période et ce filtre.
            </div>
          )}

          {!isPending && !error && filteredGlobalGames.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {filteredGlobalGames.map((game) => {
                const countdown = getReleaseCountdown(game.releaseDateUnix);
                const localGame = localIgdbMap.get(game.igdbId);
                const isAdding = addingId === game.igdbId;

                return (
                  <div
                    key={game.igdbId}
                    className="group relative flex flex-col rounded-2xl border border-border bg-card overflow-hidden hover:border-brand/50 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10 shadow-sm"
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
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border backdrop-blur-md shadow-sm ${countdown.badgeClass}`}
                        >
                          {countdown.text}
                        </span>

                        {game.hypes !== undefined && game.hypes > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md border backdrop-blur-md bg-amber-500/90 text-neutral-950 border-amber-400 flex items-center gap-1 shadow-sm">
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
                          <Clock className="w-3 h-3" />
                          <span>{formatReadableDate(game.releaseDateUnix)}</span>
                        </p>
                      </div>

                      <div className="mt-3 pt-2 border-t border-border flex items-center justify-between text-xs">
                        <span
                          className="text-[11px] text-muted-foreground font-medium truncate max-w-[100px]"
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
                            variant="outline"
                            className="text-[10px] px-1.5 py-0.5 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/15 flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" /> Dans la ludothèque
                          </Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isAdding}
                            onClick={() => handleAddToWishlist(game)}
                            className="h-7 text-xs border-brand/30 bg-brand/10 hover:bg-brand/20 text-brand font-medium flex items-center gap-1 px-2"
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
          )}
        </div>
      )}

      {/* Affichage : Mon Radar Perso */}
      {subTab === 'personal' && (
        <div>
          {personalRadarGames.length === 0 ? (
            <div className="py-20 text-center flex flex-col items-center justify-center border border-dashed border-border rounded-3xl p-8 bg-card/60 dark:bg-neutral-900/20">
              <div className="w-16 h-16 rounded-2xl bg-brand/10 border border-brand/25 flex items-center justify-center text-brand mb-4 shadow-sm">
                <Bookmark className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">Aucun jeu dans votre Radar Perso</h3>
              <p className="text-sm text-muted-foreground max-w-md mt-1 mb-6">
                Ajoutez des jeux à venir en Wishlist depuis le Radar Global pour suivre vos comptes à rebours personnels.
              </p>
              <Button
                onClick={() => setSubTab('global')}
                className="bg-brand hover:brightness-110 text-white flex items-center gap-2 shadow-md shadow-brand/25"
              >
                <Compass className="w-4 h-4" />
                <span>Explorer le Radar Global</span>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {personalRadarGames.map((game) => {
                const countdown = getReleaseCountdown(game.releaseDateUnix);

                return (
                  <div
                    key={game.id}
                    onClick={() => onOpenGameDetail?.(game.igdbId)}
                    className="group relative flex flex-col rounded-2xl border border-border bg-card overflow-hidden hover:border-brand/50 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10 cursor-pointer shadow-sm"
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
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border backdrop-blur-md shadow-sm ${countdown.badgeClass}`}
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
                          <span>{game.releaseDateText || formatReadableDate(game.releaseDateUnix)}</span>
                        </p>
                      </div>

                      <div className="mt-3 pt-2 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                        <span>{game.platform}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-foreground border border-border">
                          {game.status}
                        </span>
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

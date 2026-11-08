import { useState, useEffect } from 'react';
import { GameSearchDialog } from '@/components/game/game-search-dialog';
import { GameDetailDialog } from '@/components/game/game-detail-dialog';
import { DataManagementDialog } from '@/components/backup/data-management-dialog';
import { BottomDock, type ActiveView } from '@/components/layout/bottom-dock';
import { RadarView } from '@/components/radar/radar-view';
import { TgaView } from '@/components/tga/tga-view';
import { WrappedView } from '@/components/wrapped/wrapped-view';
import { useUserGames, useLibraryStats } from '@/db/hooks';
import { deleteGame } from '@/db/operations';
import { calculateCriticDelta, getRatingTier } from '@/lib/rating-utils';
import { haptics } from '@/lib/haptics';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Gamepad2,
  Search,
  HardDrive,
  Trash2,
  Clock,
  Sparkles,
  Trophy,
  Flame,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import type { GameStatus, UserGame } from '@/types/game';

const STATUS_LABELS: Record<GameStatus, { label: string; color: string }> = {
  playing: { label: 'En cours', color: 'bg-emerald-950 text-emerald-400 border-emerald-800/40' },
  completed: { label: 'Terminé', color: 'bg-blue-950 text-blue-400 border-blue-800/40' },
  mastered: { label: '100% / Platine', color: 'bg-purple-950 text-purple-400 border-purple-800/40' },
  backlog: { label: 'Backlog', color: 'bg-neutral-800 text-neutral-300 border-neutral-700' },
  wishlist: { label: 'Wishlist', color: 'bg-amber-950 text-amber-400 border-amber-800/40' },
  dropped: { label: 'Abandonné', color: 'bg-rose-950 text-rose-400 border-rose-800/40' },
};

function getCardPlatformBadge(platform: string) {
  const p = platform.toLowerCase();
  if (p.includes('switch 2')) return 'bg-rose-950/70 text-rose-300 border-rose-800/50';
  if (p.includes('switch')) return 'bg-red-950/70 text-red-300 border-red-800/50';
  if (p.includes('ps5') || p.includes('playstation 5')) return 'bg-blue-950/70 text-blue-300 border-blue-800/50';
  if (p.includes('xbox')) return 'bg-emerald-950/70 text-emerald-300 border-emerald-800/50';
  if (p.includes('steam deck') || p.includes('deck')) return 'bg-purple-950/70 text-purple-300 border-purple-800/50';
  if (p.includes('pc')) return 'bg-neutral-800/80 text-neutral-300 border-neutral-700/60';
  return 'bg-neutral-900 text-neutral-400 border-neutral-800';
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('library');
  const [searchOpen, setSearchOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);
  const [selectedGame, setSelectedGame] = useState<UserGame | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<GameStatus | 'all'>('all');

  const games = useUserGames(selectedStatus === 'all' ? undefined : selectedStatus);
  const allGames = useUserGames();
  const stats = useLibraryStats();

  // Raccourci clavier global ⌘K / Ctrl+K pour ouvrir la recherche
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        haptics.selection();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleOpenDetail = (game: UserGame) => {
    haptics.selection();
    setSelectedGame(game);
    setDetailOpen(true);
  };

  const handleOpenDetailByIgdbId = (igdbId: number) => {
    const found = allGames?.find((g) => g.igdbId === igdbId);
    if (found) {
      haptics.selection();
      setSelectedGame(found);
      setDetailOpen(true);
    }
  };

  const handleStatusFilterChange = (st: GameStatus | 'all') => {
    haptics.selection();
    setSelectedStatus(st);
  };

  const handleDeleteGame = async (gameId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    haptics.warning();
    const confirmed = window.confirm('Retirer ce jeu de votre ludothèque ?');
    if (confirmed) {
      await deleteGame(gameId);
      haptics.success();
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* Barre de navigation supérieure */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-neutral-950/80 border-b border-neutral-800/80 px-4 sm:px-8 py-3 flex items-center justify-between">
        {/* Logo & Titre */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/25 shrink-0">
            <Gamepad2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-tight text-base sm:text-lg">StageCleared</span>
              <Badge
                variant="outline"
                className="text-[10px] px-1.5 py-0 border-indigo-800/60 bg-indigo-950/40 text-indigo-300 font-mono"
              >
                Local-First
              </Badge>
            </div>
            <p className="text-[11px] text-neutral-400 hidden sm:block">
              Tracker ludique & Bilan Annuel
            </p>
          </div>
        </div>

        {/* Navigation Desktop par onglets (masquée sur smartphone car Dock bas) */}
        <div className="hidden md:flex items-center gap-1 bg-neutral-900/80 border border-neutral-800 p-1 rounded-xl">
          <button
            onClick={() => {
              haptics.selection();
              setActiveView('library');
            }}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 shrink-0 ${
              activeView === 'library'
                ? 'bg-neutral-100 text-neutral-950 font-semibold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Ma Ludothèque</span>
          </button>
          <button
            onClick={() => {
              haptics.selection();
              setActiveView('radar');
            }}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 shrink-0 ${
              activeView === 'radar'
                ? 'bg-neutral-100 text-neutral-950 font-semibold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Radar Sorties</span>
          </button>
          <button
            onClick={() => {
              haptics.selection();
              setActiveView('tga');
            }}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 shrink-0 ${
              activeView === 'tga'
                ? 'bg-amber-500 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-amber-300'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>TGA 2026</span>
          </button>
          <button
            onClick={() => {
              haptics.selection();
              setActiveView('wrapped');
            }}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 shrink-0 ${
              activeView === 'wrapped'
                ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                : 'text-neutral-400 hover:text-indigo-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Game Wrapped</span>
          </button>
        </div>

        {/* Actions droite : Données & Recherche */}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => {
              haptics.selection();
              setDataOpen(true);
            }}
            variant="outline"
            className="h-9 border-neutral-800 bg-neutral-900/60 hover:bg-neutral-800 text-neutral-300 hover:text-white flex items-center gap-1.5 text-xs rounded-xl"
            title="Gestion des données et sauvegardes JSON"
          >
            <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Données</span>
          </Button>

          <Button
            size="sm"
            onClick={() => {
              haptics.selection();
              setSearchOpen(true);
            }}
            className="h-9 bg-indigo-600 hover:bg-indigo-500 text-white font-medium flex items-center gap-2 text-xs rounded-xl shadow-md shadow-indigo-600/25"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Rechercher</span>
            <kbd className="hidden lg:inline-flex items-center text-[10px] bg-indigo-700/60 border border-indigo-400/30 px-1 rounded font-mono text-indigo-200">
              ⌘K
            </kbd>
          </Button>
        </div>
      </header>

      {/* Corps principal : pb-28 pour éviter que le BottomDock ne masque du contenu sur mobile */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 space-y-8 pb-28 md:pb-12">
        {activeView === 'radar' && (
          <RadarView onOpenGameDetail={handleOpenDetailByIgdbId} />
        )}

        {activeView === 'tga' && <TgaView />}

        {activeView === 'wrapped' && <WrappedView />}

        {activeView === 'library' && (
          <>
            {/* Résumé des statistiques */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl border border-neutral-800/70 bg-neutral-900/40 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-950/60 border border-indigo-800/40 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <div className="text-xl font-bold tracking-tight">{stats?.totalGames || 0}</div>
                  <div className="text-xs text-neutral-400">Total jeux</div>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-neutral-800/70 bg-neutral-900/40 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-950/60 border border-emerald-800/40 flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <div className="text-xl font-bold tracking-tight">{stats?.counts.playing || 0}</div>
                  <div className="text-xs text-neutral-400">En cours</div>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-neutral-800/70 bg-neutral-900/40 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-950/60 border border-blue-800/40 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <div className="text-xl font-bold tracking-tight">{stats?.counts.completed || 0}</div>
                  <div className="text-xs text-neutral-400">Terminés</div>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-neutral-800/70 bg-neutral-900/40 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-950/60 border border-purple-800/40 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-purple-400" />
                </div>
                <div>
                  <div className="text-xl font-bold tracking-tight">{stats?.totalHours || 0} h</div>
                  <div className="text-xs text-neutral-400">Temps estimé</div>
                </div>
              </div>
            </section>

            {/* Barre de filtres de statut */}
            <section className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-neutral-900 overflow-x-auto">
              <Button
                size="sm"
                variant={selectedStatus === 'all' ? 'default' : 'outline'}
                onClick={() => handleStatusFilterChange('all')}
                className={`h-8 text-xs rounded-xl transition-all ${
                  selectedStatus === 'all'
                    ? 'bg-neutral-100 text-neutral-950 font-semibold shadow-sm'
                    : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-white'
                }`}
              >
                Tous ({stats?.totalGames || 0})
              </Button>

              {(Object.keys(STATUS_LABELS) as GameStatus[]).map((st) => {
                const count = stats?.counts[st] || 0;
                const isSelected = selectedStatus === st;
                return (
                  <Button
                    key={st}
                    size="sm"
                    variant={isSelected ? 'default' : 'outline'}
                    onClick={() => handleStatusFilterChange(st)}
                    className={`h-8 text-xs rounded-xl transition-all ${
                      isSelected
                        ? 'bg-neutral-100 text-neutral-950 font-semibold shadow-sm'
                        : 'border-neutral-800 bg-neutral-900/40 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {STATUS_LABELS[st].label} ({count})
                  </Button>
                );
              })}
            </section>

            {/* Grille de jeux */}
            <section>
              {!games || games.length === 0 ? (
                <div className="py-20 text-center flex flex-col items-center justify-center border border-dashed border-neutral-800 rounded-3xl p-8 bg-neutral-900/20">
                  <div className="w-16 h-16 rounded-2xl bg-indigo-950/40 border border-indigo-800/30 flex items-center justify-center text-indigo-400 mb-4 shadow-inner">
                    <Sparkles className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-semibold text-neutral-200">Votre bibliothèque est vide</h3>
                  <p className="text-sm text-neutral-500 max-w-md mt-1 mb-6">
                    Recherchez vos jeux préférés parmi le catalogue mondial IGDB pour commencer à répertorier votre historique et vos coups de cœur.
                  </p>
                  <Button
                    onClick={() => {
                      haptics.selection();
                      setSearchOpen(true);
                    }}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2 rounded-xl shadow-md shadow-indigo-600/20"
                  >
                    <Search className="w-4 h-4" />
                    <span>Rechercher mon premier jeu</span>
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                  {games.map((game) => {
                    const playerTier = getRatingTier(game.rating);
                    const deltaInfo = calculateCriticDelta(game.rating, game.criticRating);
                    const platformBadgeClass = getCardPlatformBadge(game.platform);

                    return (
                      <div
                        key={game.id}
                        onClick={() => handleOpenDetail(game)}
                        className="group relative flex flex-col rounded-2xl border border-neutral-800/80 bg-neutral-900/40 overflow-hidden hover:border-indigo-500/50 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-500/10 cursor-pointer"
                      >
                        <div className="relative aspect-[3/4] w-full bg-neutral-900 overflow-hidden">
                          <img
                            src={game.coverUrl}
                            alt={game.title}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            loading="lazy"
                          />
                          {/* Badge Statut */}
                          <div className="absolute top-2 left-2">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border backdrop-blur-md ${
                                STATUS_LABELS[game.status].color
                              }`}
                            >
                              {STATUS_LABELS[game.status].label}
                            </span>
                          </div>

                          {/* Badge Candidat GOTY */}
                          {game.isGotyCandidate && (
                            <div className="absolute bottom-2 left-2">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md border backdrop-blur-md bg-amber-950/90 text-amber-300 border-amber-800/60 flex items-center gap-1 shadow-sm">
                                <Trophy className="w-3 h-3 text-amber-400" /> GOTY
                              </span>
                            </div>
                          )}

                          {/* Note Presse IGDB */}
                          {game.criticRating !== undefined && (
                            <div className="absolute top-2 right-2">
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border backdrop-blur-md ${
                                  game.criticRating >= 75
                                    ? 'bg-emerald-950/90 text-emerald-400 border-emerald-800/60'
                                    : game.criticRating >= 50
                                    ? 'bg-amber-950/90 text-amber-400 border-amber-800/60'
                                    : 'bg-rose-950/90 text-rose-400 border-rose-800/60'
                                }`}
                              >
                                {game.criticRating}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="p-3 flex-1 flex flex-col justify-between">
                          <div>
                            <h4 className="font-semibold text-xs sm:text-sm text-neutral-100 line-clamp-1" title={game.title}>
                              {game.title}
                            </h4>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span
                                className={`text-[10px] px-1.5 py-0.2 rounded border font-medium ${platformBadgeClass}`}
                              >
                                {game.platform}
                              </span>
                              <span className="text-[11px] text-neutral-500 font-mono">
                                {game.releaseYear}
                              </span>
                            </div>
                          </div>

                          <div className="mt-3 pt-2 border-t border-neutral-800/60 flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5">
                              {game.rating > 0 ? (
                                <span className={`font-bold ${playerTier.text}`}>
                                  {game.rating}/100
                                </span>
                              ) : (
                                <span className="text-neutral-500 text-[11px]">Non noté</span>
                              )}

                              {deltaInfo && (
                                <span
                                  className={`text-[10px] px-1 py-0.5 rounded border font-mono font-bold ${deltaInfo.badgeClass}`}
                                  title={deltaInfo.description}
                                >
                                  {deltaInfo.formattedDelta}
                                </span>
                              )}
                            </div>

                            <button
                              onClick={(e) => {
                                if (game.id) handleDeleteGame(game.id, e);
                              }}
                              className="text-neutral-500 hover:text-rose-400 transition-colors p-1"
                              title="Supprimer de la ludothèque"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Navigation Mobile Bottom Dock (optimisée pour le pouce à une main) */}
      <BottomDock
        activeView={activeView}
        onViewChange={setActiveView}
        gamesCount={stats?.totalGames}
      />

      {/* Dialogue modal de recherche IGDB */}
      <GameSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />

      {/* Dialogue modal de gestion des données et sauvegardes */}
      <DataManagementDialog open={dataOpen} onOpenChange={setDataOpen} />

      {/* Dialogue modal de fiche détaillée et notation */}
      <GameDetailDialog
        game={selectedGame}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onUpdated={() => {
          // LiveQuery met automatiquement à jour la liste
        }}
      />
    </div>
  );
}

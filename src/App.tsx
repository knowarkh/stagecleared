import { useState } from 'react';
import { GameSearchDialog } from '@/components/game/game-search-dialog';
import { GameDetailDialog } from '@/components/game/game-detail-dialog';
import { RadarView } from '@/components/radar/radar-view';
import { TgaView } from '@/components/tga/tga-view';
import { WrappedView } from '@/components/wrapped/wrapped-view';
import { useUserGames, useLibraryStats } from '@/db/hooks';
import { deleteGame } from '@/db/operations';
import { downloadBackupFile } from '@/db/backup';
import { calculateCriticDelta, getRatingTier } from '@/lib/rating-utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Gamepad2,
  Search,
  Download,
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

export default function App() {
  const [activeView, setActiveView] = useState<'library' | 'radar' | 'tga' | 'wrapped'>('library');
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedGame, setSelectedGame] = useState<UserGame | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<GameStatus | 'all'>('all');

  const games = useUserGames(selectedStatus === 'all' ? undefined : selectedStatus);
  const allGames = useUserGames();
  const stats = useLibraryStats();

  const handleOpenDetail = (game: UserGame) => {
    setSelectedGame(game);
    setDetailOpen(true);
  };

  const handleOpenDetailByIgdbId = (igdbId: number) => {
    const found = allGames?.find((g) => g.igdbId === igdbId);
    if (found) {
      setSelectedGame(found);
      setDetailOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* Barre de navigation supérieure */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-neutral-950/80 border-b border-neutral-800/80 px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Gamepad2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-tight text-base sm:text-lg">StageCleared</span>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-indigo-800/60 bg-indigo-950/40 text-indigo-300">
                Local-First
              </Badge>
            </div>
            <p className="text-[11px] text-neutral-400 hidden sm:block">
              Tracker ludique & Bilan Annuel
            </p>
          </div>
        </div>

        {/* Navigation principale par onglets */}
        <div className="flex items-center gap-1 bg-neutral-900/80 border border-neutral-800 p-1 rounded-xl overflow-x-auto">
          <button
            onClick={() => setActiveView('library')}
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
            onClick={() => setActiveView('radar')}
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
            onClick={() => setActiveView('tga')}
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
            onClick={() => setActiveView('wrapped')}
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

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => downloadBackupFile()}
            variant="outline"
            className="h-9 border-neutral-800 bg-neutral-900/60 hover:bg-neutral-800 text-neutral-300 hover:text-white flex items-center gap-1.5 text-xs"
            title="Exporter la sauvegarde JSON"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sauvegarder</span>
          </Button>

          <Button
            size="sm"
            onClick={() => setSearchOpen(true)}
            className="h-9 bg-indigo-600 hover:bg-indigo-500 text-white font-medium flex items-center gap-1.5 text-xs shadow-md shadow-indigo-600/20"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Rechercher</span>
          </Button>
        </div>
      </header>

      {/* Corps principal */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 space-y-8">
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
            <section className="flex flex-wrap items-center gap-2 pb-2 border-b border-neutral-900">
              <Button
                size="sm"
                variant={selectedStatus === 'all' ? 'default' : 'outline'}
                onClick={() => setSelectedStatus('all')}
                className={`h-8 text-xs rounded-lg ${
                  selectedStatus === 'all'
                    ? 'bg-neutral-100 text-neutral-950 font-semibold'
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
                    onClick={() => setSelectedStatus(st)}
                    className={`h-8 text-xs rounded-lg ${
                      isSelected
                        ? 'bg-neutral-100 text-neutral-950 font-semibold'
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
                    onClick={() => setSearchOpen(true)}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-2"
                  >
                    <Search className="w-4 h-4" />
                    <span>Rechercher mon premier jeu</span>
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                  {games.map((game) => {
                    const playerTier = getRatingTier(game.rating);
                    const deltaInfo = calculateCriticDelta(game.rating, game.criticRating);

                    return (
                      <div
                        key={game.id}
                        onClick={() => handleOpenDetail(game)}
                        className="group relative flex flex-col rounded-2xl border border-neutral-800/70 bg-neutral-900/40 overflow-hidden hover:border-indigo-500/50 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-500/10 cursor-pointer"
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
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md border backdrop-blur-md bg-amber-950/90 text-amber-300 border-amber-800/60 flex items-center gap-1">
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
                            <p className="text-[11px] text-neutral-400 mt-0.5">
                              {game.platform} • {game.releaseYear}
                            </p>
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
                                e.stopPropagation();
                                if (game.id) deleteGame(game.id);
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

      {/* Dialogue modal de recherche */}
      <GameSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />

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

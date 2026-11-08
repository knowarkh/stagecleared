import { useState, useEffect } from 'react';
import { GameSearchDialog } from '@/components/game/game-search-dialog';
import { GameDetailDialog } from '@/components/game/game-detail-dialog';
import { SettingsView } from '@/components/settings/settings-view';
import { JoystickThemeSwitch } from '@/components/ui/joystick-theme-switch';
import { BottomDock, type ActiveView } from '@/components/layout/bottom-dock';
import { StageClearedLogo } from '@/components/brand/logo';
import { RadarView } from '@/components/radar/radar-view';
import { TgaView } from '@/components/tga/tga-view';
import { WrappedView } from '@/components/wrapped/wrapped-view';
import { useUserGames, useLibraryStats } from '@/db/hooks';
import { deleteGame } from '@/db/operations';
import { calculateCriticDelta, getRatingTier } from '@/lib/rating-utils';
import { haptics } from '@/lib/haptics';
import { Button } from '@/components/ui/button';
import {
  Gamepad2,
  Search,
  Settings,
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
  playing: { label: 'En cours', color: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  completed: { label: 'Terminé', color: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30' },
  mastered: { label: '100% / Platine', color: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30' },
  backlog: { label: 'Backlog', color: 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300 border-neutral-500/30' },
  wishlist: { label: 'Wishlist', color: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  dropped: { label: 'Abandonné', color: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' },
};

function getCardPlatformBadge(platform: string) {
  const p = platform.toLowerCase();
  if (p.includes('switch 2')) return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
  if (p.includes('switch')) return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30';
  if (p.includes('ps5') || p.includes('playstation 5')) return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30';
  if (p.includes('xbox')) return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  if (p.includes('steam deck') || p.includes('deck')) return 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30';
  if (p.includes('pc')) return 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300 border-neutral-500/30';
  return 'bg-muted text-muted-foreground border-border';
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('library');
  const [searchOpen, setSearchOpen] = useState(false);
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
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-brand selection:text-white transition-colors duration-200">
      {/* Barre de navigation supérieure */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-background/85 border-b border-border px-3 sm:px-8 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4 transition-colors">
        {/* Logo & Titre */}
        <StageClearedLogo
          animated
          className="shrink-0"
          onClick={() => {
            haptics.selection();
            setActiveView('library');
          }}
        />

        {/* Navigation Desktop par onglets (masquée sur smartphone car Dock bas) */}
        <div className="hidden md:flex items-center gap-1 bg-muted/80 border border-border p-1 rounded-xl">
          <button
            onClick={() => {
              haptics.selection();
              setActiveView('library');
            }}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 shrink-0 ${
              activeView === 'library'
                ? 'bg-card text-foreground font-semibold shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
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
                ? 'bg-card text-foreground font-semibold shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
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
                : 'text-muted-foreground hover:text-amber-500'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span>TGA 2026</span>
          </button>
          <button
            onClick={() => {
              haptics.selection();
              setActiveView('wrapped');
            }}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 shrink-0 ${
              activeView === 'wrapped'
                ? 'bg-brand text-white font-semibold shadow-sm'
                : 'text-muted-foreground hover:text-brand'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-brand" />
            <span>Game Wrapped</span>
          </button>
        </div>

        {/* Actions droite : Thème Joystick, Paramètres & Recherche */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Joystick Switch Thème */}
          <JoystickThemeSwitch size="md" className="shrink-0" />

          {/* Bouton Paramètres (icône roue crantée + masquage texte sur mobile) */}
          <Button
            size="sm"
            onClick={() => {
              haptics.selection();
              setActiveView(activeView === 'settings' ? 'library' : 'settings');
            }}
            variant={activeView === 'settings' ? 'default' : 'outline'}
            className={`h-9 px-2.5 sm:px-3 flex items-center gap-1.5 text-xs rounded-xl shrink-0 transition-colors shadow-sm ${
              activeView === 'settings'
                ? 'bg-foreground text-background font-semibold border-foreground shadow-sm'
                : 'border-border bg-card hover:bg-muted text-foreground'
            }`}
            title="Paramètres de l'application"
          >
            <Settings className={`w-4 h-4 ${activeView === 'settings' ? 'text-background' : 'text-brand'}`} />
            <span className="hidden sm:inline">Paramètres</span>
          </Button>

          {/* Bouton Recherche Principal (Primary CTA) */}
          <Button
            size="sm"
            variant="default"
            onClick={() => {
              haptics.selection();
              setSearchOpen(true);
            }}
            style={{ background: 'var(--brand-gradient)' }}
            className="h-9 px-2.5 sm:px-3 bg-primary hover:opacity-95 text-primary-foreground font-semibold flex items-center gap-1.5 text-xs rounded-xl shadow-md shadow-brand/25 shrink-0 transition-all border border-white/10"
          >
            <Search className="w-3.5 h-3.5 text-white" />
            <span className="hidden sm:inline text-white">Rechercher</span>
            <kbd className="hidden lg:inline-flex items-center text-[10px] bg-black/25 border border-white/20 px-1 rounded font-mono text-white/90">
              ⌘K
            </kbd>
          </Button>
        </div>
      </header>

      {/* Corps principal : pb-28 pour éviter que le BottomDock ne masque du contenu sur mobile */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 space-y-8 pb-28 md:pb-12">
        {activeView === 'settings' && (
          <SettingsView onBackToLibrary={() => setActiveView('library')} />
        )}

        {activeView === 'radar' && (
          <RadarView onOpenGameDetail={handleOpenDetailByIgdbId} />
        )}

        {activeView === 'tga' && <TgaView />}

        {activeView === 'wrapped' && <WrappedView />}

        {activeView === 'library' && (
          <>
            {/* Résumé des statistiques */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl border border-border bg-card shadow-sm flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <div className="text-xl font-bold tracking-tight text-card-foreground">{stats?.totalGames || 0}</div>
                  <div className="text-xs text-muted-foreground">Total jeux</div>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-border bg-card shadow-sm flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <div className="text-xl font-bold tracking-tight text-card-foreground">{stats?.counts.playing || 0}</div>
                  <div className="text-xs text-muted-foreground">En cours</div>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-border bg-card shadow-sm flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <div className="text-xl font-bold tracking-tight text-card-foreground">{stats?.counts.completed || 0}</div>
                  <div className="text-xs text-muted-foreground">Terminés</div>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-border bg-card shadow-sm flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <div className="text-xl font-bold tracking-tight text-card-foreground">{stats?.totalHours || 0} h</div>
                  <div className="text-xs text-muted-foreground">Temps estimé</div>
                </div>
              </div>
            </section>

            {/* Barre de filtres de statut */}
            <section className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-border overflow-x-auto">
              <Button
                size="sm"
                variant={selectedStatus === 'all' ? 'default' : 'outline'}
                onClick={() => handleStatusFilterChange('all')}
                className={`h-8 text-xs rounded-xl transition-all ${
                  selectedStatus === 'all'
                    ? 'bg-foreground text-background font-semibold shadow-sm'
                    : 'border-border bg-card dark:bg-neutral-900/40 text-muted-foreground hover:text-foreground hover:bg-muted'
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
                        ? 'bg-foreground text-background font-semibold shadow-sm'
                        : 'border-border bg-card dark:bg-neutral-900/40 text-muted-foreground hover:text-foreground hover:bg-muted'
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
                <div className="py-20 text-center flex flex-col items-center justify-center border border-dashed border-border rounded-3xl p-8 bg-card/60 dark:bg-neutral-900/20">
                  <div className="w-16 h-16 rounded-2xl bg-brand/10 border border-brand/25 flex items-center justify-center text-brand mb-4 shadow-sm">
                    <Sparkles className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">Votre bibliothèque est vide</h3>
                  <p className="text-sm text-muted-foreground max-w-md mt-1 mb-6">
                    Recherchez vos jeux préférés parmi le catalogue mondial IGDB pour commencer à répertorier votre historique et vos coups de cœur.
                  </p>
                  <Button
                    variant="default"
                    onClick={() => {
                      haptics.selection();
                      setSearchOpen(true);
                    }}
                    style={{ background: 'var(--brand-gradient)' }}
                    className="bg-primary hover:opacity-95 text-primary-foreground flex items-center gap-2 rounded-xl shadow-md shadow-brand/25 font-semibold text-white border border-white/10"
                  >
                    <Search className="w-4 h-4 text-white" />
                    <span className="text-white">Rechercher mon premier jeu</span>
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
                        className="group relative flex flex-col rounded-2xl border border-border bg-card overflow-hidden hover:border-brand/50 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10 cursor-pointer shadow-sm"
                      >
                        <div className="relative aspect-[3/4] w-full bg-muted overflow-hidden">
                          <img
                            src={game.coverUrl}
                            alt={game.title}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            loading="lazy"
                          />
                          {/* Badge Statut */}
                          <div className="absolute top-2 left-2">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border backdrop-blur-md shadow-sm ${
                                STATUS_LABELS[game.status].color
                              }`}
                            >
                              {STATUS_LABELS[game.status].label}
                            </span>
                          </div>

                          {/* Badge Candidat GOTY */}
                          {game.isGotyCandidate && (
                            <div className="absolute bottom-2 left-2">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md border backdrop-blur-md bg-amber-500/90 text-neutral-950 border-amber-400 flex items-center gap-1 shadow-sm">
                                <Trophy className="w-3 h-3 text-neutral-950" /> GOTY
                              </span>
                            </div>
                          )}

                          {/* Note Presse IGDB */}
                          {game.criticRating !== undefined && (
                            <div className="absolute top-2 right-2">
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border backdrop-blur-md shadow-sm ${
                                  game.criticRating >= 75
                                    ? 'bg-emerald-500/90 text-white border-emerald-400'
                                    : game.criticRating >= 50
                                    ? 'bg-amber-500/90 text-neutral-950 border-amber-400'
                                    : 'bg-rose-500/90 text-white border-rose-400'
                                }`}
                              >
                                {game.criticRating}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="p-3 flex-1 flex flex-col justify-between">
                          <div>
                            <h4 className="font-semibold text-xs sm:text-sm text-card-foreground line-clamp-1" title={game.title}>
                              {game.title}
                            </h4>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span
                                className={`text-[10px] px-1.5 py-0.2 rounded border font-medium ${platformBadgeClass}`}
                              >
                                {game.platform}
                              </span>
                              <span className="text-[11px] text-muted-foreground font-mono">
                                {game.releaseYear}
                              </span>
                            </div>
                          </div>

                          <div className="mt-3 pt-2 border-t border-border flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5">
                              {game.rating > 0 ? (
                                <span className={`font-bold ${playerTier.text}`}>
                                  {game.rating}/100
                                </span>
                              ) : (
                                <span className="text-muted-foreground text-[11px]">Non noté</span>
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
                              className="text-muted-foreground hover:text-rose-500 transition-colors p-1"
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

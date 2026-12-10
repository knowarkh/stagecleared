import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { GameSearchDialog } from '@/components/game/game-search-dialog';
import { GameDetailDialog } from '@/components/game/game-detail-dialog';
import { GameEmptyState } from '@/components/game/game-empty-state';
import { GameSortFilterBar } from '@/components/game/game-sort-filter-bar';
import { GameListItem } from '@/components/game/game-list-item';
import { SettingsView, type SettingsTab } from '@/components/settings/settings-view';
import { HomeView } from '@/components/home/home-view';
import { Toaster } from '@/components/ui/toast';
import { toast } from '@/lib/toast';
import { BottomDock, type ActiveView } from '@/components/layout/bottom-dock';
import { HelpDialog } from '@/components/layout/help-dialog';
import { PwaUpdatePrompt } from '@/components/layout/pwa-update-prompt';
import { DomainMigrationBanner } from '@/components/layout/domain-migration-banner';
import { isMigrationImportLanding } from '@/lib/domain-migration';
import { KonamiEasterEgg } from '@/components/easter-egg/konami-easter-egg';
import { StageClearedLogo } from '@/components/brand/logo';
import { RadarView } from '@/components/radar/radar-view';
import { TgaView } from '@/components/tga/tga-view';
import { WrappedView } from '@/components/wrapped/wrapped-view';
import { useUserGames, useLibraryStats } from '@/db/hooks';
import { getGameByIgdbId } from '@/db/operations';
import { calculateCriticDelta, getRatingTier } from '@/lib/rating-utils';
import { formatCompletedDate, getReleaseCountdown } from '@/lib/date-utils';
import { useAppSettings } from '@/lib/theme';
import { haptics } from '@/lib/haptics';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatusDot, STATUS_DOT_VARIANTS } from '@/components/ui/status-dot';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Gamepad2,
  Search,
  Plus,
  Settings,
  HelpCircle,
  Sparkles,
  Trophy,
  Compass,
  Home,
} from 'lucide-react';
import type { GameStatus, UserGame, LibrarySortOption } from '@/types/game';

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
  const { settings, updateSettings } = useAppSettings();
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const [highlightMigrationImport, setHighlightMigrationImport] = useState<boolean>(() =>
    isMigrationImportLanding()
  );
  const migrationToastCopyRef = useRef(t.domainMigration);
  useEffect(() => {
    migrationToastCopyRef.current = t.domainMigration;
  }, [t.domainMigration]);

  const [activeView, setActiveView] = useState<ActiveView>(() => {
    // Raccourci de migration de domaine (?migrate=import) -> ouvre directement Paramètres > Données
    if (isMigrationImportLanding()) {
      return 'settings';
    }
    // Prise en charge des raccourcis PWA (ex: ?view=radar ou ?view=library)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const viewParam = params.get('view') as ActiveView | null;
      if (
        viewParam &&
        ['home', 'library', 'radar', 'tga', 'wrapped', 'settings'].includes(viewParam)
      ) {
        if (viewParam === 'tga' && settings.enableTgaModule === false) return 'library';
        return viewParam;
      }
    }
    return settings.defaultStartView || 'home';
  });
  // Dérivation réactive de la vue courante (redirection automatique si module TGA désactivé)
  const currentView: ActiveView =
    activeView === 'tga' && settings.enableTgaModule === false ? 'library' : activeView;
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchDefaultStatus, setSearchDefaultStatus] = useState<GameStatus>('backlog');
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsTabKey, setSettingsTabKey] = useState<{ tab: SettingsTab; key: number }>(() => ({
    tab: isMigrationImportLanding() ? 'data' : 'appearance',
    key: 0,
  }));
  const [activeSettingsTab, setActiveSettingsTab] = useState<SettingsTab>(() =>
    isMigrationImportLanding() ? 'data' : 'appearance'
  );
  const [returnFromSettingsView, setReturnFromSettingsView] = useState<ActiveView>('home');
  const openSettingsTab = (tab: SettingsTab) => {
    if (currentView !== 'settings') {
      setReturnFromSettingsView(currentView);
    }
    setSettingsTabKey((prev) => ({ tab, key: prev.key + 1 }));
    setActiveSettingsTab(tab);
    setActiveView('settings');
  };

  // Nettoyage de l'URL et toast d'accueil lors de l'arrivée depuis l'ancien domaine (?migrate=import)
  useEffect(() => {
    if (!isMigrationImportLanding()) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('migrate');
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState({}, '', nextUrl);
    } catch {
      // Ignore si History API indisponible
    }
    const copy = migrationToastCopyRef.current;
    toast.info(copy.importLandingToastTitle, {
      description: copy.importLandingToastDesc,
      duration: 7000,
    });
  }, []);
  const [selectedGame, setSelectedGame] = useState<UserGame | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<GameStatus | 'all'>('all');

  const statusLabels: Record<GameStatus, { label: string; color: string }> = useMemo(() => ({
    playing: { label: t.status.playing, color: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
    completed: { label: t.status.completed, color: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30' },
    mastered: { label: t.status.mastered, color: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30' },
    backlog: { label: t.status.backlog, color: 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300 border-neutral-500/30' },
    wishlist: { label: t.status.wishlist, color: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
    dropped: { label: t.status.dropped, color: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' },
  }), [t]);

  // Statuts appartenant exclusivement à la Ludothèque (la Wishlist est réservée au Radar)
  const LIBRARY_STATUSES: GameStatus[] = useMemo(
    () => ['playing', 'completed', 'mastered', 'backlog', 'dropped'],
    []
  );

  const layoutMode = settings.libraryLayout || 'grid';

  const games = useUserGames(selectedStatus === 'all' ? undefined : selectedStatus);
  const allGames = useUserGames();
  const stats = useLibraryStats();

  // États pour le Tri et les Filtres secondaires (Option 1)
  const [sortOption, setSortOption] = useState<LibrarySortOption>('updatedAt-desc');
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [gotyOnly, setGotyOnly] = useState<boolean>(false);

  // Années distinctes présentes dans la collection du joueur (hors Wishlist/Radar)
  const availableYears = useMemo(() => {
    if (!allGames) return [];
    const set = new Set<number>();
    for (const g of allGames) {
      if (g.status === 'wishlist') continue;
      if (g.releaseYear) set.add(g.releaseYear);
      if (g.completedAt) {
        const y = parseInt(g.completedAt.slice(0, 4), 10);
        if (!isNaN(y)) set.add(y);
      }
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [allGames]);

  // Filtrage et Tri réactifs en mémoire
  const displayedGames = useMemo(() => {
    if (!games) return [];

    // La ludothèque exclut strictement les jeux de la Wishlist (réservés au Radar)
    let list = games.filter((g) => g.status !== 'wishlist');

    // 1. Filtre par plateforme
    if (platformFilter !== 'all') {
      const pfLower = platformFilter.toLowerCase();
      list = list.filter((g) => {
        const gPlat = (g.platform || '').toLowerCase();
        if (pfLower === 'switch 2') return gPlat.includes('switch 2');
        if (pfLower === 'switch') return gPlat.includes('switch') && !gPlat.includes('switch 2');
        if (pfLower === 'ps5' || pfLower.includes('playstation 5')) {
          return gPlat.includes('ps5') || gPlat.includes('playstation 5');
        }
        if (pfLower === 'xbox') return gPlat.includes('xbox');
        if (pfLower === 'steam deck') return gPlat.includes('steam deck') || gPlat.includes('deck');
        if (pfLower === 'pc') return gPlat.includes('pc') || gPlat.includes('windows');
        if (pfLower === 'rétro') return gPlat.includes('rétro') || gPlat.includes('retro');
        return gPlat.includes(pfLower);
      });
    }

    // 2. Filtre par année (de sortie ou de fin)
    if (yearFilter !== 'all') {
      const y = parseInt(yearFilter, 10);
      if (!isNaN(y)) {
        list = list.filter((g) => {
          const matchesRelease = g.releaseYear === y;
          const matchesCompletion =
            g.completedAt && (g.completedAt === `${y}` || g.completedAt.startsWith(`${y}-`));
          return matchesRelease || matchesCompletion;
        });
      }
    }

    // 3. Filtre Candidats GOTY
    if (gotyOnly) {
      list = list.filter((g) => g.isGotyCandidate);
    }

    // 4. Tri ordonné
    return [...list].sort((a, b) => {
      switch (sortOption) {
        case 'completedAt-desc': {
          if (a.completedAt && b.completedAt) {
            return b.completedAt.localeCompare(a.completedAt);
          }
          if (a.completedAt) return -1;
          if (b.completedAt) return 1;
          return (b.updatedAt || 0) - (a.updatedAt || 0);
        }
        case 'releaseYear-desc':
          return (b.releaseYear || 0) - (a.releaseYear || 0);
        case 'releaseYear-asc':
          return (a.releaseYear || 9999) - (b.releaseYear || 9999);
        case 'rating-desc': {
          const diff = (b.rating || 0) - (a.rating || 0);
          if (diff !== 0) return diff;
          return (b.updatedAt || 0) - (a.updatedAt || 0);
        }
        case 'criticRating-desc': {
          const diff = (b.criticRating || 0) - (a.criticRating || 0);
          if (diff !== 0) return diff;
          return (b.updatedAt || 0) - (a.updatedAt || 0);
        }
        case 'platform-asc':
          return (a.platform || '').localeCompare(b.platform || '');
        case 'title-asc':
          return a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' });
        case 'updatedAt-desc':
        default:
          return (b.updatedAt || 0) - (a.updatedAt || 0);
      }
    });
  }, [games, platformFilter, yearFilter, gotyOnly, sortOption]);

  const hasActiveFilters =
    platformFilter !== 'all' ||
    yearFilter !== 'all' ||
    gotyOnly ||
    sortOption !== 'updatedAt-desc';

  const handleResetSecondaryFilters = () => {
    setPlatformFilter('all');
    setYearFilter('all');
    setGotyOnly(false);
    setSortOption('updatedAt-desc');
  };

  // État de défilement pour condenser l'Extended FAB mobile au scroll vers le bas
  const [isFabCollapsed, setIsFabCollapsed] = useState(false);

  useEffect(() => {
    let lastScrollY = window.scrollY;
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentScrollY = window.scrollY;

          // Si on scroll vers le bas au-delà de 60px -> condensé
          // Si on remonte ou qu'on est en haut (< 30px) -> étendu
          if (currentScrollY > 60 && currentScrollY > lastScrollY) {
            setIsFabCollapsed(true);
          } else if (currentScrollY < 30 || currentScrollY < lastScrollY - 10) {
            setIsFabCollapsed(false);
          }
          lastScrollY = currentScrollY;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Force le retour en haut de page à chaque changement de vue ou de filtre de statut
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [currentView, selectedStatus]);

  // Ouvre la recherche avec pré-remplissage intelligent du statut (Backlog pour Ludothèque, Wishlist pour Radar)
  const openSearchWithStatus = useCallback((status?: GameStatus) => {
    haptics.selection();
    const targetStatus = status || (currentView === 'radar' ? 'wishlist' : 'backlog');
    setSearchDefaultStatus(targetStatus);
    setSearchOpen(true);
  }, [currentView]);

  // Raccourci clavier global ⌘K / Ctrl+K pour ouvrir la recherche
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearchWithStatus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openSearchWithStatus]);

  const handleOpenDetail = (game: UserGame) => {
    setSelectedGame(game);
    setDetailOpen(true);
  };

  // Garde la fiche sélectionnée synchronisée avec Dexie si le jeu est modifié en arrière-plan
  const activeSelectedGame = useMemo(() => {
    if (!selectedGame) return null;
    if (selectedGame.id && allGames) {
      return allGames.find((g) => g.id === selectedGame.id) ?? selectedGame;
    }
    return selectedGame;
  }, [selectedGame, allGames]);

  const handleOpenDetailByIgdbId = async (igdbId: number) => {
    setSearchOpen(false);
    let found = allGames?.find((g) => g.igdbId === igdbId);
    if (!found) {
      found = await getGameByIgdbId(igdbId);
    }
    if (found) {
      // Ouvre la fiche directement sur la vue courante sans redirection forcée
      setSelectedGame(found);
      setDetailOpen(true);
    }
  };

  const handleStatusFilterChange = (st: GameStatus | 'all') => {
    setSelectedStatus(st);
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-brand selection:text-white transition-colors duration-200">
      {/* Barre de navigation supérieure (Harmonisée Gaming Premium & Respirante) */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-background/90 border-b border-border/80 px-4 sm:px-8 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:py-3.5 md:py-4 flex items-center justify-between gap-3 sm:gap-4 transition-colors min-h-[64px] sm:min-h-[72px] shadow-xs">
        {/* Logo & Titre */}
        <StageClearedLogo
          animated
          size="md"
          className="shrink-0"
          onClick={() => {
            setActiveView(settings.defaultStartView || 'home');
          }}
        />

        {/* Navigation Desktop par onglets (Aérée, hauteur confortable avec cibles tactiles de 40px) */}
        <div className="hidden md:flex items-center gap-1.5 bg-muted/60 dark:bg-neutral-900/80 border border-border/80 p-1.5 rounded-2xl shadow-inner backdrop-blur-md">
          <button
            onClick={() => {
              setActiveView('home');
            }}
            className={`group text-xs sm:text-[13px] px-4 py-2 rounded-xl font-medium transition-all flex items-center gap-2 shrink-0 select-none cursor-pointer active:scale-95 ${
              currentView === 'home'
                ? 'bg-brand text-white font-bold shadow-md shadow-brand/25 ring-1 ring-brand/40'
                : 'text-muted-foreground hover:text-brand hover:bg-brand/10 dark:hover:bg-brand/15 border border-transparent hover:border-brand/20'
            }`}
          >
            <Home
              className={`w-4 h-4 transition-transform duration-200 group-hover:scale-110 ${
                currentView === 'home' ? 'text-white' : 'text-muted-foreground group-hover:text-brand'
              }`}
            />
            <span>{t.nav.home}</span>
          </button>
          <button
            onClick={() => {
              setActiveView('library');
            }}
            className={`group text-xs sm:text-[13px] px-4 py-2 rounded-xl font-medium transition-all flex items-center gap-2 shrink-0 select-none cursor-pointer active:scale-95 ${
              currentView === 'library'
                ? 'bg-brand text-white font-bold shadow-md shadow-brand/25 ring-1 ring-brand/40'
                : 'text-muted-foreground hover:text-brand hover:bg-brand/10 dark:hover:bg-brand/15 border border-transparent hover:border-brand/20'
            }`}
          >
            <Gamepad2
              className={`w-4 h-4 transition-transform duration-200 group-hover:scale-110 ${
                currentView === 'library' ? 'text-white' : 'text-muted-foreground group-hover:text-brand'
              }`}
            />
            <span>{t.nav.library}</span>
            {stats && stats.totalGames > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                  currentView === 'library'
                    ? 'bg-white/20 text-white'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {stats.totalGames > 99 ? '99+' : stats.totalGames}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setActiveView('radar');
            }}
            className={`group text-xs sm:text-[13px] px-4 py-2 rounded-xl font-medium transition-all flex items-center gap-2 shrink-0 select-none cursor-pointer active:scale-95 ${
              currentView === 'radar'
                ? 'bg-brand text-white font-bold shadow-md shadow-brand/25 ring-1 ring-brand/40'
                : 'text-muted-foreground hover:text-brand hover:bg-brand/10 dark:hover:bg-brand/15 border border-transparent hover:border-brand/20'
            }`}
          >
            <Compass
              className={`w-4 h-4 transition-transform duration-200 group-hover:scale-110 ${
                currentView === 'radar' ? 'text-white' : 'text-muted-foreground group-hover:text-brand'
              }`}
            />
            <span>{t.nav.radar}</span>
            {stats && stats.counts.wishlist > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                  currentView === 'radar'
                    ? 'bg-white/20 text-white'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {stats.counts.wishlist > 99 ? '99+' : stats.counts.wishlist}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setActiveView('wrapped');
            }}
            className={`group text-xs sm:text-[13px] px-4 py-2 rounded-xl font-medium transition-all flex items-center gap-2 shrink-0 select-none cursor-pointer active:scale-95 ${
              currentView === 'wrapped'
                ? 'bg-brand text-white font-bold shadow-md shadow-brand/25 ring-1 ring-brand/40'
                : 'text-muted-foreground hover:text-brand hover:bg-brand/10 dark:hover:bg-brand/15 border border-transparent hover:border-brand/20'
            }`}
          >
            <Sparkles
              className={`w-4 h-4 transition-transform duration-200 group-hover:scale-110 ${
                currentView === 'wrapped' ? 'text-white' : 'text-muted-foreground group-hover:text-brand'
              }`}
            />
            <span>{t.nav.wrapped}</span>
          </button>
          {settings.enableTgaModule !== false && (
            <button
              onClick={() => {
                setActiveView('tga');
              }}
              className={`group text-xs sm:text-[13px] px-4 py-2 rounded-xl font-medium transition-all flex items-center gap-2 shrink-0 select-none cursor-pointer active:scale-95 ${
                currentView === 'tga'
                  ? 'bg-amber-500 text-neutral-950 font-bold shadow-md shadow-amber-500/25 ring-1 ring-amber-400'
                  : 'text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 dark:hover:bg-amber-500/15 border border-transparent hover:border-amber-500/20'
              }`}
            >
              <Trophy
                className={`w-4 h-4 transition-transform duration-200 group-hover:scale-110 ${
                  currentView === 'tga' ? 'text-neutral-950' : 'text-muted-foreground group-hover:text-amber-500'
                }`}
              />
              <span>{t.nav.tga}</span>
            </button>
          )}
        </div>

        {/* Actions droite : Bouton d'ajout Desktop + Recherche (⌘K) + Aide (?) & Paramètres */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Bouton CTA primaire Desktop pour ajouter un jeu depuis n'importe quelle vue */}
          <Button
            type="button"
            size="sm"
            onClick={() => openSearchWithStatus()}
            style={{ background: 'var(--brand-gradient)' }}
            className="hidden md:inline-flex items-center gap-2 h-10 px-3.5 rounded-xl text-xs sm:text-[13px] font-bold text-white shadow-md shadow-brand/25 ring-1 ring-white/15 hover:opacity-95 active:scale-95 transition-all cursor-pointer shrink-0"
            title={`${currentView === 'radar' ? t.radar.addToWishlist : t.common.addGame} (⌘K)`}
            aria-label={currentView === 'radar' ? t.radar.addToWishlist : t.common.addGame}
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{currentView === 'radar' ? t.radar.addToWishlist : t.common.addGame}</span>
            <kbd className="hidden lg:inline-flex xl:hidden items-center text-[10px] font-mono font-semibold bg-black/20 border border-white/20 px-1.5 py-0.5 rounded text-white/90">
              ⌘K
            </kbd>
          </Button>

          {/* Raccourci Recherche rapide Desktop (visible dès xl pour préserver l'espace header) */}
          <button
            type="button"
            onClick={() => openSearchWithStatus()}
            className="hidden xl:flex items-center gap-2 h-10 px-3 rounded-xl border border-border/80 bg-muted/40 hover:bg-muted/70 hover:border-brand/40 text-muted-foreground hover:text-foreground text-xs transition-all duration-200 shadow-2xs group cursor-pointer active:scale-[0.985]"
            title={`${t.common.searchOrAddGame} (⌘K)`}
            aria-label={t.common.searchOrAddGame}
          >
            <Search className="w-4 h-4 text-muted-foreground group-hover:text-brand transition-colors" />
            <kbd className="inline-flex items-center text-[10px] font-mono font-semibold bg-background border border-border px-1.5 py-0.5 rounded text-muted-foreground group-hover:border-brand/30 group-hover:text-foreground transition-colors shadow-2xs">
              ⌘K
            </kbd>
          </button>

          {/* Bouton Aide rapide (? uniquement sur mobile, ? + libellé dès sm) */}
          <Button
            size="sm"
            variant="outline"
            aria-label={t.nav.help}
            title={t.nav.help}
            onClick={() => {
              setHelpOpen(true);
            }}
            className="group min-h-[42px] min-w-[42px] sm:min-h-[40px] sm:min-w-0 h-10.5 w-10.5 sm:h-10 sm:w-auto p-0 sm:px-3.5 flex items-center justify-center gap-2 text-xs sm:text-[13px] rounded-xl shrink-0 border-border bg-card hover:border-brand/40 hover:bg-brand/10 hover:text-brand text-foreground transition-all duration-200 shadow-xs active:scale-95 cursor-pointer"
          >
            <HelpCircle className="w-4.5 h-4.5 sm:w-4 sm:h-4 text-brand transition-transform duration-200 group-hover:scale-110" />
            <span className="hidden sm:inline font-medium">{t.nav.help}</span>
          </Button>

          {/* Bouton Paramètres (icône roue crantée + masquage texte sur mobile) */}
          <Button
            size="sm"
            onClick={() => {
              if (currentView === 'settings') {
                setActiveView(returnFromSettingsView);
              } else {
                setReturnFromSettingsView(currentView);
                setSettingsTabKey((prev) => ({ tab: 'appearance', key: prev.key + 1 }));
                setActiveView('settings');
              }
            }}
            variant={currentView === 'settings' ? 'default' : 'outline'}
            className={`group min-h-[42px] min-w-[42px] sm:min-h-[40px] sm:min-w-0 h-10.5 w-10.5 sm:h-10 sm:w-auto p-0 sm:px-3.5 flex items-center justify-center gap-2 text-xs sm:text-[13px] rounded-xl shrink-0 transition-all duration-200 shadow-xs active:scale-95 cursor-pointer ${
              currentView === 'settings'
                ? 'bg-brand text-white font-semibold border-brand shadow-md shadow-brand/25'
                : 'border-border bg-card hover:border-brand/40 hover:bg-brand/10 hover:text-brand text-foreground'
            }`}
            title={t.nav.settings}
          >
            <Settings
              className={`w-4.5 h-4.5 sm:w-4 sm:h-4 transition-transform duration-300 group-hover:rotate-45 ${
                currentView === 'settings' ? 'text-white' : 'text-brand'
              }`}
            />
            <span className="hidden sm:inline font-medium">{t.nav.settings}</span>
          </Button>
        </div>
      </header>

      {/* Bandeau temporaire de migration de domaine (actif uniquement sur *.vercel.app si VITE_APP_URL pointe vers le nouveau domaine) */}
      <DomainMigrationBanner />

      {/* Corps principal : marge basse dynamique pour éviter que le BottomDock et le FAB ne masquent du contenu sur mobile */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 space-y-8 pb-[calc(8.5rem+env(safe-area-inset-bottom))] md:pb-12">
        {currentView === 'home' && (
          <HomeView
            onOpenSearch={() => openSearchWithStatus('backlog')}
            onSelectGame={(game) => {
              setSelectedGame(game);
              setDetailOpen(true);
            }}
            onNavigateToView={(view) => setActiveView(view)}
            onOpenLibraryStatus={(status) => {
              setSelectedStatus(status);
              setActiveView('library');
            }}
          />
        )}

        {currentView === 'settings' && (
          <SettingsView
            key={settingsTabKey.key}
            initialTab={activeSettingsTab}
            onTabChange={setActiveSettingsTab}
            onBackToLibrary={() => setActiveView(returnFromSettingsView)}
            highlightImport={highlightMigrationImport}
            onImportCompleted={() => setHighlightMigrationImport(false)}
          />
        )}

        {currentView === 'radar' && (
          <RadarView
            onOpenGameDetail={handleOpenDetailByIgdbId}
            onOpenAddToRadar={() => openSearchWithStatus('wishlist')}
          />
        )}

        {currentView === 'tga' && (
          <TgaView onOpenGameDetail={handleOpenDetailByIgdbId} />
        )}

        {currentView === 'wrapped' && <WrappedView />}

        {currentView === 'library' && (
          <>
            {/* 1. Navigation par Statut de la Ludothèque + Bouton d'ajout Desktop */}
            <div className="flex items-center justify-between gap-3">
              <nav
                aria-label="Filtres de statut de la ludothèque"
                className="flex items-center gap-2.5 overflow-x-auto pb-1.5 pt-1 px-3 sm:px-1 no-scrollbar scroll-smooth -mx-1 sm:mx-0 flex-1 min-w-0"
              >
                <button
                  type="button"
                  onClick={() => handleStatusFilterChange('all')}
                  className={`min-h-[44px] sm:min-h-[38px] h-11 sm:h-9.5 px-5 sm:px-4 text-xs font-semibold rounded-2xl sm:rounded-xl transition-all shrink-0 select-none cursor-pointer flex items-center gap-2.5 active:scale-95 ${
                    selectedStatus === 'all'
                      ? 'bg-brand text-white font-bold shadow-md shadow-brand/25 ring-1 ring-brand/40'
                      : 'border border-border bg-card dark:bg-neutral-900/60 text-muted-foreground hover:text-brand hover:border-brand/40 hover:bg-brand/10 dark:hover:bg-brand/15 shadow-xs'
                  }`}
                >
                  <span>{t.common.all}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                      selectedStatus === 'all'
                        ? 'bg-white/20 text-white'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {stats?.totalGames || 0}
                  </span>
                </button>

                {LIBRARY_STATUSES.map((st) => {
                  const count = stats?.counts[st] || 0;
                  const isSelected = selectedStatus === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusFilterChange(st)}
                      className={`group min-h-[44px] sm:min-h-[38px] h-11 sm:h-9.5 px-5 sm:px-4 text-xs font-semibold rounded-2xl sm:rounded-xl transition-all shrink-0 select-none flex items-center gap-2.5 cursor-pointer active:scale-95 ${
                        isSelected
                          ? 'bg-brand text-white font-bold shadow-md shadow-brand/25 ring-1 ring-brand/40'
                          : 'border border-border bg-card dark:bg-neutral-900/60 text-muted-foreground hover:text-brand hover:border-brand/40 hover:bg-brand/10 dark:hover:bg-brand/15 shadow-xs'
                      }`}
                    >
                      <StatusDot
                        variant={STATUS_DOT_VARIANTS[st]}
                        size="md"
                        pulse={st === 'playing' && isSelected}
                        className="transition-transform duration-200 group-hover:scale-125"
                      />
                      <span>{statusLabels[st].label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </nav>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  openSearchWithStatus(selectedStatus === 'all' ? 'backlog' : selectedStatus)
                }
                className="hidden md:inline-flex items-center gap-1.5 h-9.5 px-3.5 rounded-xl border-brand/40 bg-brand/10 hover:bg-brand text-brand hover:text-white text-xs font-bold shadow-xs transition-all cursor-pointer shrink-0 active:scale-95"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{t.common.addGame}</span>
              </Button>
            </div>

            {/* 2. Panneau d'outils secondaire : Tri, Filtres & Bascule Grille/Liste (Card dédiée) */}
            <section className="relative z-20 rounded-2xl border border-border/80 bg-card/60 dark:bg-neutral-900/40 p-2.5 sm:p-3 backdrop-blur-sm shadow-xs">
              <GameSortFilterBar
                sortOption={sortOption}
                onSortChange={setSortOption}
                platformFilter={platformFilter}
                onPlatformFilterChange={setPlatformFilter}
                yearFilter={yearFilter}
                onYearFilterChange={setYearFilter}
                gotyOnly={gotyOnly}
                onGotyOnlyToggle={() => setGotyOnly((prev) => !prev)}
                availableYears={availableYears}
                totalCount={games?.length || 0}
                filteredCount={displayedGames.length}
                hasActiveFilters={hasActiveFilters}
                onResetFilters={handleResetSecondaryFilters}
                layoutMode={layoutMode}
                onLayoutModeChange={(mode) => updateSettings({ libraryLayout: mode })}
              />
            </section>

            {/* Grille ou Liste de jeux */}
            <section className="relative z-0">
              {games === undefined ? (
                /* Chargement initial Dexie (Skeletons pour éviter le Flash of Empty State) */
                layoutMode === 'list' ? (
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
                        <Skeleton className="h-8 w-20 rounded-xl shrink-0" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <div
                        key={i}
                        className="flex flex-col rounded-2xl border border-border bg-card overflow-hidden shadow-sm"
                      >
                        <div className="relative aspect-[3/4] w-full">
                          <Skeleton className="w-full h-full rounded-none" />
                        </div>
                        <div className="p-3 space-y-2">
                          <Skeleton className="h-3.5 w-4/5" />
                          <Skeleton className="h-3 w-1/2" />
                          <div className="pt-2 flex justify-between items-center">
                            <Skeleton className="h-6 w-14 rounded-md" />
                            <Skeleton className="h-6 w-8 rounded-md" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : games.length === 0 ? (
                <GameEmptyState
                  statusFilter={selectedStatus}
                  statusLabel={selectedStatus !== 'all' ? statusLabels[selectedStatus]?.label : undefined}
                  onOpenSearch={() => {
                    openSearchWithStatus(selectedStatus === 'all' ? 'backlog' : selectedStatus);
                  }}
                  onResetFilter={() => {
                    setSelectedStatus('all');
                  }}
                />
              ) : displayedGames.length === 0 ? (
                <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-border bg-card/40 flex flex-col items-center justify-center space-y-3">
                  <Gamepad2 className="w-10 h-10 text-muted-foreground/50" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">
                      {t.library.emptyFilteredTitle}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t.library.emptyFilteredSubtitle}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleResetSecondaryFilters}
                    className="rounded-xl text-xs"
                  >
                    {t.library.resetFilters}
                  </Button>
                </div>
              ) : layoutMode === 'list' ? (
                /* Vue Liste Détaillée */
                <div className="flex flex-col gap-2 sm:gap-2.5">
                  {displayedGames.map((game) => (
                    <GameListItem
                      key={game.id}
                      game={game}
                      onOpenDetail={handleOpenDetail}
                      statusLabels={statusLabels}
                      platformBadgeClass={getCardPlatformBadge(game.platform)}
                    />
                  ))}
                </div>
              ) : (
                /* Vue Grille de Jaquettes HD */
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                  {displayedGames.map((game) => {
                    const playerTier = getRatingTier(game.rating, resolvedLanguage);
                    const deltaInfo = calculateCriticDelta(game.rating, game.criticRating, resolvedLanguage);
                    const platformBadgeClass = getCardPlatformBadge(game.platform);
                    const isWishlist = game.status === 'wishlist';
                    const showCompletionDate =
                      game.completedAt &&
                      (sortOption === 'completedAt-desc' || game.status === 'completed' || game.status === 'mastered');

                    return (
                      <div
                        key={game.id}
                        onClick={() => handleOpenDetail(game)}
                        className="group relative flex flex-col rounded-2xl border border-border bg-card overflow-hidden hover:border-brand/50 transition-all duration-200 md:hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10 cursor-pointer shadow-sm"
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
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border backdrop-blur-md shadow-sm flex items-center gap-1.5 ${
                                statusLabels[game.status].color
                              }`}
                            >
                              <StatusDot variant={STATUS_DOT_VARIANTS[game.status]} size="sm" pulse={game.status === 'playing'} />
                              <span>{statusLabels[game.status].label}</span>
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

                          {/* Badge Date de complétion sur jaquette */}
                          {showCompletionDate && !game.isGotyCandidate && (
                            <div className="absolute bottom-2 left-2 max-w-[85%]">
                              <span
                                className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-md border backdrop-blur-md bg-neutral-950/80 text-blue-300 border-blue-500/30 truncate flex items-center gap-1 shadow-sm"
                                title={isEn ? `Completed on ${formatCompletedDate(game.completedAt, 'en')}` : `Terminé le ${formatCompletedDate(game.completedAt, 'fr')}`}
                              >
                                🏁 {formatCompletedDate(game.completedAt, resolvedLanguage)}
                              </span>
                            </div>
                          )}

                          {/* Badge Compte à rebours Wishlist sur jaquette */}
                          {isWishlist && (
                            <div className="absolute bottom-2 right-2 max-w-[85%]">
                              {(() => {
                                const countdown = getReleaseCountdown(game.releaseDateUnix, resolvedLanguage);
                                return (
                                  <span
                                    className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-md border backdrop-blur-md shadow-sm truncate block ${countdown.badgeClass}`}
                                    title={game.releaseDateText || countdown.text}
                                  >
                                    {countdown.isReleased ? t.common.available : countdown.text}
                                  </span>
                                );
                              })()}
                            </div>
                          )}
                        </div>

                        <div className="p-3 flex-1 flex flex-col justify-between">
                          <div>
                            <h4 className="font-semibold text-xs sm:text-sm text-card-foreground line-clamp-1" title={game.title}>
                              {game.title}
                            </h4>
                            <div className="flex items-center gap-1.5 mt-1">
                              <Badge
                                variant="readonly"
                                className={`text-[10px] px-1.5 py-0.2 rounded font-medium border ${platformBadgeClass}`}
                              >
                                {game.platform}
                              </Badge>
                              <span className="text-[11px] text-muted-foreground font-mono">
                                {game.releaseYear}
                              </span>
                            </div>
                            {/* Date de fin si renseignée */}
                            {game.completedAt && (
                              <div className="text-[10px] text-muted-foreground font-mono mt-1 flex items-center gap-1">
                                <span className="text-blue-400">🏁</span>
                                <span>{formatCompletedDate(game.completedAt, resolvedLanguage)}</span>
                              </div>
                            )}
                          </div>

                          <div className="mt-3 pt-2 border-t border-border flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5">
                              {game.rating > 0 ? (
                                <span className={`font-bold ${playerTier.text}`}>
                                  {game.rating}/100
                                </span>
                              ) : (
                                <span className="text-muted-foreground text-[11px]">{isEn ? 'Unrated' : 'Non noté'}</span>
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
        activeView={currentView}
        onViewChange={setActiveView}
        gamesCount={stats?.totalGames}
        radarCount={stats?.counts.wishlist}
        enableTgaModule={settings.enableTgaModule !== false}
      />

      {/* Mobile : Extended FAB rétractable uniquement sur Ludothèque et Radar (Néon arcade en sombre, badge laqué en clair) */}
      {(currentView === 'library' || currentView === 'radar') && (
        <div className="md:hidden fixed z-40 right-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] flex items-center justify-end select-none group active:scale-95 transition-transform duration-150">
          {/* Halo d'ambiance : projection teintée douce en clair, plein néon vibrant en sombre */}
          <div
            className="absolute rounded-full pointer-events-none transition-all duration-300 -inset-0.5 opacity-25 blur-md dark:-inset-1 dark:opacity-75 dark:blur-md"
            style={{ background: 'var(--brand-gradient)' }}
          />

          <button
            type="button"
            onClick={() => {
              if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                try {
                  navigator.vibrate(10);
                } catch {
                  // ignore
                }
              }
              openSearchWithStatus(currentView === 'radar' ? 'wishlist' : 'backlog');
            }}
            aria-label={currentView === 'radar' ? t.radar.addToWishlist : t.common.addGame}
            title={currentView === 'radar' ? t.radar.addToWishlist : t.common.addGame}
            style={{ background: 'var(--brand-gradient)' }}
            className={`relative h-12 rounded-full flex items-center justify-center cursor-pointer select-none transition-all duration-300 ease-out overflow-hidden text-white border-2 border-white shadow-lg shadow-brand/25 ring-1 ring-brand/30 dark:border-white/40 dark:ring-2 dark:ring-brand/60 dark:shadow-2xl dark:shadow-black/60 animate-in fade-in zoom-in-95 duration-200 ${
              isFabCollapsed ? 'w-12 p-0' : 'w-auto px-4'
            }`}
          >
            {/* Reflet spéculaire supérieur (finition émail laqué en clair, verre trempé arcade en sombre) */}
            <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/30 to-transparent dark:from-white/25 pointer-events-none rounded-t-full" />

            {/* Icône Plus gaming avec contraste net */}
            <div className="relative w-5 h-5 flex items-center justify-center shrink-0">
              <Plus className="w-5 h-5 text-white stroke-[2.5] drop-shadow-sm transition-transform duration-200 group-active:rotate-90" />
            </div>
            {!isFabCollapsed && (
              <span className="relative text-xs font-black tracking-wide whitespace-nowrap pl-2 pr-0.5 text-white drop-shadow-sm animate-in fade-in duration-200">
                {currentView === 'radar' ? t.radar.addToWishlist : t.common.addGame}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Dialogue modal de recherche IGDB */}
      <GameSearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        defaultStatus={searchDefaultStatus}
        onOpenGameDetail={handleOpenDetailByIgdbId}
      />

      {/* Dialogue modal de fiche détaillée et notation */}
      <GameDetailDialog
        game={activeSelectedGame}
        open={detailOpen}
        onOpenChange={(open) => {
          setDetailOpen(open);
          if (!open) {
            setSelectedGame(null);
          }
        }}
        onUpdated={() => {
          // LiveQuery met automatiquement à jour la liste
        }}
      />

      {/* Modale d'aide rapide (?) */}
      <HelpDialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        onOpenDataSettings={() => openSettingsTab('data')}
      />

      {/* Bandeau de mise à jour PWA + toast post-livraison */}
      <PwaUpdatePrompt onOpenReleaseNotes={() => openSettingsTab('about')} />

      {/* Easter Egg Konami Code (Clavier dans À propos + Manette Tactile + Skin 16-Bit) */}
      <KonamiEasterEgg
        onOpenWrapped={() => setActiveView('wrapped')}
        keyboardEnabled={currentView === 'settings' && activeSettingsTab === 'about'}
      />

      {/* Système de Toasts Gaming global */}
      <Toaster />

      {/* Télémétrie anonyme sans cookies (Vercel Web Analytics & Speed Insights) */}
      <Analytics />
      <SpeedInsights />
    </div>
  );
}

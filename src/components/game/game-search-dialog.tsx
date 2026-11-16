import { useState, useEffect, useRef, useTransition, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, Loader2, Plus, AlertCircle, Sparkles, Flame, X, Clock, ArrowRight, Gamepad2 } from 'lucide-react';
import { searchIgdbGames } from '@/services/igdb';
import { getGameTypeBadgeInfo, type GameTypeBadgeMeta } from '@/lib/igdb-utils';
import { addGame } from '@/db/operations';
import { useUserGames } from '@/db/hooks';
import { useTranslation } from '@/lib/i18n';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { GameAddConfirmModal, type AddGameParams } from './game-add-confirm-modal';
import type { NormalizedGame } from '@/types/igdb';
import type { GameStatus } from '@/types/game';

const RECENT_SEARCHES_KEY = 'stagecleared-recent-searches-v1';

const QUICK_SUGGESTIONS = ['Zelda', 'GTA', 'Half-Life', 'Halo', 'Minecraft'] as const;

function getStoredRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredRecentSearches(searches: string[]) {
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(searches.slice(0, 6)));
  } catch {
    // Ignore storage errors
  }
}

function getPlatformBadgeStyle(plat: string) {
  const lower = plat.toLowerCase();
  if (lower.includes('switch 2')) {
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40 font-semibold';
  }
  if (lower.includes('switch')) {
    return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/40';
  }
  if (lower.includes('playstation 5') || lower.includes('ps5')) {
    return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/40 font-semibold';
  }
  if (lower.includes('playstation') || lower.includes('ps4')) {
    return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30';
  }
  if (lower.includes('xbox')) {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 font-semibold';
  }
  if (lower.includes('pc') || lower.includes('windows')) {
    return 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300 border-neutral-500/30';
  }
  return 'bg-muted text-muted-foreground border-border';
}

const GAME_TYPE_BADGE_TONES: Record<GameTypeBadgeMeta['tone'], string> = {
  mod: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30',
  dlc: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30',
  remake: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30',
  neutral: 'bg-muted text-muted-foreground border-border',
};

const PRIMARY_GAME_TYPES = new Set([0, 4, 8, 9]);

interface GameSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultStatus?: GameStatus;
  onGameAdded?: (igdbId: number) => void;
  onOpenGameDetail?: (igdbId: number) => void;
}

export function GameSearchDialog({
  open,
  onOpenChange,
  defaultStatus = 'backlog',
  onGameAdded,
  onOpenGameDetail,
}: GameSearchDialogProps) {
  const [query, setQuery] = useState('');
  const [searchedQuery, setSearchedQuery] = useState<string | null>(null);
  const [results, setResults] = useState<NormalizedGame[]>([]);
  const [mainOnly, setMainOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedGameForAdd, setSelectedGameForAdd] = useState<NormalizedGame | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focalise automatiquement le champ uniquement sur desktop (évite d'ouvrir le clavier d'office sur mobile)
  useEffect(() => {
    if (!open) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 50);
      return () => window.clearTimeout(id);
    }
  }, [open]);
  const [isPending, startTransition] = useTransition();
  const [recentSearches, setRecentSearches] = useState<string[]>(() => getStoredRecentSearches());
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';

  const addRecentSearch = (term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter((s) => s.toLowerCase() !== clean.toLowerCase());
      const updated = [clean, ...filtered].slice(0, 6);
      saveStoredRecentSearches(updated);
      return updated;
    });
  };

  const removeRecentSearch = (term: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRecentSearches((prev) => {
      const updated = prev.filter((s) => s.toLowerCase() !== term.toLowerCase());
      saveStoredRecentSearches(updated);
      return updated;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore
    }
  };

  // Map des jeux déjà présents en base pour affichage interactif & accès direct
  const existingGames = useUserGames();
  const existingGamesMap = useMemo(
    () => new Map(existingGames?.map((g) => [g.igdbId, g]) || []),
    [existingGames]
  );

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setQuery('');
      setSearchedQuery(null);
      setResults([]);
      setMainOnly(false);
      setError(null);
      setSelectedGameForAdd(null);
    }
    onOpenChange(newOpen);
  };

  // Exécution explicite de la recherche (sans debounce à la frappe)
  const executeSearch = (targetQuery?: string) => {
    const term = (targetQuery !== undefined ? targetQuery : query).trim();
    if (!term) return;

    if (targetQuery !== undefined) {
      setQuery(targetQuery);
    }

    setSearchedQuery(term);
    addRecentSearch(term);
    startTransition(async () => {
      const res = await searchIgdbGames(term, 25);
      if (res.error) {
        setError(res.error);
        setResults([]);
      } else {
        setError(null);
        setResults(res.games);
      }
    });
  };

  // Enregistrement effectif dans Dexie suite à la validation dans la modale de confirmation
  const handleConfirmAdd = async ({ game, status, platform, rating }: AddGameParams) => {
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
        status,
        rating,
        criticRating: game.criticRating,
        platform,
        hoursPlayed: 0,
        completedAt:
          status === 'completed' || status === 'mastered'
            ? new Date().toISOString().split('T')[0]
            : undefined,
        genres: game.genres,
        isGotyCandidate: false,
      });

      const description =
        status === 'wishlist'
          ? isEn
            ? 'Added to your Radar (Wishlist).'
            : 'Ajouté à votre Radar (Wishlist).'
          : isEn
          ? `Added to your collection (${status}).`
          : `Ajouté à votre collection (${status}).`;

      // 1. Déclenchement du Toast Gaming immédiat (haute visibilité)
      toast.success(game.title, {
        description,
        imageUrl: game.coverUrl,
        action: onOpenGameDetail
          ? {
              label: isEn ? 'View game' : 'Voir la fiche',
              onClick: () => {
                onOpenChange(false);
                onOpenGameDetail(game.igdbId);
              },
            }
          : undefined,
      });

      // 2. Feedback haptique & enregistrement recherche
      haptics.success();
      addRecentSearch(game.title);
      onGameAdded?.(game.igdbId);

      // 3. Fermeture des modales et réinitialisation
      setSelectedGameForAdd(null);
      onOpenChange(false);
      setQuery('');
      setSearchedQuery(null);
      setResults([]);
    } catch (err) {
      console.error('Erreur ajout jeu:', err);
      toast.error(isEn ? 'Error adding game' : 'Erreur lors de l\'ajout', {
        description: isEn
          ? 'Unable to add this game to the local database.'
          : 'Impossible d\'ajouter ce jeu à la base locale.',
      });
    }
  };

  const primaryResultsCount = results.filter(
    (g) => g.gameType === undefined || PRIMARY_GAME_TYPES.has(g.gameType)
  ).length;
  const hasSecondaryEntries = results.length > primaryResultsCount;
  const visibleResults =
    mainOnly && hasSecondaryEntries
      ? results.filter((g) => g.gameType === undefined || PRIMARY_GAME_TYPES.has(g.gameType))
      : results;

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        mobileSheet
        className="w-full sm:max-w-3xl lg:max-w-4xl max-h-[92dvh] sm:max-h-[85dvh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border shadow-2xl rounded-t-3xl sm:rounded-3xl"
      >
        <DialogHeader className="p-3.5 sm:p-6 border-b border-border bg-muted/40">
          <div className="pr-10 sm:pr-12 space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand" />
              <DialogTitle className="text-lg font-semibold tracking-tight text-foreground">
                {defaultStatus === 'wishlist'
                  ? isEn
                    ? 'Add a game to Radar'
                    : 'Ajouter un jeu au radar'
                  : isEn
                  ? 'Add a video game'
                  : 'Ajouter un jeu vidéo'}
              </DialogTitle>
            </div>
            <DialogDescription className="text-sm text-muted-foreground">
              {defaultStatus === 'wishlist'
                ? isEn
                  ? 'Search the IGDB catalog to track upcoming releases on your Radar.'
                  : 'Recherchez dans le catalogue IGDB pour suivre vos sorties attendues sur votre Radar.'
                : isEn
                ? 'Search the official IGDB catalog to add games to your collection or jump to your library.'
                : 'Recherchez dans le catalogue IGDB pour ajouter à votre collection ou y accéder directement.'}
            </DialogDescription>
          </div>

          {/* Barre de recherche Omnibox unifiée pleine largeur */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executeSearch();
            }}
            className="w-full relative flex items-center gap-2 mt-3 p-1.5 pl-3 rounded-2xl bg-card border border-border/90 hover:border-border focus-within:border-brand/70 focus-within:ring-2 focus-within:ring-brand/20 shadow-xs transition-all duration-200 group"
          >
            {/* Loupe interactive unique qui s'allume au focus */}
            <Search className="w-4 h-4 text-muted-foreground group-focus-within:text-brand transition-colors shrink-0" />

            {/* Champ de saisie fluide pleine largeur */}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                const val = e.target.value;
                setQuery(val);
                // Si l'utilisateur efface tout ou modifie le texte après une recherche, on réinitialise l'état "recherché"
                if (!val.trim()) {
                  setSearchedQuery(null);
                  setResults([]);
                  setError(null);
                } else if (searchedQuery !== null && val.trim() !== searchedQuery) {
                  setSearchedQuery(null);
                  setResults([]);
                  setError(null);
                }
              }}
              placeholder={t.home.searchPlaceholder}
              className="flex-1 bg-transparent border-0 outline-none text-foreground placeholder:text-muted-foreground text-sm font-medium h-9 px-1 min-w-0"
            />

            {/* Actions intégrées à droite (Nettoyage + Validation rapide) */}
            <div className="flex items-center gap-1.5 shrink-0">
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSearchedQuery(null);
                    setResults([]);
                    setError(null);
                    inputRef.current?.focus();
                  }}
                  aria-label={isEn ? 'Clear search' : 'Effacer la recherche'}
                  className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                  title={isEn ? 'Clear search' : 'Effacer la recherche'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Bouton d'action intégré (Style Linear / Raycast avec badge ↵) */}
              <button
                type="submit"
                disabled={isPending || !query.trim()}
                className={`h-9 px-3.5 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition-all select-none cursor-pointer active:scale-95 shadow-xs ${
                  query.trim()
                    ? 'bg-brand hover:brightness-110 text-white shadow-brand/25 ring-1 ring-brand/40'
                    : 'bg-muted/70 text-muted-foreground/60 border border-border/60 pointer-events-none'
                }`}
              >
                {isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <>
                    <span className="hidden sm:inline">{t.common.search}</span>
                    <span className="sm:hidden">{isEn ? 'Go' : 'OK'}</span>
                    <kbd className="hidden sm:inline-flex items-center text-[10px] font-mono opacity-80 bg-black/20 dark:bg-black/40 px-1 py-0.2 rounded border border-white/20">
                      ↵
                    </kbd>
                    <ArrowRight className="w-3.5 h-3.5 sm:hidden" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Filtre rapide jeux principaux vs tous les résultats (mods, DLC, packs) */}
          {results.length > 0 && hasSecondaryEntries && (
            <div className="flex items-center justify-between gap-2 mt-3 pt-1">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-muted/80 border border-border/80">
                <button
                  type="button"
                  onClick={() => {
                    setMainOnly(false);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    !mainOnly
                      ? 'bg-card text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {isEn ? `All (${results.length})` : `Tous (${results.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMainOnly(true);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    mainOnly
                      ? 'bg-card text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {isEn ? `Main games (${primaryResultsCount})` : `Jeux principaux (${primaryResultsCount})`}
                </button>
              </div>
            </div>
          )}
        </DialogHeader>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 divide-y divide-border">
          {error && (
            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium">{isEn ? 'Search failed' : 'Échec de la recherche'}</p>
                <p className="text-muted-foreground text-xs mt-1">{error}</p>
                {error.includes('TWITCH') && (
                  <p className="text-xs text-muted-foreground mt-2">
                    {isEn
                      ? '💡 Make sure your TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET keys are set in your .env.local file.'
                      : '💡 Assurez-vous d\'avoir configuré vos clés TWITCH_CLIENT_ID et TWITCH_CLIENT_SECRET dans votre fichier .env.local.'}
                  </p>
                )}
              </div>
            </div>
          )}

          {!error && searchedQuery && !isPending && results.length === 0 && (
            <div className="text-center py-12 text-muted-foreground text-sm animate-in fade-in duration-200">
              {isEn
                ? `No results found for "${searchedQuery}".`
                : `Aucun résultat trouvé pour « ${searchedQuery} ».`}
            </div>
          )}

          {!error && !searchedQuery && !isPending && results.length === 0 && (
            <div className="py-6 px-1 space-y-6">
              {recentSearches.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5 uppercase tracking-wider font-mono">
                      <Clock className="w-3.5 h-3.5 text-brand" />
                      {t.home.recentSearches}
                    </span>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-xs text-muted-foreground hover:text-foreground hover:underline transition-colors select-none cursor-pointer"
                    >
                      {t.home.clearRecentSearches}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => (
                      <div
                        key={term}
                        onClick={() => {
                          executeSearch(term);
                        }}
                        className="group inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 min-h-[36px] rounded-xl bg-card border border-border hover:border-brand/50 hover:bg-muted/80 text-foreground text-xs font-medium cursor-pointer transition-all shadow-2xs"
                      >
                        <Search className="w-3 h-3 text-muted-foreground group-hover:text-brand transition-colors" />
                        <span>{term}</span>
                        <button
                          type="button"
                          onClick={(e) => removeRecentSearch(term, e)}
                          aria-label={`Supprimer ${term}`}
                          className="text-muted-foreground hover:text-foreground p-1.5 rounded-lg hover:bg-muted cursor-pointer flex items-center justify-center"
                          title="Supprimer cette recherche"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Suggestions rapides : Grands noms du jeu vidéo */}
              <div className="space-y-2.5">
                <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5 uppercase tracking-wider font-mono">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  {t.home.quickSuggestions}
                </span>

                <div className="flex flex-wrap gap-2">
                  {QUICK_SUGGESTIONS.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        executeSearch(name);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-muted/60 hover:bg-brand/10 border border-border hover:border-brand/40 text-xs font-medium text-foreground hover:text-brand transition-all shadow-2xs cursor-pointer active:scale-95"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Skeletons de chargement pour la première recherche */}
          {!error && isPending && results.length === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="flex gap-3.5 p-3 rounded-2xl border border-border bg-card shadow-xs"
                >
                  <Skeleton className="w-24 sm:w-28 md:w-32 aspect-[3/4] rounded-xl shrink-0" />
                  <div className="flex flex-col justify-between flex-1 min-w-0 py-0.5 space-y-2">
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-3/4 rounded-md" />
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-3 w-10 rounded-md" />
                        <Skeleton className="h-3 w-14 rounded-full" />
                      </div>
                      <div className="flex gap-1 pt-1">
                        <Skeleton className="h-4 w-12 rounded-lg" />
                        <Skeleton className="h-4 w-14 rounded-lg" />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <Skeleton className="h-7 w-20 rounded-xl" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Grille des résultats */}
          {visibleResults.length > 0 && (
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 gap-3 transition-opacity duration-200 ${
                isPending ? 'opacity-60 pointer-events-none' : 'opacity-100'
              }`}
            >
              {visibleResults.map((game) => {
                const existingGame = existingGamesMap.get(game.igdbId);
                const isAlreadyAdded = !!existingGame;
                const typeBadge = getGameTypeBadgeInfo(game.gameType, isEn);

                return (
                  <div
                    key={game.igdbId}
                    onClick={() => {
                      if (isAlreadyAdded) {
                        haptics.selection();
                        onOpenChange(false);
                        onOpenGameDetail?.(game.igdbId);
                      } else {
                        haptics.selection();
                        setSelectedGameForAdd(game);
                      }
                    }}
                    className={`group flex gap-3.5 p-3 rounded-2xl border border-border bg-card transition-all shadow-xs cursor-pointer ${
                      isAlreadyAdded
                        ? 'hover:border-emerald-500/50 hover:bg-emerald-500/5'
                        : 'hover:bg-muted/40 hover:border-brand/40 hover:shadow-md'
                    }`}
                  >
                    <div className="relative w-24 sm:w-28 md:w-32 aspect-[3/4] rounded-xl overflow-hidden bg-muted shrink-0 shadow-md shadow-black/20 border border-border/80">
                      <img
                        src={game.coverUrl}
                        alt={game.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    </div>
                    <div className="flex flex-col justify-between flex-1 min-w-0">
                      <div>
                        <h4 className="font-semibold text-sm text-card-foreground truncate" title={game.title}>
                          {game.title}
                        </h4>
                        {game.developers && game.developers.length > 0 && (
                          <p className="text-[11px] font-medium text-brand truncate mt-0.5">
                            {game.developers.join(', ')}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">{game.releaseYear}</span>
                          {typeBadge && (
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${GAME_TYPE_BADGE_TONES[typeBadge.tone]}`}
                            >
                              {typeBadge.label}
                            </span>
                          )}
                          {game.hypes !== undefined && game.hypes > 0 && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-amber-500/90 text-neutral-950 border-amber-400 flex items-center gap-1 shadow-xs">
                              <Flame className="w-3 h-3 text-neutral-950" />
                              {game.hypes}
                            </span>
                          )}
                          {game.criticRating !== undefined && (
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shadow-xs border ${
                                game.criticRating >= 75
                                  ? 'bg-emerald-500/90 text-white border-emerald-400/50'
                                  : game.criticRating >= 50
                                  ? 'bg-amber-500/90 text-neutral-950 border-amber-400/50'
                                  : 'bg-rose-500/90 text-white border-rose-400/50'
                              }`}
                            >
                              {game.criticRating}/100
                            </span>
                          )}
                        </div>

                        {/* Badges Plateformes explicites (Switch 2, PS5, etc.) */}
                        {game.platforms.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {game.platforms.slice(0, 3).map((plat) => (
                              <Badge
                                key={plat}
                                variant="readonly"
                                className={`text-[10px] px-2 py-0.5 rounded-lg border shadow-xs ${getPlatformBadgeStyle(plat)}`}
                              >
                                {plat}
                              </Badge>
                            ))}
                            {game.platforms.length > 3 && (
                              <span className="text-[10px] text-muted-foreground self-center">
                                +{game.platforms.length - 3}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Badges Genres */}
                        {game.genres.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {game.genres.slice(0, 2).map((genre) => (
                              <Badge
                                key={genre}
                                variant="readonly"
                                className="text-[10px] px-2 py-0.5 rounded-lg bg-muted/80 text-muted-foreground border border-border/80 font-medium"
                              >
                                {genre}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-end">
                        {isAlreadyAdded ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              haptics.selection();
                              onOpenChange(false);
                              onOpenGameDetail?.(game.igdbId);
                            }}
                            className="group/fast min-h-[34px] px-3 py-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 text-xs font-semibold transition-all shadow-2xs hover:shadow-xs active:scale-95 cursor-pointer"
                            title={isEn ? 'View in my library' : 'Voir dans ma ludothèque'}
                          >
                            <Gamepad2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>{t.common.viewInLibrary}</span>
                            {existingGame?.rating ? (
                              <span className="font-mono text-[10px] font-bold bg-emerald-500/20 px-1.5 py-0.2 rounded">
                                {existingGame.rating}/100
                              </span>
                            ) : null}
                            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/fast:translate-x-0.5" />
                          </button>
                        ) : (
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              haptics.selection();
                              setSelectedGameForAdd(game);
                            }}
                            className="h-8 text-xs rounded-xl bg-brand hover:brightness-110 text-white font-semibold flex items-center gap-1.5 px-3.5 shadow-sm shadow-brand/25 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>
                              {defaultStatus === 'wishlist'
                                ? isEn
                                  ? 'Add to Radar'
                                  : 'Au Radar'
                                : isEn
                                ? 'Add'
                                : 'Ajouter'}
                            </span>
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
      </DialogContent>
    </Dialog>

    {/* Modale de confirmation / ajout rapide d'un jeu */}
    <GameAddConfirmModal
      game={selectedGameForAdd}
      open={!!selectedGameForAdd}
      onOpenChange={(isOpen) => {
        if (!isOpen) setSelectedGameForAdd(null);
      }}
      defaultStatus={defaultStatus}
      onConfirmAdd={handleConfirmAdd}
    />
  </>
);
}

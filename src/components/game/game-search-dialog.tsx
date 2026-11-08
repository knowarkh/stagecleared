import { useState, useEffect, useTransition } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Search, Loader2, Plus, Check, AlertCircle, Sparkles, Flame } from 'lucide-react';
import { searchIgdbGames } from '@/services/igdb';
import { addGame } from '@/db/operations';
import { useUserGames } from '@/db/hooks';
import { haptics } from '@/lib/haptics';
import type { NormalizedGame } from '@/types/igdb';
import type { GameStatus } from '@/types/game';

function getPlatformBadgeStyle(plat: string) {
  const lower = plat.toLowerCase();
  if (lower.includes('switch 2')) {
    return 'bg-rose-950/90 text-rose-300 border-rose-600/70 font-semibold shadow-sm';
  }
  if (lower.includes('switch')) {
    return 'bg-red-950/80 text-red-300 border-red-700/50';
  }
  if (lower.includes('playstation 5') || lower.includes('ps5')) {
    return 'bg-blue-950/90 text-blue-300 border-blue-600/70 font-semibold';
  }
  if (lower.includes('playstation') || lower.includes('ps4')) {
    return 'bg-blue-950/70 text-blue-400 border-blue-800/50';
  }
  if (lower.includes('xbox')) {
    return 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60 font-semibold';
  }
  if (lower.includes('pc') || lower.includes('windows')) {
    return 'bg-neutral-800 text-neutral-300 border-neutral-700';
  }
  return 'bg-neutral-900 text-neutral-400 border-neutral-800';
}

interface GameSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGameAdded?: (igdbId: number) => void;
}

export function GameSearchDialog({ open, onOpenChange, onGameAdded }: GameSearchDialogProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NormalizedGame[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [addingId, setAddingId] = useState<number | null>(null);

  // Liste des jeux déjà présents en base pour afficher l'indicateur "Déjà ajouté"
  const existingGames = useUserGames();
  const existingIgdbIds = new Set(existingGames?.map((g) => g.igdbId) || []);

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setQuery('');
      setResults([]);
      setError(null);
    }
    onOpenChange(newOpen);
  };

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (!val.trim()) {
      setResults([]);
      setError(null);
    }
  };

  // Débounce de la recherche à 350ms
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;

    const timer = setTimeout(() => {
      startTransition(async () => {
        const res = await searchIgdbGames(trimmed, 25);
        if (res.error) {
          setError(res.error);
          setResults([]);
        } else {
          setError(null);
          setResults(res.games);
        }
      });
    }, 350);

    return () => clearTimeout(timer);
  }, [query]);

  const handleQuickAdd = async (game: NormalizedGame, defaultStatus: GameStatus = 'backlog') => {
    setAddingId(game.igdbId);
    try {
      await addGame({
        igdbId: game.igdbId,
        title: game.title,
        coverUrl: game.coverUrl,
        releaseYear: game.releaseYear,
        releaseDateUnix: game.releaseDateUnix,
        releaseDateText: game.releaseDateText,
        status: defaultStatus,
        rating: 0,
        criticRating: game.criticRating,
        platform: game.platforms[0] || 'PC',
        hoursPlayed: 0,
        genres: game.genres,
        isGotyCandidate: false,
      });
      haptics.success();
      onGameAdded?.(game.igdbId);
    } catch (err) {
      console.error('Erreur ajout jeu:', err);
    } finally {
      setAddingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden bg-neutral-950 text-neutral-100 border-neutral-800">
        <DialogHeader className="p-4 sm:p-6 border-b border-neutral-800/80 bg-neutral-900/50">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            <DialogTitle className="text-lg font-semibold tracking-tight">
              Rechercher un jeu vidéo
            </DialogTitle>
          </div>
          <DialogDescription className="text-sm text-neutral-400">
            Catalogue officiel Twitch / IGDB v4 avec jaquettes haute définition et notes presse.
          </DialogDescription>

          <div className="relative mt-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <Input
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Ex: Elden Ring, Zelda, Cyberpunk, Hades..."
              className="pl-9 pr-10 bg-neutral-900 border-neutral-800 text-neutral-100 placeholder:text-neutral-500 focus-visible:ring-indigo-500"
              autoFocus
            />
            {isPending && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 animate-spin" />
            )}
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 divide-y divide-neutral-900">
          {error && (
            <div className="p-4 rounded-xl border border-rose-900/40 bg-rose-950/20 text-rose-300 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium">Échec de la recherche</p>
                <p className="text-neutral-400 text-xs mt-1">{error}</p>
                {error.includes('TWITCH') && (
                  <p className="text-xs text-neutral-500 mt-2">
                    💡 Assurez-vous d'avoir configuré vos clés <code>TWITCH_CLIENT_ID</code> et{' '}
                    <code>TWITCH_CLIENT_SECRET</code> dans votre fichier <code>.env.local</code>.
                  </p>
                )}
              </div>
            </div>
          )}

          {!error && query.trim() && !isPending && results.length === 0 && (
            <div className="text-center py-12 text-neutral-500 text-sm">
              Aucun résultat trouvé pour « {query} ».
            </div>
          )}

          {!error && !query.trim() && (
            <div className="text-center py-12 text-neutral-500 text-sm">
              Saisissez le titre d'un jeu pour explorer le catalogue mondial.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {results.map((game) => {
              const isAlreadyAdded = existingIgdbIds.has(game.igdbId);
              const isAdding = addingId === game.igdbId;

              return (
                <div
                  key={game.igdbId}
                  className="flex gap-3 p-3 rounded-xl border border-neutral-800/60 bg-neutral-900/40 hover:bg-neutral-900/80 transition-colors"
                >
                  <img
                    src={game.coverUrl}
                    alt={game.title}
                    className="w-16 h-22 object-cover rounded-md bg-neutral-800 shrink-0 shadow-md"
                    loading="lazy"
                  />
                  <div className="flex flex-col justify-between flex-1 min-w-0">
                    <div>
                      <h4 className="font-semibold text-sm text-neutral-100 truncate" title={game.title}>
                        {game.title}
                      </h4>
                      <div className="flex items-center gap-2 mt-1 text-xs text-neutral-400">
                        <span className="font-medium text-neutral-300">{game.releaseYear}</span>
                        {game.hypes !== undefined && game.hypes > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md border bg-amber-950/80 text-amber-300 border-amber-800/60 flex items-center gap-1">
                            <Flame className="w-3 h-3 text-amber-400" />
                            {game.hypes}
                          </span>
                        )}
                        {game.criticRating !== undefined && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              game.criticRating >= 75
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/40'
                                : game.criticRating >= 50
                                ? 'bg-amber-950 text-amber-400 border border-amber-800/40'
                                : 'bg-rose-950 text-rose-400 border border-rose-800/40'
                            }`}
                          >
                            {game.criticRating}/100
                          </span>
                        )}
                      </div>

                      {/* Badges Plateformes explicites (Switch 2, PS5, etc.) */}
                      {game.platforms.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {game.platforms.slice(0, 3).map((plat) => (
                            <Badge
                              key={plat}
                              variant="outline"
                              className={`text-[10px] px-1.5 py-0 border ${getPlatformBadgeStyle(plat)}`}
                            >
                              {plat}
                            </Badge>
                          ))}
                          {game.platforms.length > 3 && (
                            <span className="text-[10px] text-neutral-500 self-center">
                              +{game.platforms.length - 3}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Badges Genres */}
                      {game.genres.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {game.genres.slice(0, 2).map((genre) => (
                            <Badge
                              key={genre}
                              variant="secondary"
                              className="text-[10px] px-1.5 py-0 bg-neutral-900/80 text-neutral-400 border-neutral-800"
                            >
                              {genre}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-end">
                      {isAlreadyAdded ? (
                        <Badge
                          variant="outline"
                          className="text-[11px] text-emerald-400 border-emerald-800/50 bg-emerald-950/30 flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Dans la ludothèque
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isAdding}
                          onClick={() => handleQuickAdd(game, 'backlog')}
                          className="h-7 text-xs bg-indigo-600 hover:bg-indigo-500 text-white font-medium flex items-center gap-1"
                        >
                          {isAdding ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Plus className="w-3 h-3" />
                          )}
                          Ajouter
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

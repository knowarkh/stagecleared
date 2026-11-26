import { useState, useMemo, useEffect, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { searchIgdbGames } from '@/services/igdb';
import { haptics } from '@/lib/haptics';
import { useTranslation } from '@/lib/i18n';
import {
  Search,
  Heart,
  Trophy,
  Check,
  Loader2,
  Flame,
  Gamepad2,
  Bookmark,
  Clock,
  X,
} from 'lucide-react';

export interface TgaPickerCandidate {
  igdbId: number;
  title: string;
  coverUrl: string;
  releaseYear: number;
  criticRating?: number;
  source: 'library' | 'wishlist' | 'upcoming' | 'pretender' | 'igdb';
  userRating?: number;
}

interface TgaGamePickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categoryName: string;
  slotType: 'favorite' | 'prediction';
  selectedGameId?: number;
  candidates: TgaPickerCandidate[];
  onSelectGame: (game: TgaPickerCandidate) => void;
}

export function TgaGamePickerModal({
  open,
  onOpenChange,
  categoryName,
  slotType,
  selectedGameId,
  candidates,
  onSelectGame,
}: TgaGamePickerModalProps) {
  const { resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const [query, setQuery] = useState('');
  const [igdbResults, setIgdbResults] = useState<TgaPickerCandidate[]>([]);
  const [isSearchingIgdb, setIsSearchingIgdb] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setQuery('');
      setIgdbResults([]);
      setIsSearchingIgdb(false);
    }
    onOpenChange(nextOpen);
  };

  useEffect(() => {
    if (!open) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  const filteredLocal = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter((c) => c.title.toLowerCase().includes(q));
  }, [candidates, query]);

  const mergedResults = useMemo(() => {
    const seen = new Set(filteredLocal.map((c) => c.igdbId));
    const extras = igdbResults.filter((g) => !seen.has(g.igdbId));
    return [...filteredLocal, ...extras];
  }, [filteredLocal, igdbResults]);

  const handleIgdbSearch = async () => {
    const q = query.trim();
    if (q.length < 2) return;
    setIsSearchingIgdb(true);
    try {
      const res = await searchIgdbGames(q, 12);
      if (!res.error) {
        setIgdbResults(
          res.games.map((g) => ({
            igdbId: g.igdbId,
            title: g.title,
            coverUrl: g.coverUrl,
            releaseYear: g.releaseYear,
            criticRating: g.criticRating,
            source: 'igdb' as const,
          }))
        );
      }
    } finally {
      setIsSearchingIgdb(false);
    }
  };

  const getSourceBadge = (source: TgaPickerCandidate['source']) => {
    switch (source) {
      case 'library':
        return {
          label: isEn ? 'Library' : 'Ludothèque',
          icon: <Gamepad2 className="w-3 h-3" />,
          cls: 'bg-brand/15 text-brand border-brand/30',
        };
      case 'wishlist':
        return {
          label: 'Wishlist',
          icon: <Bookmark className="w-3 h-3" />,
          cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
        };
      case 'upcoming':
        return {
          label: isEn ? 'Upcoming' : 'À paraître',
          icon: <Clock className="w-3 h-3" />,
          cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
        };
      case 'pretender':
        return {
          label: isEn ? 'Press Pick' : 'Prétendant',
          icon: <Flame className="w-3 h-3" />,
          cls: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
        };
      case 'igdb':
        return {
          label: 'IGDB',
          icon: <Search className="w-3 h-3" />,
          cls: 'bg-muted text-muted-foreground border-border',
        };
    }
  };

  const isFav = slotType === 'favorite';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        mobileSheet
        className="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border shadow-2xl rounded-t-3xl sm:rounded-3xl"
      >
        <DialogHeader className="p-4 sm:p-5 border-b border-border bg-muted/40 pr-12">
          <div className="flex items-center gap-2.5">
            <span
              className={`p-2 rounded-xl shrink-0 ${
                isFav ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-500'
              }`}
            >
              {isFav ? <Heart className="w-4 h-4 fill-current" /> : <Trophy className="w-4 h-4 fill-current" />}
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-base sm:text-lg font-bold truncate">
                {categoryName}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {isFav
                  ? isEn
                    ? 'Select your personal favorite pick (❤️)'
                    : 'Sélectionnez votre coup de cœur personnel (❤️)'
                  : isEn
                  ? 'Select your predicted ceremony winner (🏆)'
                  : 'Sélectionnez votre pari pour le trophée officiel (🏆)'}
              </DialogDescription>
            </div>
          </div>

          <div className="flex items-center gap-2 mt-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && query.trim().length >= 2) {
                    e.preventDefault();
                    void handleIgdbSearch();
                  }
                }}
                placeholder={
                  isEn
                    ? 'Filter candidates or search IGDB...'
                    : 'Filtrer les candidats ou rechercher sur IGDB...'
                }
                className="pl-9 pr-8 h-10 rounded-xl bg-card border-border text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setIgdbResults([]);
                  }}
                  aria-label={isEn ? 'Clear' : 'Effacer'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {query.trim().length >= 2 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleIgdbSearch()}
                disabled={isSearchingIgdb}
                className="h-10 px-3 rounded-xl text-xs font-semibold shrink-0 border-brand/40 text-brand hover:bg-brand/10"
              >
                {isSearchingIgdb ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <>
                    <Search className="w-3.5 h-3.5 mr-1" />
                    <span>IGDB</span>
                  </>
                )}
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-2">
          {mergedResults.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm font-medium text-foreground">
                {isEn ? 'No matching game in the current pool.' : 'Aucun jeu correspondant dans le pool.'}
              </p>
              {query.trim().length >= 2 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleIgdbSearch()}
                  disabled={isSearchingIgdb}
                  className="rounded-xl bg-brand text-white text-xs font-semibold"
                >
                  {isSearchingIgdb ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  ) : (
                    <Search className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  {isEn ? `Search "${query.trim()}" on IGDB` : `Rechercher « ${query.trim()} » sur IGDB`}
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {mergedResults.map((item) => {
                const isSelected = selectedGameId === item.igdbId;
                const badge = getSourceBadge(item.source);

                return (
                  <button
                    key={item.igdbId}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      onSelectGame(item);
                      handleOpenChange(false);
                    }}
                    className={`group flex items-center gap-3 p-2.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.985] ${
                      isSelected
                        ? isFav
                          ? 'border-rose-500 bg-rose-500/10 ring-1 ring-rose-500/40'
                          : 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40'
                        : 'border-border bg-card hover:border-brand/40 hover:bg-muted/50'
                    }`}
                  >
                    <div className="relative w-12 h-16 rounded-xl overflow-hidden bg-muted shrink-0 border border-border/80">
                      <img
                        src={item.coverUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <h4 className="text-xs font-bold text-foreground line-clamp-1">
                          {item.title}
                        </h4>
                        {isSelected && (
                          <Check
                            className={`w-4 h-4 shrink-0 ${
                              isFav ? 'text-rose-500' : 'text-amber-500'
                            }`}
                          />
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="readonly"
                          className={`text-[10px] px-1.5 py-0 rounded-md border flex items-center gap-1 ${badge.cls}`}
                        >
                          {badge.icon}
                          <span>{badge.label}</span>
                        </Badge>
                        {item.releaseYear > 0 && (
                          <span className="text-[10px] font-mono text-muted-foreground">
                            {item.releaseYear}
                          </span>
                        )}
                        {item.userRating ? (
                          <span className="text-[10px] font-mono font-bold text-foreground">
                            ★ {item.userRating}
                          </span>
                        ) : item.criticRating ? (
                          <span className="text-[10px] font-mono font-semibold text-amber-500">
                            {item.criticRating}/100
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useState, useMemo, useRef, useEffect } from 'react';
import {
  Trophy,
  Crown,
  Medal,
  Download,
  Share2,
  Check,
  X,
  Star,
  Loader2,
  Plus,
  ArrowUpDown,
  Sparkles,
  Gamepad2,
  GripVertical,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { UserGame } from '@/types/game';
import { useTgaPredictions } from '@/db/hooks';
import { saveTgaPrediction } from '@/db/operations';
import { captureElementToPng, downloadDataUrl, shareOrCopyImage } from '@/lib/export-image';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';

export const PERSONAL_GOTY_PODIUM_SLUG = 'personal-goty-podium';

interface Top3GotyModalProps {
  isOpen: boolean;
  onClose: () => void;
  year: number;
  userGames: UserGame[];
  onToggleGotyCandidate?: (game: UserGame) => Promise<void>;
  onOpenGameDetail?: (igdbId: number) => void;
}

export function Top3GotyModal({
  isOpen,
  onClose,
  year,
  userGames,
  onToggleGotyCandidate,
  onOpenGameDetail,
}: Top3GotyModalProps) {
  // Tous les jeux de l'année dans la ludothèque
  const yearGames = useMemo(() => {
    return (userGames || [])
      .filter((g) => g.releaseYear === year)
      .sort((a, b) => {
        // Favoriser ceux tagués GOTY, puis par note décroissante
        if (a.isGotyCandidate && !b.isGotyCandidate) return -1;
        if (!a.isGotyCandidate && b.isGotyCandidate) return 1;
        return (b.rating || 0) - (a.rating || 0);
      });
  }, [userGames, year]);

  const yearGamesMap = useMemo(() => {
    return new Map(yearGames.map((g) => [g.igdbId, g]));
  }, [yearGames]);

  // Lecture réactive depuis IndexedDB (table predictions)
  const predictions = useTgaPredictions(year);
  const savedPodiumEntry = useMemo(() => {
    return predictions?.find((p) => p.categorySlug === PERSONAL_GOTY_PODIUM_SLUG);
  }, [predictions]);

  // Podium [1er (0), 2ème (1), 3ème (2)] dérivé d'IndexedDB avec fallback intelligent (migration localStorage ou candidats GOTY)
  const podiumIds = useMemo<[number | null, number | null, number | null]>(() => {
    if (savedPodiumEntry?.podiumGameIds && savedPodiumEntry.podiumGameIds.length === 3) {
      return [
        savedPodiumEntry.podiumGameIds[0] ?? null,
        savedPodiumEntry.podiumGameIds[1] ?? null,
        savedPodiumEntry.podiumGameIds[2] ?? null,
      ];
    }

    try {
      const legacySaved = localStorage.getItem(`stagecleared_top3_goty_${year}`);
      if (legacySaved) {
        const parsed = JSON.parse(legacySaved) as (number | null)[];
        if (Array.isArray(parsed) && parsed.length === 3) {
          return [parsed[0] ?? null, parsed[1] ?? null, parsed[2] ?? null];
        }
      }
    } catch {
      // Ignorer
    }

    const candidates = yearGames.filter((g) => g.isGotyCandidate);
    const pool = candidates.length > 0 ? candidates : yearGames;
    return [
      pool[0]?.igdbId || null,
      pool[1]?.igdbId || null,
      pool[2]?.igdbId || null,
    ];
  }, [savedPodiumEntry, year, yearGames]);

  // Migration transparente one-shot de localStorage vers IndexedDB si une ancienne clé existe
  useEffect(() => {
    if (!isOpen || savedPodiumEntry?.podiumGameIds) return;
    try {
      const legacyKey = `stagecleared_top3_goty_${year}`;
      const legacySaved = localStorage.getItem(legacyKey);
      if (legacySaved) {
        const parsed = JSON.parse(legacySaved) as (number | null)[];
        if (Array.isArray(parsed) && parsed.length === 3) {
          const tuple: [number | null, number | null, number | null] = [
            parsed[0] ?? null,
            parsed[1] ?? null,
            parsed[2] ?? null,
          ];
          void saveTgaPrediction({
            categorySlug: PERSONAL_GOTY_PODIUM_SLUG,
            year,
            podiumGameIds: tuple,
            favoriteGameId: tuple[0] ?? undefined,
          }).then(() => {
            localStorage.removeItem(legacyKey);
          });
        }
      }
    } catch {
      // Ignorer
    }
  }, [isOpen, savedPodiumEntry, year]);

  // Persistance directe dans IndexedDB (incluse dans stagecleared-backup.json & Google Drive Sync)
  const persistPodiumIds = async (next: [number | null, number | null, number | null]) => {
    await saveTgaPrediction({
      categorySlug: PERSONAL_GOTY_PODIUM_SLUG,
      year,
      podiumGameIds: next,
      favoriteGameId: next[0] ?? undefined,
    });
  };

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<0 | 1 | 2 | null>(null);
  const podiumCardRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const game1 = podiumIds[0] ? yearGamesMap.get(podiumIds[0]) : null;
  const game2 = podiumIds[1] ? yearGamesMap.get(podiumIds[1]) : null;
  const game3 = podiumIds[2] ? yearGamesMap.get(podiumIds[2]) : null;

  // Jeux présents sur le podium (1, 2 ou 3)
  const activePodiumGames = [game1, game2, game3].filter(Boolean) as UserGame[];

  const handleAssignToSlot = (slotIndex: 0 | 1 | 2, igdbId: number) => {
    haptics.selection();
    const next: [number | null, number | null, number | null] = [...podiumIds];
    // Si le jeu est déjà ailleurs sur le podium, on inverse
    const existingIdx = next.indexOf(igdbId);
    if (existingIdx !== -1) {
      next[existingIdx] = next[slotIndex];
    }
    next[slotIndex] = igdbId;
    void persistPodiumIds(next);
  };

  const handleRemoveFromSlot = (slotIndex: 0 | 1 | 2) => {
    haptics.selection();
    const next: [number | null, number | null, number | null] = [...podiumIds];
    next[slotIndex] = null;
    void persistPodiumIds(next);
  };

  const handleSwapSlots = (from: 0 | 1 | 2, to: 0 | 1 | 2) => {
    haptics.selection();
    const next: [number | null, number | null, number | null] = [...podiumIds];
    const temp = next[from];
    next[from] = next[to];
    next[to] = temp;
    void persistPodiumIds(next);
  };

  const handleQuickAssign = (igdbId: number) => {
    haptics.selection();
    const emptyIndex = podiumIds.findIndex((id) => id === null);
    if (emptyIndex !== -1) {
      handleAssignToSlot(emptyIndex as 0 | 1 | 2, igdbId);
    } else {
      handleAssignToSlot(0, igdbId);
    }
  };

  // Gestion du Drag-and-Drop HTML5 infaillible (cross-browser)
  const handleSlotDragOver = (e: React.DragEvent, slotIdx: 0 | 1 | 2) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    if (dragOverSlot !== slotIdx) {
      setDragOverSlot(slotIdx);
    }
  };

  const handleSlotDragEnter = (e: React.DragEvent, slotIdx: 0 | 1 | 2) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverSlot(slotIdx);
  };

  const handleSlotDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setDragOverSlot(null);
  };

  const handleSlotDrop = (e: React.DragEvent, targetSlotIdx: 0 | 1 | 2) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverSlot(null);

    let payload: { type: string; id: number } | null = null;
    try {
      const rawJson = e.dataTransfer.getData('application/json');
      const rawText = e.dataTransfer.getData('text/plain');

      if (rawJson && rawJson.startsWith('{')) {
        payload = JSON.parse(rawJson);
      } else if (rawText && rawText.startsWith('{')) {
        payload = JSON.parse(rawText);
      } else if (rawText) {
        const idNum = parseInt(rawText, 10);
        if (!isNaN(idNum)) {
          payload = { type: 'library', id: idNum };
        }
      }
    } catch {
      // ignore
    }

    if (!payload) return;

    if (payload.type === 'slot') {
      const fromSlot = payload.id as 0 | 1 | 2;
      if (fromSlot !== targetSlotIdx) {
        handleSwapSlots(fromSlot, targetSlotIdx);
      }
    } else {
      handleAssignToSlot(targetSlotIdx, payload.id);
    }
  };

  const handleDownloadPng = async () => {
    if (!podiumCardRef.current) return;
    setIsExporting(true);
    try {
      const fileName = `stagecleared-goty-${year}`;
      const dataUrl = await captureElementToPng(podiumCardRef.current, {
        fileName,
        pixelRatio: 2,
      });
      downloadDataUrl(dataUrl, `${fileName}.png`);
      haptics.success();
      setFeedback('Image HD téléchargée avec succès !');
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      console.error('Erreur export podium:', err);
      haptics.warning();
      toast.error('Impossible de générer l’image HD');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyPng = async () => {
    if (!podiumCardRef.current) return;
    setIsExporting(true);
    try {
      const fileName = `stagecleared-goty-${year}`;
      const dataUrl = await captureElementToPng(podiumCardRef.current, { pixelRatio: 2 });
      const outcome = await shareOrCopyImage(
        dataUrl,
        fileName,
        `StageCleared • Top 3 GOTY ${year}`
      );
      if (outcome === 'cancelled') return;

      haptics.success();
      if (outcome === 'shared') {
        setFeedback('Visuel partagé !');
      } else if (outcome === 'copied') {
        setFeedback('Visuel copié dans le presse-papier !');
      } else {
        setFeedback('Téléchargé en PNG !');
      }
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      console.error('Erreur copie podium:', err);
      haptics.warning();
      toast.error('Impossible de partager l’image');
    } finally {
      setIsExporting(false);
    }
  };

  // Calcul du Delta Critique pour un jeu donné
  const getDeltaBadge = (game: UserGame | null | undefined) => {
    if (!game || game.rating === undefined || game.criticRating === undefined) return null;
    const delta = game.rating - game.criticRating;
    if (delta > 10) {
      return (
        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">
          +{delta} Coup de cœur
        </span>
      );
    }
    if (delta < -10) {
      return (
        <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px] font-bold">
          {delta} Sévère
        </span>
      );
    }
    return (
      <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-400 border border-sky-500/30 text-[10px] font-bold">
        ±{Math.abs(delta)} Aligné
      </span>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 overflow-hidden animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border rounded-t-3xl sm:rounded-3xl max-w-4xl w-full max-h-[92dvh] overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 shadow-2xl space-y-6 animate-in zoom-in-95 duration-200 text-foreground"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête de la modale */}
        <div className="flex items-start justify-between gap-2 border-b border-border pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-amber-500/20 text-amber-500 shrink-0">
                <Trophy className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-lg sm:text-xl font-bold flex flex-wrap items-center gap-2">
                  <span>Mon Palmarès GOTY {year}</span>
                  <Badge variant="outline" className="border-amber-500/40 text-amber-500 text-xs">
                    {activePodiumGames.length} sélectionné{activePodiumGames.length > 1 ? 's' : ''} (1 à 3)
                  </Badge>
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  <span className="sm:hidden">
                    Touchez les boutons #1, #2 ou #3 de vos jeux ci-dessous pour composer votre podium.
                  </span>
                  <span className="hidden sm:inline">
                    Glissez-déposez ou cliquez sur vos jeux favoris pour composer votre carte d'export personnalisée.
                  </span>
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted-foreground hover:text-foreground text-sm p-2 rounded-full border border-border/60 bg-muted/60 hover:bg-muted transition-all shrink-0"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section 1 : Configuration du Podium (1 à 3 Marches avec Drag-and-Drop Desktop / Boutons Tactiles Mobile) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span className="sm:hidden">Marches du Podium</span>
              <span className="hidden sm:inline">Marches du Podium (Glissez-déposez les jeux)</span>
            </span>
            <span className="text-[11px] text-muted-foreground">
              {activePodiumGames.length === 0
                ? 'Sélectionnez au moins 1 jeu'
                : activePodiumGames.length === 1
                ? 'Mode Solo (1 seul jeu exporté)'
                : activePodiumGames.length === 2
                ? 'Mode Duo (Top 2 exporté)'
                : 'Mode Podium (Top 3 complet)'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Marche 1 : 🥇 GOTY SUPRÊME */}
            <div
              onDragOver={(e) => handleSlotDragOver(e, 0)}
              onDragEnter={(e) => handleSlotDragEnter(e, 0)}
              onDragLeave={handleSlotDragLeave}
              onDrop={(e) => handleSlotDrop(e, 0)}
              draggable={!!game1}
              onDragStart={(e) => {
                e.stopPropagation();
                e.dataTransfer.setData('application/json', JSON.stringify({ type: 'slot', id: 0 }));
                e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'slot', id: 0 }));
                e.dataTransfer.effectAllowed = 'all';
              }}
              className={`relative rounded-2xl border-2 p-3.5 flex flex-col justify-between transition-all cursor-grab active:cursor-grabbing ${
                dragOverSlot === 0
                  ? 'border-amber-400 bg-amber-500/20 scale-[1.02] ring-2 ring-amber-400/50'
                  : 'border-amber-500/60 bg-linear-to-b from-amber-500/10 to-amber-500/5 shadow-lg shadow-amber-500/5'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="px-2 py-0.5 rounded-md bg-amber-500 text-neutral-950 font-black text-[10px] uppercase flex items-center gap-1 shadow-xs">
                  <Crown className="w-3 h-3 fill-neutral-950" />
                  1er • GOTY Suprême
                </span>
                <div className="flex items-center gap-1">
                  {game1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveFromSlot(0)}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center text-muted-foreground hover:text-destructive p-1 rounded-lg hover:bg-muted"
                      title="Retirer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <GripVertical className="hidden sm:block w-3.5 h-3.5 text-amber-500/60" />
                </div>
              </div>

              {game1 ? (
                <div className="flex gap-3 items-center">
                  <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 bg-muted border border-border shadow-md">
                    <img src={game1.coverUrl} alt={game1.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-foreground line-clamp-2" title={game1.title}>
                      {game1.title}
                    </h4>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="px-1.5 py-0.2 rounded bg-amber-500 text-neutral-950 text-[10px] font-black">
                        ★ {game1.rating}/100
                      </span>
                      {getDeltaBadge(game1)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-20 rounded-xl border-2 border-dashed border-amber-500/30 flex flex-col items-center justify-center text-center p-2 text-muted-foreground text-xs">
                  <Plus className="w-4 h-4 text-amber-500 mb-0.5" />
                  <span className="sm:hidden">Emplacement #1</span>
                  <span className="hidden sm:inline">Glissez un jeu ici (#1)</span>
                </div>
              )}

              <div className="mt-2.5 pt-2 border-t border-amber-500/20 flex items-center justify-between text-[11px]">
                <span className="text-amber-500/80 font-semibold">Titre Suprême</span>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleSwapSlots(0, 1)}
                    className="h-8 sm:h-6 px-2 sm:px-1.5 text-xs sm:text-[10px] text-muted-foreground hover:text-foreground"
                    title="Échanger avec le 2ème"
                  >
                    <ArrowUpDown className="w-3 h-3 mr-1" /> #2
                  </Button>
                </div>
              </div>
            </div>

            {/* Marche 2 : 🥈 DAUPHIN */}
            <div
              onDragOver={(e) => handleSlotDragOver(e, 1)}
              onDragEnter={(e) => handleSlotDragEnter(e, 1)}
              onDragLeave={handleSlotDragLeave}
              onDrop={(e) => handleSlotDrop(e, 1)}
              draggable={!!game2}
              onDragStart={(e) => {
                e.stopPropagation();
                e.dataTransfer.setData('application/json', JSON.stringify({ type: 'slot', id: 1 }));
                e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'slot', id: 1 }));
                e.dataTransfer.effectAllowed = 'all';
              }}
              className={`relative rounded-2xl border p-3.5 flex flex-col justify-between transition-all cursor-grab active:cursor-grabbing ${
                dragOverSlot === 1
                  ? 'border-slate-300 bg-slate-500/20 scale-[1.02] ring-2 ring-slate-300/50'
                  : 'border-slate-500/40 bg-linear-to-b from-slate-500/10 to-neutral-900/40'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="px-2 py-0.5 rounded-md bg-white text-neutral-950 font-black text-[10px] uppercase flex items-center gap-1 shadow-xs border border-white/80">
                  <Medal className="w-3 h-3 text-neutral-800" />
                  2ème • Dauphin
                </span>
                <div className="flex items-center gap-1">
                  {game2 && (
                    <button
                      onClick={() => handleRemoveFromSlot(1)}
                      className="text-muted-foreground hover:text-destructive p-1 rounded hover:bg-muted"
                      title="Retirer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <GripVertical className="w-3.5 h-3.5 text-neutral-500" />
                </div>
              </div>

              {game2 ? (
                <div className="flex gap-3 items-center">
                  <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 bg-muted border border-slate-400/50 shadow-md">
                    <img src={game2.coverUrl} alt={game2.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-foreground line-clamp-2" title={game2.title}>
                      {game2.title}
                    </h4>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="px-1.5 py-0.2 rounded bg-white text-neutral-950 text-[10px] font-black">
                        ★ {game2.rating}/100
                      </span>
                      {getDeltaBadge(game2)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-20 rounded-xl border-2 border-dashed border-neutral-700 flex flex-col items-center justify-center text-center p-2 text-muted-foreground text-xs">
                  <Plus className="w-4 h-4 text-neutral-400 mb-0.5" />
                  <span className="sm:hidden">Emplacement #2</span>
                  <span className="hidden sm:inline">Glissez un jeu ici (#2)</span>
                </div>
              )}

              <div className="mt-2.5 pt-2 border-t border-border flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground font-semibold">Deuxième Place</span>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleSwapSlots(1, 0)}
                    className="h-8 sm:h-6 px-2 sm:px-1.5 text-xs sm:text-[10px] text-muted-foreground hover:text-foreground"
                    title="Promouvoir en 1er"
                  >
                    <ArrowUpDown className="w-3 h-3 mr-1" /> #1
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleSwapSlots(1, 2)}
                    className="h-8 sm:h-6 px-2 sm:px-1.5 text-xs sm:text-[10px] text-muted-foreground hover:text-foreground"
                    title="Rétrograder en 3ème"
                  >
                    <ArrowUpDown className="w-3 h-3 mr-1" /> #3
                  </Button>
                </div>
              </div>
            </div>

            {/* Marche 3 : 🥉 TROISIÈME PLACE */}
            <div
              onDragOver={(e) => handleSlotDragOver(e, 2)}
              onDragEnter={(e) => handleSlotDragEnter(e, 2)}
              onDragLeave={handleSlotDragLeave}
              onDrop={(e) => handleSlotDrop(e, 2)}
              draggable={!!game3}
              onDragStart={(e) => {
                e.stopPropagation();
                e.dataTransfer.setData('application/json', JSON.stringify({ type: 'slot', id: 2 }));
                e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'slot', id: 2 }));
                e.dataTransfer.effectAllowed = 'all';
              }}
              className={`relative rounded-2xl border p-3.5 flex flex-col justify-between transition-all cursor-grab active:cursor-grabbing ${
                dragOverSlot === 2
                  ? 'border-amber-600 bg-amber-800/20 scale-[1.02] ring-2 ring-amber-600/50'
                  : 'border-amber-700/40 bg-linear-to-b from-amber-800/10 to-neutral-900/40'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="px-2 py-0.5 rounded-md bg-amber-700 text-amber-50 font-bold text-[10px] uppercase flex items-center gap-1 shadow-xs border border-amber-600/70">
                  <Medal className="w-3 h-3 text-amber-100" />
                  3ème Place
                </span>
                <div className="flex items-center gap-1">
                  {game3 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveFromSlot(2)}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center text-muted-foreground hover:text-destructive p-1 rounded-lg hover:bg-muted"
                      title="Retirer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <GripVertical className="hidden sm:block w-3.5 h-3.5 text-amber-700/70" />
                </div>
              </div>

              {game3 ? (
                <div className="flex gap-3 items-center">
                  <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 bg-muted border border-amber-600/40 shadow-md">
                    <img src={game3.coverUrl} alt={game3.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-foreground line-clamp-2" title={game3.title}>
                      {game3.title}
                    </h4>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="px-1.5 py-0.2 rounded bg-amber-700 text-amber-50 text-[10px] font-black">
                        ★ {game3.rating}/100
                      </span>
                      {getDeltaBadge(game3)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-20 rounded-xl border-2 border-dashed border-amber-500/30 flex flex-col items-center justify-center text-center p-2 text-muted-foreground text-xs">
                  <Plus className="w-4 h-4 text-amber-500 mb-0.5" />
                  <span className="sm:hidden">Emplacement #3</span>
                  <span className="hidden sm:inline">Glissez un jeu ici (#3)</span>
                </div>
              )}

              <div className="mt-2.5 pt-2 border-t border-border flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground font-semibold">Troisième Place</span>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleSwapSlots(2, 1)}
                    className="h-8 sm:h-6 px-2 sm:px-1.5 text-xs sm:text-[10px] text-muted-foreground hover:text-foreground"
                    title="Promouvoir en 2ème"
                  >
                    <ArrowUpDown className="w-3 h-3 mr-1" /> #2
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2 : Bassin des jeux de l'année dans ma ludothèque */}
        <div className="space-y-3 pt-2 border-t border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Gamepad2 className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-foreground">
                Vos Jeux {year} dans votre Ludothèque
              </h3>
              <Badge variant="outline" className="text-xs border-border">
                {yearGames.length}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              <span className="sm:hidden">Touchez #1, #2 ou #3</span>
              <span className="hidden sm:inline">Glissez directement une jaquette sur une marche ou cliquez sur #1, #2, #3</span>
            </p>
          </div>

          {yearGames.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 sm:max-h-60 sm:overflow-y-auto sm:pr-1 no-scrollbar">
              {yearGames.map((game) => {
                const isSelectedInPodium = podiumIds.includes(game.igdbId);
                const podiumRank = podiumIds.indexOf(game.igdbId); // 0, 1, 2

                return (
                  <div
                    key={game.igdbId}
                    draggable={true}
                    onDragStart={(e) => {
                      e.stopPropagation();
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'library', id: game.igdbId }));
                      e.dataTransfer.setData('text/plain', String(game.igdbId));
                      e.dataTransfer.effectAllowed = 'all';
                    }}
                    className={`relative p-2 rounded-xl border transition-all flex flex-col justify-between cursor-grab active:cursor-grabbing select-none ${
                      isSelectedInPodium
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-border bg-card/60 hover:border-amber-500/50'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div
                        className="relative aspect-[3/4] w-full rounded-lg overflow-hidden bg-muted cursor-pointer group"
                        onClick={() => {
                          if (!isSelectedInPodium) {
                            handleQuickAssign(game.igdbId);
                          }
                        }}
                        title={
                          isSelectedInPodium
                            ? `Sur le podium (#${podiumRank + 1})`
                            : 'Cliquez pour placer sur le podium'
                        }
                      >
                        <img
                          src={game.coverUrl}
                          alt={game.title}
                          className="w-full h-full object-cover pointer-events-none group-hover:scale-105 transition-transform duration-200"
                        />

                        {/* Badge de position podium */}
                        {isSelectedInPodium && (
                          <div className="absolute top-1 left-1">
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-neutral-950 font-black text-[9px] shadow-sm">
                              #{podiumRank + 1}
                            </span>
                          </div>
                        )}

                        {/* Étoile Candidat GOTY */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleGotyCandidate?.(game);
                          }}
                          className={`absolute top-1 right-1 min-w-[28px] min-h-[28px] flex items-center justify-center p-1.5 rounded-lg backdrop-blur-xs transition-all ${
                            game.isGotyCandidate
                              ? 'bg-amber-500 text-neutral-950'
                              : 'bg-black/60 text-white/70 hover:text-white'
                          }`}
                          title={game.isGotyCandidate ? 'Retirer des candidats GOTY' : 'Marquer comme candidat GOTY'}
                        >
                          <Star className="w-3 h-3 fill-current" />
                        </button>
                      </div>

                      <h4
                        className="text-xs font-bold line-clamp-1 cursor-pointer hover:text-amber-500"
                        title={game.title}
                        onClick={() => onOpenGameDetail?.(game.igdbId)}
                      >
                        {game.title}
                      </h4>
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span className="font-semibold text-foreground">★ {game.rating}/100</span>
                        {game.isGotyCandidate && (
                          <span className="text-[9px] text-amber-500 font-bold">Candidat</span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 pt-1.5 border-t border-border flex items-center gap-1">
                      {isSelectedInPodium ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRemoveFromSlot(podiumRank as 0 | 1 | 2)}
                          className="h-8 sm:h-6 w-full text-xs sm:text-[10px] text-destructive hover:bg-destructive/10"
                        >
                          Retirer
                        </Button>
                      ) : (
                        <div className="grid grid-cols-3 gap-1 sm:gap-0.5 w-full">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleAssignToSlot(0, game.igdbId)}
                            className="h-8 sm:h-6 p-0 text-xs sm:text-[10px] font-bold text-amber-500 hover:bg-amber-500/20"
                            title="Placer 1er"
                          >
                            #1
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleAssignToSlot(1, game.igdbId)}
                            className="h-8 sm:h-6 p-0 text-xs sm:text-[10px] font-bold text-amber-500 hover:bg-amber-500/20"
                            title="Placer 2ème"
                          >
                            #2
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleAssignToSlot(2, game.igdbId)}
                            className="h-8 sm:h-6 p-0 text-xs sm:text-[10px] font-bold text-amber-500 hover:bg-amber-500/20"
                            title="Placer 3ème"
                          >
                            #3
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-6 rounded-2xl border border-dashed border-border text-center space-y-2">
              <Gamepad2 className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
              <p className="text-xs font-semibold text-foreground">
                Aucun jeu sorti en {year} dans votre ludothèque locale.
              </p>
              <p className="text-[11px] text-muted-foreground max-w-md mx-auto">
                Ajoutez des jeux de {year} depuis l'onglet Recherche pour composer votre podium et exporter votre carte personnalisée.
              </p>
            </div>
          )}
        </div>

        {/* Section 3 : Actions d'Export & Feedback */}
        <div className="pt-2 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-muted-foreground">
            {feedback ? (
              <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" /> {feedback}
              </span>
            ) : (
              <span>Carte sociale générée à 100% côté client (1 à 3 jeux).</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopyPng}
              disabled={isExporting || activePodiumGames.length === 0}
              className="flex-1 sm:flex-initial h-9 rounded-xl border-border text-xs"
            >
              {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Share2 className="w-3.5 h-3.5 mr-1.5" />}
              Copier l'image
            </Button>
            <Button
              size="sm"
              onClick={handleDownloadPng}
              disabled={isExporting || activePodiumGames.length === 0}
              className="flex-1 sm:flex-initial h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs shadow-md shadow-amber-500/20"
            >
              {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Download className="w-3.5 h-3.5 mr-1.5" />}
              Télécharger PNG HD
            </Button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* CARTE SOCIALE HD CAPTURÉE (Disposition Dynamique Adaptative : 1, 2 ou 3 jeux) */}
        {/* ========================================================================= */}
        <div className="fixed left-[-9999px] top-[-9999px] pointer-events-none" aria-hidden="true">
          <div
            ref={podiumCardRef}
            className="w-[1080px] p-10 bg-linear-to-b from-[#0e1017] via-[#090a0e] to-[#040507] text-white flex flex-col justify-between rounded-3xl border-2 border-amber-500/40 shadow-2xl relative overflow-hidden font-sans"
            style={{ width: '1080px', minHeight: '620px' }}
          >
            {/* Lueur dorée d'ambiance en arrière-plan */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-amber-500/10 blur-[120px] rounded-full pointer-events-none" />

            {/* Header de la carte */}
            <div className="relative z-10 flex items-center justify-between border-b border-white/10 pb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500 flex items-center justify-center text-neutral-950 font-black shadow-lg shadow-amber-500/30">
                  <Trophy className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-2xl font-black uppercase tracking-tight text-white flex items-center gap-2">
                    <span>
                      {activePodiumGames.length === 1
                        ? `Mon Jeu de l'Année ${year}`
                        : activePodiumGames.length === 2
                        ? `Mon Top 2 GOTY ${year}`
                        : `Mon Podium GOTY ${year}`}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/40 text-xs font-bold">
                      {year}
                    </span>
                  </h1>
                  <p className="text-xs text-neutral-400 font-medium">
                    {activePodiumGames.length === 1
                      ? "Mon Sacre Suprême • Bilan Ludique Personnel"
                      : activePodiumGames.length === 2
                      ? "Mes 2 Meilleurs Jeux Vidéo de l'Année • Bilan Ludique Personnel"
                      : "Mes 3 Meilleurs Jeux Vidéo de l'Année • Bilan Ludique Personnel"}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[11px] font-black uppercase tracking-widest text-amber-400 block">
                  StageCleared.com
                </span>
                <span className="text-[10px] text-neutral-400 font-mono">
                  100% Local-First Gaming
                </span>
              </div>
            </div>

            {/* Disposition Dynamique selon le nombre de jeux (1, 2 ou 3) */}
            {/* CAS 1 : UN SEUL JEU (Hero Ultime Centré) */}
            {activePodiumGames.length === 1 && (
              <div className="relative z-10 flex flex-col items-center justify-center my-8">
                {(() => {
                  const heroGame = game1 || game2 || game3 || activePodiumGames[0];
                  return (
                    <div className="w-[420px] p-6 rounded-3xl bg-linear-to-b from-amber-500/20 via-neutral-900/95 to-neutral-900/95 border-2 border-amber-500 shadow-2xl shadow-amber-500/20 flex flex-col items-center text-center space-y-4">
                      <div className="px-4 py-1.5 rounded-full bg-amber-500 text-neutral-950 text-sm font-black uppercase flex items-center gap-2 shadow-md shadow-amber-500/40">
                        <Crown className="w-4 h-4 fill-neutral-950" /> GOTY ULTIME {year}
                      </div>

                      <div className="relative aspect-[3/4] w-56 rounded-2xl overflow-hidden shadow-2xl border-2 border-amber-500/60 bg-neutral-800">
                        <img
                          src={heroGame.coverUrl}
                          alt={heroGame.title}
                          className="w-full h-full object-cover"
                          crossOrigin="anonymous"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-3 bg-linear-to-t from-black/90 to-transparent">
                          <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                            👑 Mon Chef-d'Œuvre {year}
                          </span>
                        </div>
                      </div>

                      <div className="w-full space-y-2">
                        <h3 className="text-xl font-black text-white line-clamp-2">
                          {heroGame.title}
                        </h3>
                        <div className="flex items-center justify-center gap-3 pt-1">
                          <span className="px-3 py-1 rounded-xl bg-amber-500 text-neutral-950 text-sm font-black shadow-xs">
                            ★ {heroGame.rating}/100
                          </span>
                          {getDeltaBadge(heroGame)}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* CAS 2 : DEUX JEUX (Duo 1er & 2ème) */}
            {activePodiumGames.length === 2 && (
              <div className="relative z-10 grid grid-cols-2 gap-8 my-8 max-w-3xl mx-auto items-end w-full">
                {/* 1er (Gauche) */}
                {(() => {
                  const firstGame = game1 || activePodiumGames[0];
                  return (
                    <div className="p-6 rounded-2xl bg-linear-to-b from-amber-500/20 via-neutral-900/95 to-neutral-900/95 border-2 border-amber-500 shadow-2xl shadow-amber-500/20 flex flex-col items-center text-center space-y-3">
                      <div className="px-3.5 py-1 rounded-full bg-amber-500 text-neutral-950 text-xs font-black uppercase flex items-center gap-1.5 shadow-md shadow-amber-500/40">
                        <Crown className="w-4 h-4 fill-neutral-950" /> 1er • GOTY {year}
                      </div>

                      <div className="relative aspect-[3/4] w-48 rounded-xl overflow-hidden shadow-2xl border-2 border-amber-500/60 bg-neutral-800">
                        <img
                          src={firstGame.coverUrl}
                          alt={firstGame.title}
                          className="w-full h-full object-cover"
                          crossOrigin="anonymous"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-2 bg-linear-to-t from-black/80 to-transparent">
                          <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                            👑 Mon Chef-d'Œuvre
                          </span>
                        </div>
                      </div>

                      <div className="w-full space-y-1">
                        <h3 className="text-base font-black text-white line-clamp-2 h-12 flex items-center justify-center">
                          {firstGame.title}
                        </h3>
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <span className="px-2.5 py-0.5 rounded bg-amber-500 text-neutral-950 text-xs font-black">
                            ★ {firstGame.rating}/100
                          </span>
                          {getDeltaBadge(firstGame)}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* 2ème (Droite) */}
                {(() => {
                  const secondGame = game2 || activePodiumGames[1];
                  return (
                    <div className="p-5 rounded-2xl bg-linear-to-b from-slate-500/10 via-neutral-900/95 to-neutral-900/95 border border-slate-600/40 shadow-xl flex flex-col items-center text-center space-y-3">
                      <div className="px-3 py-1 rounded-full bg-white text-neutral-950 text-xs font-black uppercase flex items-center gap-1 shadow-md shadow-white/20 border border-white/80">
                        <Medal className="w-3.5 h-3.5 text-neutral-800" /> 2ème Place • Dauphin
                      </div>

                      <div className="relative aspect-[3/4] w-44 rounded-xl overflow-hidden shadow-2xl border border-white/40 bg-neutral-800">
                        <img
                          src={secondGame.coverUrl}
                          alt={secondGame.title}
                          className="w-full h-full object-cover"
                          crossOrigin="anonymous"
                        />
                      </div>

                      <div className="w-full space-y-1">
                        <h3 className="text-sm font-bold text-white line-clamp-2 h-12 flex items-center justify-center">
                          {secondGame.title}
                        </h3>
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <span className="px-2 py-0.5 rounded bg-white text-neutral-950 text-xs font-black shadow-xs">
                            ★ {secondGame.rating}/100
                          </span>
                          {getDeltaBadge(secondGame)}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* CAS 3 : TROIS JEUX (Podium Complet 3 Marches) */}
            {activePodiumGames.length >= 3 && (
              <div className="relative z-10 grid grid-cols-3 gap-6 my-8 items-end">
                {/* Marche 2 : 🥈 Dauphin (Gauche - Blanc Éclatant) */}
                <div className="flex flex-col items-center">
                  <div className="w-full p-4 rounded-2xl bg-linear-to-b from-slate-500/10 via-neutral-900/95 to-neutral-900/95 border border-slate-600/40 shadow-xl flex flex-col items-center text-center space-y-3">
                    <div className="px-2.5 py-0.5 rounded-full bg-white text-neutral-950 text-xs font-black uppercase flex items-center gap-1 shadow-md shadow-white/20 border border-white/80">
                      <Medal className="w-3.5 h-3.5 text-neutral-800" /> 2ème Place
                    </div>

                    <div className="relative aspect-[3/4] w-36 rounded-xl overflow-hidden shadow-2xl border border-white/40 bg-neutral-800">
                      {game2 && (
                        <img
                          src={game2.coverUrl}
                          alt={game2.title}
                          className="w-full h-full object-cover"
                          crossOrigin="anonymous"
                        />
                      )}
                    </div>

                    <div className="w-full space-y-1">
                      <h3 className="text-sm font-bold text-white line-clamp-2 h-10 flex items-center justify-center">
                        {game2?.title || '—'}
                      </h3>
                      {game2 && (
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <span className="px-2 py-0.5 rounded bg-white text-neutral-950 text-xs font-black shadow-xs">
                            ★ {game2.rating}/100
                          </span>
                          {getDeltaBadge(game2)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Marche 1 : 🥇 GOTY ULTIME (Centre - Élevé, Doré) */}
                <div className="flex flex-col items-center -translate-y-4">
                  <div className="w-full p-5 rounded-2xl bg-linear-to-b from-amber-500/20 via-neutral-900/95 to-neutral-900/95 border-2 border-amber-500 shadow-2xl shadow-amber-500/20 flex flex-col items-center text-center space-y-3">
                    <div className="px-3 py-1 rounded-full bg-amber-500 text-neutral-950 text-xs font-black uppercase flex items-center gap-1.5 shadow-md shadow-amber-500/40">
                      <Crown className="w-4 h-4 fill-neutral-950" /> GOTY {year}
                    </div>

                    <div className="relative aspect-[3/4] w-44 rounded-xl overflow-hidden shadow-2xl border-2 border-amber-500/60 bg-neutral-800">
                      {game1 && (
                        <img
                          src={game1.coverUrl}
                          alt={game1.title}
                          className="w-full h-full object-cover"
                          crossOrigin="anonymous"
                        />
                      )}
                      <div className="absolute inset-x-0 bottom-0 p-2 bg-linear-to-t from-black/80 to-transparent">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                          👑 Mon Chef-d'Œuvre
                        </span>
                      </div>
                    </div>

                    <div className="w-full space-y-1">
                      <h3 className="text-base font-black text-white line-clamp-2 h-12 flex items-center justify-center">
                        {game1?.title || '—'}
                      </h3>
                      {game1 && (
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <span className="px-2.5 py-0.5 rounded bg-amber-500 text-neutral-950 text-xs font-black shadow-xs">
                            ★ {game1.rating}/100
                          </span>
                          {getDeltaBadge(game1)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Marche 3 : 🥉 Troisième (Droite - Bronze) */}
                <div className="flex flex-col items-center">
                  <div className="w-full p-4 rounded-2xl bg-linear-to-b from-amber-800/10 via-neutral-900/95 to-neutral-900/95 border border-amber-700/40 shadow-xl flex flex-col items-center text-center space-y-3">
                    <div className="px-2.5 py-0.5 rounded-full bg-linear-to-r from-amber-700 via-amber-600 to-amber-800 text-amber-50 text-xs font-black uppercase flex items-center gap-1 shadow-md shadow-amber-900/20 border border-amber-600/70">
                      <Medal className="w-3.5 h-3.5 text-amber-100" /> 3ème Place
                    </div>

                    <div className="relative aspect-[3/4] w-36 rounded-xl overflow-hidden shadow-2xl border border-amber-600/40 bg-neutral-800">
                      {game3 && (
                        <img
                          src={game3.coverUrl}
                          alt={game3.title}
                          className="w-full h-full object-cover"
                          crossOrigin="anonymous"
                        />
                      )}
                    </div>

                    <div className="w-full space-y-1">
                      <h3 className="text-sm font-bold text-white line-clamp-2 h-10 flex items-center justify-center">
                        {game3?.title || '—'}
                      </h3>
                      {game3 && (
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <span className="px-2 py-0.5 rounded bg-amber-700 text-amber-50 text-xs font-black shadow-xs">
                            ★ {game3.rating}/100
                          </span>
                          {getDeltaBadge(game3)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Footer filigrane de la carte */}
            <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-neutral-400">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>#TheGameAwards • Mon Palmarès Personnalisé {year}</span>
              </div>
              <div className="flex items-center gap-3">
                <span>Généré sur StageCleared.com</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

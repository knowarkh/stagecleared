import { useState, useMemo, useRef } from 'react';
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
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { UserGame } from '@/types/game';
import type { CategoryItem } from '@/data/tga';
import { useTgaPredictions } from '@/db/hooks';
import { saveTgaPrediction } from '@/db/operations';
import { captureElementToPng, downloadDataUrl, shareOrCopyImage } from '@/lib/export-image';
import { CORE_RECURRING_TGA_CATEGORIES, getLocalizedCategory } from '@/lib/tga-constants';
import { useTranslation } from '@/lib/i18n';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';

export const PERSONAL_GOTY_PODIUM_SLUG = 'personal-goty-podium';

export interface UnifiedPretenderMeta {
  igdbId: number;
  title: string;
  coverUrl: string;
  releaseYear?: number;
}

export interface TgaShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  year: number;
  userGames: UserGame[];
  candidatePool?: UnifiedPretenderMeta[];
  officialCategories?: CategoryItem[];
  initialTab?: 'goty' | 'predictions';
  onToggleGotyCandidate?: (game: UserGame) => Promise<void>;
  onOpenGameDetail?: (igdbId: number) => void;
}

export function TgaShareModal({
  isOpen,
  onClose,
  year,
  userGames,
  candidatePool,
  officialCategories,
  initialTab = 'predictions',
  onToggleGotyCandidate,
  onOpenGameDetail,
}: TgaShareModalProps) {
  const { resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';

  // Navigation interne du hub de partage (Onglet Top 3 GOTY vs Onglet Grille de Pronostics)
  const [userSelectedTab, setUserSelectedTab] = useState<'goty' | 'predictions' | null>(null);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    setUserSelectedTab(null);
  }

  const activeTab = userSelectedTab ?? initialTab;
  const setActiveTab = (tab: 'goty' | 'predictions') => setUserSelectedTab(tab);

  // Tous les jeux de l'année dans la ludothèque
  const yearGames = useMemo(() => {
    return (userGames || [])
      .filter((g) => g.releaseYear === year && g.status !== 'wishlist')
      .sort((a, b) => {
        // Favoriser ceux tagués GOTY, puis par note décroissante
        if (a.isGotyCandidate && !b.isGotyCandidate) return -1;
        if (!a.isGotyCandidate && b.isGotyCandidate) return 1;
        return (b.rating || 0) - (a.rating || 0);
      });
  }, [userGames, year]);

  const userGamesMap = useMemo(() => {
    return new Map((userGames || []).map((g) => [g.igdbId, g]));
  }, [userGames]);

  // Table de recherche rapide des candidats (ludothèque + prétendants + nominés officiels)
  const candidatePoolMap = useMemo(() => {
    return new Map(candidatePool?.map((g) => [g.igdbId, g]) || []);
  }, [candidatePool]);

  const officialNomineesMap = useMemo(() => {
    const map = new Map<number, { title: string; coverUrl: string }>();
    for (const cat of officialCategories || []) {
      for (const nom of cat.nominees) {
        if (!map.has(nom.igdbId)) {
          map.set(nom.igdbId, { title: nom.title, coverUrl: nom.coverUrl });
        }
      }
    }
    return map;
  }, [officialCategories]);

  // Récupération sécurisée du titre et de la jaquette pour n'importe quel jeu voté
  const getGameMeta = (igdbId?: number) => {
    if (!igdbId) return null;
    const fromLib = userGamesMap.get(igdbId);
    if (fromLib) {
      return { title: fromLib.title, coverUrl: fromLib.coverUrl, rating: fromLib.rating };
    }
    const fromPool = candidatePoolMap.get(igdbId);
    if (fromPool) {
      return { title: fromPool.title, coverUrl: fromPool.coverUrl, rating: undefined };
    }
    const fromOfficial = officialNomineesMap.get(igdbId);
    if (fromOfficial) {
      return { title: fromOfficial.title, coverUrl: fromOfficial.coverUrl, rating: undefined };
    }
    return null;
  };

  // Lecture réactive depuis IndexedDB (table predictions)
  const predictions = useTgaPredictions(year);
  const predictionsMap = useMemo(() => {
    return new Map(predictions?.map((p) => [p.categorySlug, p]));
  }, [predictions]);

  // Catégories actives : officielles si publiées, sinon les 8 catégories récurrentes
  const activePredictionCategories = useMemo(() => {
    if (officialCategories && officialCategories.length > 0) {
      return officialCategories.map((c) => ({
        slug: c.slug,
        name: c.name,
        description: c.description,
      }));
    }
    return CORE_RECURRING_TGA_CATEGORIES;
  }, [officialCategories]);

  // Décompte des catégories votées sur l'ensemble des catégories actives
  const votedCategoriesCount = useMemo(() => {
    if (!predictionsMap) return 0;
    let count = 0;
    for (const cat of activePredictionCategories) {
      const pred = predictionsMap.get(cat.slug);
      if (pred && (pred.predictedGameId || pred.favoriteGameId)) {
        count++;
      }
    }
    return count;
  }, [predictionsMap, activePredictionCategories]);

  // Catégories affichées et exportées : toutes les catégories votées si grille officielle complète, sinon les 8 phares
  const previewCategories = useMemo(() => {
    if (officialCategories && officialCategories.length > 0) {
      const votedOnly = activePredictionCategories.filter((cat) => {
        const pred = predictionsMap.get(cat.slug);
        return Boolean(pred && (pred.predictedGameId || pred.favoriteGameId));
      });
      if (votedOnly.length > 0) return votedOnly;
      return activePredictionCategories.slice(0, 8);
    }
    return CORE_RECURRING_TGA_CATEGORIES;
  }, [officialCategories, activePredictionCategories, predictionsMap]);

  const savedPodiumEntry = useMemo(() => {
    return predictions?.find((p) => p.categorySlug === PERSONAL_GOTY_PODIUM_SLUG);
  }, [predictions]);

  // Podium [1er (0), 2ème (1), 3ème (2)] dérivé d'IndexedDB avec fallback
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

  // Persistance du podium dans IndexedDB
  const persistPodiumIds = async (nextIds: [number | null, number | null, number | null]) => {
    try {
      await saveTgaPrediction({
        categorySlug: PERSONAL_GOTY_PODIUM_SLUG,
        year,
        podiumGameIds: nextIds,
      });
      try {
        localStorage.removeItem(`stagecleared_top3_goty_${year}`);
      } catch {
        // Ignorer
      }
    } catch (err) {
      console.error('Erreur sauvegarde podium:', err);
    }
  };

  // État de survol pour Drag-and-Drop
  const [dragOverSlot, setDragOverSlot] = useState<0 | 1 | 2 | null>(null);

  // État d'exportation pour le Top 3 GOTY
  const [isExportingGoty, setIsExportingGoty] = useState(false);
  const [gotyFeedback, setGotyFeedback] = useState<string | null>(null);
  const podiumCardRef = useRef<HTMLDivElement>(null);

  // État d'exportation pour la Grille des Pronostics
  const [isExportingPredictions, setIsExportingPredictions] = useState(false);
  const [predictionsFeedback, setPredictionsFeedback] = useState<string | null>(null);
  const predictionsCardRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const game1 = podiumIds[0] ? userGamesMap.get(podiumIds[0]) : null;
  const game2 = podiumIds[1] ? userGamesMap.get(podiumIds[1]) : null;
  const game3 = podiumIds[2] ? userGamesMap.get(podiumIds[2]) : null;
  const activePodiumGames = [game1, game2, game3].filter(Boolean) as UserGame[];

  const handleAssignToSlot = (slotIndex: 0 | 1 | 2, igdbId: number) => {
    haptics.selection();
    const next: [number | null, number | null, number | null] = [...podiumIds];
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

  // Drag and drop HTML5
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

  // ==========================================
  // EXPORTS TOP 3 GOTY
  // ==========================================
  const handleDownloadGotyPng = async () => {
    if (!podiumCardRef.current) return;
    setIsExportingGoty(true);
    try {
      const fileName = `stagecleared-goty-${year}`;
      const dataUrl = await captureElementToPng(podiumCardRef.current, {
        fileName,
        pixelRatio: 2,
      });
      downloadDataUrl(dataUrl, `${fileName}.png`);
      haptics.success();
      setGotyFeedback(isEn ? 'HD image downloaded!' : 'Image HD téléchargée avec succès !');
      setTimeout(() => setGotyFeedback(null), 3000);
    } catch (err) {
      console.error('Erreur export podium:', err);
      haptics.warning();
      toast.error(isEn ? 'Unable to export image' : 'Impossible de générer l’image HD');
    } finally {
      setIsExportingGoty(false);
    }
  };

  const handleCopyGotyPng = async () => {
    if (!podiumCardRef.current) return;
    setIsExportingGoty(true);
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
        setGotyFeedback(isEn ? 'Shared!' : 'Visuel partagé !');
      } else if (outcome === 'copied') {
        setGotyFeedback(isEn ? 'Copied to clipboard!' : 'Visuel copié dans le presse-papier !');
      } else {
        setGotyFeedback(isEn ? 'Downloaded as PNG!' : 'Téléchargé en PNG !');
      }
      setTimeout(() => setGotyFeedback(null), 3000);
    } catch (err) {
      console.error('Erreur copie podium:', err);
      haptics.warning();
      toast.error(isEn ? 'Unable to share image' : 'Impossible de partager l’image');
    } finally {
      setIsExportingGoty(false);
    }
  };

  // ==========================================
  // EXPORTS GRILLE DE PRONOSTICS TGA
  // ==========================================
  const handleDownloadPredictionsPng = async () => {
    if (!predictionsCardRef.current) return;
    setIsExportingPredictions(true);
    try {
      const fileName = `stagecleared-tga-pronostics-${year}`;
      const dataUrl = await captureElementToPng(predictionsCardRef.current, {
        fileName,
        pixelRatio: 2,
      });
      downloadDataUrl(dataUrl, `${fileName}.png`);
      haptics.success();
      setPredictionsFeedback(isEn ? 'Predictions card downloaded!' : 'Grille HD téléchargée avec succès !');
      setTimeout(() => setPredictionsFeedback(null), 3000);
    } catch (err) {
      console.error('Erreur export pronostics:', err);
      haptics.warning();
      toast.error(isEn ? 'Unable to export predictions' : 'Impossible de générer l’image HD');
    } finally {
      setIsExportingPredictions(false);
    }
  };

  const handleCopyPredictionsPng = async () => {
    if (!predictionsCardRef.current) return;
    setIsExportingPredictions(true);
    try {
      const fileName = `stagecleared-tga-pronostics-${year}`;
      const dataUrl = await captureElementToPng(predictionsCardRef.current, { pixelRatio: 2 });
      const outcome = await shareOrCopyImage(
        dataUrl,
        fileName,
        `StageCleared • Mes Pronostics The Game Awards ${year}`
      );
      if (outcome === 'cancelled') return;

      haptics.success();
      if (outcome === 'shared') {
        setPredictionsFeedback(isEn ? 'Shared!' : 'Visuel partagé !');
      } else if (outcome === 'copied') {
        setPredictionsFeedback(isEn ? 'Copied to clipboard!' : 'Visuel copié dans le presse-papier !');
      } else {
        setPredictionsFeedback(isEn ? 'Downloaded PNG!' : 'Téléchargé en PNG !');
      }
      setTimeout(() => setPredictionsFeedback(null), 3000);
    } catch (err) {
      console.error('Erreur partage pronostics:', err);
      haptics.warning();
      toast.error(isEn ? 'Unable to share image' : 'Impossible de partager l’image');
    } finally {
      setIsExportingPredictions(false);
    }
  };

  // Calcul du Delta Critique pour un jeu donné
  const getDeltaBadge = (game: UserGame | null | undefined) => {
    if (!game || game.rating === undefined || game.criticRating === undefined) return null;
    const delta = game.rating - game.criticRating;
    if (delta > 10) {
      return (
        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">
          +{delta} {isEn ? 'Heart' : 'Coup de cœur'}
        </span>
      );
    }
    if (delta < -10) {
      return (
        <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px] font-bold">
          {delta} {isEn ? 'Severe' : 'Sévère'}
        </span>
      );
    }
    return (
      <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-400 border border-sky-500/30 text-[10px] font-bold">
        ±{Math.abs(delta)} {isEn ? 'Aligned' : 'Aligné'}
      </span>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 overflow-hidden animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border rounded-t-3xl sm:rounded-3xl max-w-4xl w-full max-h-[92dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 text-foreground"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========================================================== */}
        {/* EN-TÊTE FIXE DE LA MODALE & SÉLECTEUR D'ONGLETS UNIFIÉ */}
        {/* ========================================================== */}
        <div className="shrink-0 p-4 sm:p-6 pb-4 space-y-4 border-b border-border bg-card">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="p-2.5 rounded-2xl bg-amber-500/20 text-amber-500 shrink-0">
                <Sparkles className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-lg sm:text-xl font-bold flex flex-wrap items-center gap-2">
                  <span>{isEn ? `Export TGA Predictions (${year})` : `Exporter mes Pronostics TGA (${year})`}</span>
                  <Badge variant="outline" className="border-amber-500/40 text-amber-500 text-xs">
                    {activeTab === 'predictions'
                      ? `${votedCategoriesCount}/${activePredictionCategories.length} ${isEn ? 'voted' : 'votées'}`
                      : `${activePodiumGames.length} ${isEn ? 'selected' : 'sélectionné'}${activePodiumGames.length > 1 ? 's' : ''}`}
                  </Badge>
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isEn
                    ? 'Export your official predictions grid or your personal GOTY Top 3 in high resolution.'
                    : 'Exportez votre grille officielle de pronostics ou votre Top 3 GOTY personnel en haute résolution.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted-foreground hover:text-foreground text-sm p-2 rounded-full border border-border/60 bg-muted/60 hover:bg-muted transition-all shrink-0 cursor-pointer"
              aria-label={isEn ? 'Close' : 'Fermer'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Sélecteur d'onglets (Mes Pronostics TGA en 1er, Mon Top 3 GOTY en 2ème) */}
          <div className="flex items-center gap-2 p-1 rounded-2xl bg-muted/70 border border-border">
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setActiveTab('predictions');
              }}
              className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 ${
                activeTab === 'predictions'
                  ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-500/25 ring-1 ring-amber-400 font-extrabold'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/80'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>{isEn ? 'TGA Predictions Grid' : 'Mes Pronostics TGA'}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono font-extrabold ${
                  activeTab === 'predictions'
                    ? 'bg-neutral-950/20 text-neutral-950'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {votedCategoriesCount}/{activePredictionCategories.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setActiveTab('goty');
              }}
              className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98 ${
                activeTab === 'goty'
                  ? 'bg-amber-500 text-neutral-950 shadow-md shadow-amber-500/25 ring-1 ring-amber-400 font-extrabold'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/80'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>{isEn ? 'My GOTY Top 3' : 'Mon Top 3 GOTY'}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono font-extrabold ${
                  activeTab === 'goty'
                    ? 'bg-neutral-950/20 text-neutral-950'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {activePodiumGames.length}
              </span>
            </button>
          </div>
        </div>

        {/* ========================================================== */}
        {/* CORPS SCROLLABLE UNIQUE (SANS PIÈGE DE SCROLL IMBRIQUÉ) */}
        {/* ========================================================== */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">

        {/* ========================================================== */}
        {/* VUE A : MON TOP 3 GOTY PERSONNEL (COMPOSITEUR DE PODIUM) */}
        {/* ========================================================== */}
        {activeTab === 'goty' && (
          <div className="space-y-6">
            {/* Section 1 : Configuration du Podium (1 à 3 Marches) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span className="sm:hidden">{isEn ? 'Podium Slots' : 'Marches du Podium'}</span>
                  <span className="hidden sm:inline">
                    {isEn ? 'Podium Slots (Drag-and-drop games)' : 'Marches du Podium (Glissez-déposez vos jeux)'}
                  </span>
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {activePodiumGames.length === 0
                    ? isEn ? 'Select at least 1 game' : 'Sélectionnez au moins 1 jeu'
                    : activePodiumGames.length === 1
                    ? isEn ? 'Solo Mode (1 game)' : 'Mode Solo (1 seul jeu exporté)'
                    : activePodiumGames.length === 2
                    ? isEn ? 'Duo Mode (Top 2)' : 'Mode Duo (Top 2 exporté)'
                    : isEn ? 'Podium Mode (Full Top 3)' : 'Mode Podium (Top 3 complet)'}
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
                      1er • {isEn ? 'Ultimate GOTY' : 'GOTY Suprême'}
                    </span>
                    <div className="flex items-center gap-1">
                      {game1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveFromSlot(0)}
                          className="min-w-[30px] min-h-[30px] flex items-center justify-center text-muted-foreground hover:text-destructive p-1 rounded-lg hover:bg-muted"
                          title={isEn ? 'Remove' : 'Retirer'}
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

                  <div className="mt-2.5 pt-2 border-t border-border flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground font-semibold">{isEn ? 'Top Choice' : 'Grand Vainqueur'}</span>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleSwapSlots(0, 1)}
                        className="h-8 sm:h-6 px-2 sm:px-1.5 text-xs sm:text-[10px] text-muted-foreground hover:text-foreground"
                        title="Rétrograder en 2ème"
                      >
                        <ArrowUpDown className="w-3 h-3 mr-1" /> #2
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Marche 2 : 🥈 DEUXIÈME PLACE */}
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
                  className={`relative rounded-2xl border-2 p-3.5 flex flex-col justify-between transition-all cursor-grab active:cursor-grabbing ${
                    dragOverSlot === 1
                      ? 'border-slate-300 bg-slate-500/20 scale-[1.02] ring-2 ring-slate-300/50'
                      : 'border-slate-400/50 bg-linear-to-b from-slate-400/10 to-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 rounded-md bg-white text-neutral-950 font-black text-[10px] uppercase flex items-center gap-1 shadow-xs border border-white/80">
                      <Medal className="w-3 h-3 text-neutral-800" />
                      2ème • {isEn ? 'Runner-Up' : 'Dauphin'}
                    </span>
                    <div className="flex items-center gap-1">
                      {game2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveFromSlot(1)}
                          className="min-w-[30px] min-h-[30px] flex items-center justify-center text-muted-foreground hover:text-destructive p-1 rounded-lg hover:bg-muted"
                          title="Retirer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <GripVertical className="hidden sm:block w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                  </div>

                  {game2 ? (
                    <div className="flex gap-3 items-center">
                      <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 bg-muted border border-border shadow-md">
                        <img src={game2.coverUrl} alt={game2.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold text-foreground line-clamp-2" title={game2.title}>
                          {game2.title}
                        </h4>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="px-1.5 py-0.2 rounded bg-white text-neutral-950 text-[10px] font-black shadow-xs">
                            ★ {game2.rating}/100
                          </span>
                          {getDeltaBadge(game2)}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="h-20 rounded-xl border-2 border-dashed border-amber-500/30 flex flex-col items-center justify-center text-center p-2 text-muted-foreground text-xs">
                      <Plus className="w-4 h-4 text-amber-500 mb-0.5" />
                      <span className="sm:hidden">Emplacement #2</span>
                      <span className="hidden sm:inline">Glissez un jeu ici (#2)</span>
                    </div>
                  )}

                  <div className="mt-2.5 pt-2 border-t border-border flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground font-semibold">{isEn ? '2nd Place' : 'Deuxième Place'}</span>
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
                  className={`relative rounded-2xl border-2 p-3.5 flex flex-col justify-between transition-all cursor-grab active:cursor-grabbing ${
                    dragOverSlot === 2
                      ? 'border-amber-600 bg-amber-800/20 scale-[1.02] ring-2 ring-amber-600/50'
                      : 'border-amber-700/50 bg-linear-to-b from-amber-800/10 to-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 rounded-md bg-linear-to-r from-amber-700 to-amber-800 text-amber-50 font-black text-[10px] uppercase flex items-center gap-1 shadow-xs border border-amber-600/70">
                      <Medal className="w-3 h-3 text-amber-100" />
                      3ème • {isEn ? 'Bronze Podium' : 'Bronze'}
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
                      <GripVertical className="hidden sm:block w-3.5 h-3.5 text-muted-foreground" />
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
                    <span className="text-muted-foreground font-semibold">{isEn ? '3rd Place' : 'Troisième Place'}</span>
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
                    {isEn ? `Your ${year} Games in Library` : `Vos Jeux ${year} dans votre Ludothèque`}
                  </h3>
                  <Badge variant="outline" className="text-xs border-border">
                    {yearGames.length}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  <span className="sm:hidden">Touchez #1, #2 ou #3</span>
                  <span className="hidden sm:inline">Glissez une jaquette sur une marche ou cliquez sur #1, #2, #3</span>
                </p>
              </div>

              {yearGames.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                  {yearGames.map((game) => {
                    const isSelectedInPodium = podiumIds.includes(game.igdbId);
                    const podiumRank = podiumIds.indexOf(game.igdbId);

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

                            {isSelectedInPodium && (
                              <div className="absolute top-1 left-1">
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-neutral-950 font-black text-[9px] shadow-sm">
                                  #{podiumRank + 1}
                                </span>
                              </div>
                            )}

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
                            <div className="grid grid-cols-3 gap-1 w-full">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleAssignToSlot(0, game.igdbId)}
                                className="h-8 sm:h-6 px-1 text-[10px] hover:border-amber-500 hover:text-amber-500 font-bold"
                              >
                                #1
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleAssignToSlot(1, game.igdbId)}
                                className="h-8 sm:h-6 px-1 text-[10px] hover:border-slate-300 font-bold"
                              >
                                #2
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleAssignToSlot(2, game.igdbId)}
                                className="h-8 sm:h-6 px-1 text-[10px] hover:border-amber-700 font-bold"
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
                <div className="p-6 text-center rounded-2xl border border-dashed border-border text-muted-foreground text-xs">
                  {isEn
                    ? `No completed or playing games released in ${year} found in your library yet.`
                    : `Aucun jeu sorti en ${year} dans votre ludothèque pour le moment.`}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================== */}
        {/* VUE B : GRILLE DE PRONOSTICS TGA (CATÉGORIES VOTÉES) */}
        {/* ========================================================== */}
        {activeTab === 'predictions' && (
          <div className="space-y-5">
            {/* Bannière de progression des catégories */}
            <div className="p-4 rounded-2xl bg-linear-to-r from-amber-500/10 via-card to-card border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2 flex-wrap">
                    <span>
                      {officialCategories && officialCategories.length > 0
                        ? isEn
                          ? 'Your Voted Categories'
                          : 'Vos Catégories Votées'
                        : isEn
                        ? 'Official Recurring Flagship Categories'
                        : '8 Grandes Catégories Récurrentes'}
                    </span>
                    <Badge variant="outline" className="text-[10px] border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono font-bold">
                      {votedCategoriesCount} / {activePredictionCategories.length} {isEn ? 'voted' : 'votées'}
                    </Badge>
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {isEn
                      ? 'Your Heart ❤️ and Bet 🏆 votes ready to share as an HD social card.'
                      : 'Vos votes Cœur ❤️ et Pari 🏆 prêts à être exportés en carte HD.'}
                  </p>
                </div>
              </div>

              {votedCategoriesCount === activePredictionCategories.length && activePredictionCategories.length > 0 ? (
                <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  {isEn ? 'Grid 100% Completed' : 'Grille 100% Complète'}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground self-start sm:self-auto shrink-0">
                  {activePredictionCategories.length - votedCategoriesCount} {isEn ? 'remaining' : 'en attente'}
                </span>
              )}
            </div>

            {/* Grille de prévisualisation interactive des catégories */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {previewCategories.map((cat, idx) => {
                const pred = predictionsMap.get(cat.slug);
                const betGame = getGameMeta(pred?.predictedGameId);
                const favGame = getGameMeta(pred?.favoriteGameId);
                const locCat = getLocalizedCategory(cat.slug, cat.name, cat.description, resolvedLanguage);

                const hasVoted = Boolean(betGame || favGame);

                return (
                  <div
                    key={cat.slug}
                    className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 ${
                      hasVoted
                        ? 'border-amber-500/40 bg-card dark:bg-neutral-900/40 shadow-xs'
                        : 'border-border/70 bg-card/40 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-border/70 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-500 font-mono text-[10px] font-bold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <h4 className="text-xs font-bold text-foreground line-clamp-1" title={locCat.name}>
                          {locCat.name}
                        </h4>
                      </div>
                      <span className="text-[10px] font-mono text-muted-foreground">
                        {betGame && favGame
                          ? '2/2'
                          : betGame || favGame
                          ? '1/2'
                          : isEn ? 'Pending' : 'En attente'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {/* Pari Officiel 🏆 */}
                      <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-2 min-w-0">
                        <div className="relative aspect-[3/4] w-9 rounded-md overflow-hidden bg-neutral-900 shrink-0 border border-amber-500/30">
                          {betGame?.coverUrl ? (
                            <img src={betGame.coverUrl} alt={betGame.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-neutral-500 text-[10px]">
                              —
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-[9px] font-extrabold text-amber-500 uppercase tracking-wider block">
                            🏆 {isEn ? 'Bet' : 'Pari'}
                          </span>
                          <span
                            className="text-xs font-bold text-foreground line-clamp-1 block cursor-pointer hover:text-amber-500"
                            title={betGame?.title || (isEn ? 'Not voted' : 'Non pronostiqué')}
                            onClick={() => {
                              if (pred?.predictedGameId) onOpenGameDetail?.(pred.predictedGameId);
                            }}
                          >
                            {betGame?.title || <em className="text-muted-foreground font-normal text-[11px]">{isEn ? 'Not voted' : 'Non pronostiqué'}</em>}
                          </span>
                        </div>
                      </div>

                      {/* Choix de Cœur ❤️ */}
                      <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center gap-2 min-w-0">
                        <div className="relative aspect-[3/4] w-9 rounded-md overflow-hidden bg-neutral-900 shrink-0 border border-rose-500/30">
                          {favGame?.coverUrl ? (
                            <img src={favGame.coverUrl} alt={favGame.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-neutral-500 text-[10px]">
                              —
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-[9px] font-extrabold text-rose-500 uppercase tracking-wider block">
                            ❤️ {isEn ? 'Heart' : 'Cœur'}
                          </span>
                          <span
                            className="text-xs font-bold text-foreground line-clamp-1 block cursor-pointer hover:text-rose-500"
                            title={favGame?.title || (isEn ? 'Not chosen' : 'Non renseigné')}
                            onClick={() => {
                              if (pred?.favoriteGameId) onOpenGameDetail?.(pred.favoriteGameId);
                            }}
                          >
                            {favGame?.title || <em className="text-muted-foreground font-normal text-[11px]">{isEn ? 'Not chosen' : 'Non renseigné'}</em>}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        </div>

        {/* ========================================================== */}
        {/* FOOTER STICKY FIXE (TOUJOURS ACCESSIBLE SUR MOBILE)        */}
        {/* ========================================================== */}
        <div className="shrink-0 p-4 sm:px-6 sm:py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-border bg-card/95 backdrop-blur-sm flex flex-col sm:flex-row items-center justify-between gap-2.5">
          {activeTab === 'goty' ? (
            <>
              <div className="text-xs text-muted-foreground text-center sm:text-left">
                {gotyFeedback ? (
                  <span className="text-emerald-500 font-bold flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" /> {gotyFeedback}
                  </span>
                ) : (
                  <span>
                    {isEn
                      ? 'Social card generated 100% client-side (1 to 3 games).'
                      : 'Carte sociale générée à 100% côté client (1 à 3 jeux).'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyGotyPng}
                  disabled={isExportingGoty || activePodiumGames.length === 0}
                  className="flex-1 sm:flex-initial h-10 sm:h-9 rounded-xl border-border text-xs font-semibold cursor-pointer"
                >
                  {isExportingGoty ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  {isEn ? 'Share' : 'Partager'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleDownloadGotyPng}
                  disabled={isExportingGoty || activePodiumGames.length === 0}
                  className="flex-1 sm:flex-initial h-10 sm:h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs shadow-md shadow-amber-500/20 cursor-pointer"
                >
                  {isExportingGoty ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  ) : (
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  {isEn ? 'Download PNG HD' : 'Télécharger PNG HD'}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-muted-foreground text-center sm:text-left">
                {predictionsFeedback ? (
                  <span className="text-emerald-500 font-bold flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" /> {predictionsFeedback}
                  </span>
                ) : (
                  <span>
                    {isEn
                      ? 'HD card generated 100% client-side, ready to share.'
                      : 'Carte HD générée à 100% côté client, prête à partager.'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyPredictionsPng}
                  disabled={isExportingPredictions || votedCategoriesCount === 0}
                  className="flex-1 sm:flex-initial h-10 sm:h-9 rounded-xl border-border text-xs font-semibold cursor-pointer"
                >
                  {isExportingPredictions ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  {isEn ? 'Share' : 'Partager'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleDownloadPredictionsPng}
                  disabled={isExportingPredictions || votedCategoriesCount === 0}
                  className="flex-1 sm:flex-initial h-10 sm:h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs shadow-md shadow-amber-500/20 cursor-pointer"
                >
                  {isExportingPredictions ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  ) : (
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  {isEn ? 'Download PNG HD' : 'Télécharger PNG HD'}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* CARTES SOCIALES RETINA (RENDUES HORS DE LA MODALE POUR ÉVITER LE CLIP)    */}
      {/* ========================================================================= */}
      <div className="fixed left-[-9999px] top-0 pointer-events-none" aria-hidden="true">
          <div
            ref={podiumCardRef}
            className="w-[1080px] p-10 bg-linear-to-b from-[#0e1017] via-[#090a0e] to-[#040507] text-white flex flex-col justify-between rounded-3xl border-2 border-amber-500/40 shadow-2xl relative overflow-hidden font-sans"
            style={{ width: '1080px', minHeight: '620px' }}
          >
            {/* Lueur dorée d'ambiance */}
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
                  stagecleared.arkhworks.com
                </span>
                <span className="text-[10px] text-neutral-400 font-mono">
                  100% Local-First Gaming
                </span>
              </div>
            </div>

            {/* Disposition Dynamique selon le nombre de jeux (1, 2 ou 3) */}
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

            {activePodiumGames.length === 2 && (
              <div className="relative z-10 grid grid-cols-2 gap-8 my-8 max-w-3xl mx-auto items-end w-full">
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

            {activePodiumGames.length >= 3 && (
              <div className="relative z-10 grid grid-cols-3 gap-6 my-8 items-end">
                {/* Marche 2 */}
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

                {/* Marche 1 */}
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

                {/* Marche 3 */}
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

            {/* Footer filigrane */}
            <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-neutral-400">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>#TheGameAwards • Mon Palmarès Personnalisé {year}</span>
              </div>
              <div className="flex items-center gap-3">
                <span>Généré sur stagecleared.arkhworks.com</span>
              </div>
            </div>
          </div>

          {/* CARTE SOCIALE RETINA 2 : GRILLE DE PRONOSTICS TGA (720px × 2 = 1440px Retina, mobile-safe) */}
          <div
            ref={predictionsCardRef}
            className="w-[720px] p-7 bg-linear-to-b from-[#0c0e14] via-[#08090d] to-[#040507] text-white flex flex-col justify-between rounded-3xl border-2 border-amber-500/40 shadow-2xl relative overflow-hidden font-sans"
            style={{ width: '720px' }}
          >
            {/* Lueur dorée d'ambiance */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[560px] h-[280px] bg-amber-500/10 blur-[100px] rounded-full pointer-events-none" />

            {/* Header de la carte de pronostics */}
            <div className="relative z-10 flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500 flex items-center justify-center text-neutral-950 font-black shadow-lg shadow-amber-500/30">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-lg font-black uppercase tracking-tight text-white flex items-center gap-2">
                    <span>
                      {isEn
                        ? `The Game Awards ${year} • My Predictions`
                        : `The Game Awards ${year} • Mes Pronostics`}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-neutral-950 text-[11px] font-black">
                      {votedCategoriesCount}/{activePredictionCategories.length}{' '}
                      {isEn ? 'Voted' : 'Votées'}
                    </span>
                  </h1>
                  <p className="text-[11px] text-neutral-400 font-medium">
                    {isEn
                      ? 'My Official Bets 🏆 and Personal Favorites ❤️'
                      : 'Mes Paris Officiels 🏆 et Coups de Cœur ❤️'}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 block">
                  stagecleared.arkhworks.com
                </span>
                <span className="text-[9px] text-neutral-400 font-mono">
                  100% Local-First Gaming
                </span>
              </div>
            </div>

            {/* Grille des Catégories Votées (2 colonnes) */}
            <div className="relative z-10 grid grid-cols-2 gap-3 my-4">
              {previewCategories.map((cat, idx) => {
                const pred = predictionsMap.get(cat.slug);
                const betGame = getGameMeta(pred?.predictedGameId);
                const favGame = getGameMeta(pred?.favoriteGameId);
                const locCat = getLocalizedCategory(cat.slug, cat.name, cat.description, resolvedLanguage);

                return (
                  <div
                    key={cat.slug}
                    className="p-3 rounded-2xl bg-neutral-900/90 border border-neutral-800/90 flex flex-col justify-between gap-2 shadow-md"
                  >
                    <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                      <span className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5 min-w-0">
                        <span className="w-4 h-4 rounded bg-amber-500/20 text-amber-400 font-mono text-[9px] flex items-center justify-center font-bold shrink-0">
                          {idx + 1}
                        </span>
                        <span className="truncate">{locCat.name}</span>
                      </span>
                      <span className="text-[9px] text-neutral-400 font-mono shrink-0 ml-1.5">
                        {betGame && favGame ? '2/2' : betGame || favGame ? '1/2' : '—'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {/* Pari 🏆 */}
                      <div className="flex items-center gap-2 p-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 min-w-0">
                        <div className="relative aspect-[3/4] w-8 rounded-md overflow-hidden bg-neutral-800 shrink-0 border border-amber-500/40">
                          {betGame?.coverUrl ? (
                            <img src={betGame.coverUrl} alt={betGame.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] text-neutral-500">—</div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-[8px] font-black uppercase text-amber-400 block tracking-wider">
                            🏆 {isEn ? 'Bet' : 'Pari'}
                          </span>
                          <span className="text-[10px] font-bold text-white line-clamp-1 block" title={betGame?.title}>
                            {betGame?.title || <em className="text-neutral-500 font-normal">{isEn ? 'None' : 'Aucun'}</em>}
                          </span>
                        </div>
                      </div>

                      {/* Cœur ❤️ */}
                      <div className="flex items-center gap-2 p-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 min-w-0">
                        <div className="relative aspect-[3/4] w-8 rounded-md overflow-hidden bg-neutral-800 shrink-0 border border-rose-500/40">
                          {favGame?.coverUrl ? (
                            <img src={favGame.coverUrl} alt={favGame.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] text-neutral-500">—</div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-[8px] font-black uppercase text-rose-400 block tracking-wider">
                            ❤️ {isEn ? 'Heart' : 'Cœur'}
                          </span>
                          <span className="text-[10px] font-bold text-white line-clamp-1 block" title={favGame?.title}>
                            {favGame?.title || <em className="text-neutral-500 font-normal">{isEn ? 'None' : 'Aucun'}</em>}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer filigrane de la carte de pronostics */}
            <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-neutral-400">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {isEn
                    ? '#TheGameAwards • Local-First Sovereign Predictions'
                    : '#TheGameAwards • Vos pronostics enregistrés en toute souveraineté'}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono">stagecleared.arkhworks.com</span>
              </div>
            </div>
          </div>
      </div>
    </div>
  );
}

// Alias pour compatibilité ascendante stricte
export const Top3GotyModal = TgaShareModal;
export type Top3GotyModalProps = TgaShareModalProps;

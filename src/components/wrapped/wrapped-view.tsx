import { useState, useRef, useMemo, useEffect } from 'react';
import { useCompletedGamesForYear, useUserGames, useTgaPredictions } from '@/db/hooks';
import { TGA_EDITIONS } from '@/data/tga';
import { captureElementToPng, downloadDataUrl, shareOrCopyImage } from '@/lib/export-image';
import { useAppSettings, PRIMARY_PALETTES } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import {
  computeGamerArchetype,
  computeTopGenres,
  computePeakMonth,
  resolveAnnualGoty,
} from '@/lib/wrapped-analytics';
import { WrappedStoriesModal } from './wrapped-stories-modal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Sparkles,
  Trophy,
  Clock,
  Gamepad2,
  Flame,
  Download,
  Share2,
  Calendar,
  Loader2,
  CheckCircle2,
  Heart,
  TrendingDown,
  Palette,
  Play,
  Crown,
} from 'lucide-react';
import type { UserGame } from '@/types/game';

const BASE_POST_SIZE = 540;
const BASE_STORY_WIDTH = 540;
const BASE_STORY_HEIGHT = 960;

interface GameWrappedStats {
  completedCount: number;
  totalHours: number;
  averageScore: number;
  topPlatform: string;
  topGames: UserGame[];
  top5Games: UserGame[];
  totemGame: { game: UserGame; delta: number } | null;
  disillusionGame: { game: UserGame; delta: number } | null;
  gotyCandidates: UserGame[];
}

export function WrappedView() {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const currentYear = new Date().getFullYear();
  const allUserGames = useUserGames();

  // Années dynamiques calculées à partir des jeux réels de la ludothèque
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    yearsSet.add(currentYear);

    if (allUserGames) {
      for (const g of allUserGames) {
        if (g.status === 'completed' || g.status === 'mastered') {
          if (g.completedAt) {
            const y = new Date(g.completedAt).getFullYear();
            if (!isNaN(y) && y >= 1990 && y <= currentYear + 1) {
              yearsSet.add(y);
            }
          } else if (g.releaseYear && g.releaseYear >= 1990 && g.releaseYear <= currentYear + 1) {
            yearsSet.add(g.releaseYear);
          }
        }
      }
    }

    if (yearsSet.size === 1) {
      yearsSet.add(currentYear - 1);
    }

    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [allUserGames, currentYear]);

  const [userSelectedYear, setUserSelectedYear] = useState<number | null>(null);
  const selectedYear =
    userSelectedYear !== null && availableYears.includes(userSelectedYear)
      ? userSelectedYear
      : availableYears[0] ?? currentYear;

  const [format, setFormat] = useState<'story' | 'post'>('story');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [storiesOpen, setStoriesOpen] = useState<boolean>(false);

  const { settings, updateSettings } = useAppSettings();
  const rawWrappedTheme = settings.wrappedTheme || 'dark';
  const wrappedTheme =
    rawWrappedTheme === 'retro16bit' && !settings.unlockedRetroSkin ? 'dark' : rawWrappedTheme;
  const isRetro = wrappedTheme === 'retro16bit';
  const wrappedShowHours = settings.wrappedShowHours !== false;
  const wrappedShowPlatform = settings.wrappedShowPlatform !== false;
  const wrappedShowDelta = settings.wrappedShowDelta !== false;
  const wrappedShowArchetype = settings.wrappedShowArchetype !== false;
  const wrappedShowGoty = settings.wrappedShowGoty !== false;
  const wrappedShowPlaying = settings.wrappedShowPlaying !== false;
  const enableTgaModule = settings.enableTgaModule !== false;
  const isCurrentYear = selectedYear === currentYear;

  // Règle d'or : Format Story 9:16 = Top 5 centré • Format Post 1:1 = Top 3 carré
  const effectiveTopCount = format === 'post' ? 3 : 5;

  const activePalette = useMemo(() => {
    return PRIMARY_PALETTES.find((p) => p.id === settings.primaryColor) || PRIMARY_PALETTES[0];
  }, [settings.primaryColor]);

  const completedGames = useCompletedGamesForYear(selectedYear);
  const playingGames = useUserGames('playing');
  const tgaPredictions = useTgaPredictions(selectedYear);
  const exportCardRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const [previewScale, setPreviewScale] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    const initialWidth = window.innerWidth - 32;
    const targetWidth = 540;
    return initialWidth < targetWidth ? Math.min(1, Math.max(0.35, initialWidth / targetWidth)) : 1;
  });

  useEffect(() => {
    const container = previewContainerRef.current;
    if (!container) return;

    const updateScale = () => {
      if (!previewContainerRef.current) return;
      const styles = window.getComputedStyle(previewContainerRef.current);
      const padX =
        (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0);
      const containerWidth = previewContainerRef.current.clientWidth - padX;
      const targetWidth = format === 'post' ? BASE_POST_SIZE : BASE_STORY_WIDTH;
      if (containerWidth > 0 && containerWidth < targetWidth) {
        setPreviewScale(Math.min(1, Math.max(0.35, containerWidth / targetWidth)));
      } else {
        setPreviewScale(1);
      }
    };

    updateScale();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateScale);
      observer.observe(container);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [format, completedGames?.length]);

  // Calcul des métriques statistiques de l'année
  const stats = useMemo<GameWrappedStats>(() => {
    if (!completedGames || completedGames.length === 0) {
      return {
        completedCount: 0,
        totalHours: 0,
        averageScore: 0,
        topPlatform: 'N/A',
        topGames: [],
        top5Games: [],
        totemGame: null,
        disillusionGame: null,
        gotyCandidates: [],
      };
    }

    let totalHours = 0;
    let sumScore = 0;
    let scoredCount = 0;
    const platformCounts: Record<string, number> = {};

    let maxPositiveDelta = -Infinity;
    let totemGame: { game: UserGame; delta: number } | null = null;

    let minNegativeDelta = Infinity;
    let disillusionGame: { game: UserGame; delta: number } | null = null;

    const gotyCandidates: UserGame[] = [];

    for (const g of completedGames) {
      totalHours += g.hoursPlayed || 0;
      if (g.rating > 0) {
        sumScore += g.rating;
        scoredCount++;
      }

      if (g.platform) {
        platformCounts[g.platform] = (platformCounts[g.platform] || 0) + 1;
      }

      if (g.isGotyCandidate) {
        gotyCandidates.push(g);
      }

      // Calcul des divergences critiques
      if (g.rating > 0 && g.criticRating !== undefined) {
        const delta = g.rating - g.criticRating;
        if (delta > maxPositiveDelta) {
          maxPositiveDelta = delta;
          totemGame = { game: g, delta };
        }
        if (delta < minNegativeDelta) {
          minNegativeDelta = delta;
          disillusionGame = { game: g, delta };
        }
      }
    }

    // Plateforme dominante
    let topPlatform = 'Multiplateforme';
    let maxPlatformCount = 0;
    for (const [plat, count] of Object.entries(platformCounts)) {
      if (count > maxPlatformCount) {
        maxPlatformCount = count;
        topPlatform = plat;
      }
    }

    // Top ordonné par note joueur (Story: Top 5, Post: Top 3 ; Stories modal toujours Top 5)
    const sortedByScore = [...completedGames].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    const topGames = sortedByScore.slice(0, effectiveTopCount);
    const top5Games = sortedByScore.slice(0, 5);

    return {
      completedCount: completedGames.length,
      totalHours,
      averageScore: scoredCount > 0 ? Math.round(sumScore / scoredCount) : 0,
      topPlatform,
      topGames,
      top5Games,
      totemGame: totemGame && totemGame.delta > 0 ? totemGame : null,
      disillusionGame: disillusionGame && disillusionGame.delta < -5 ? disillusionGame : null,
      gotyCandidates,
    };
  }, [completedGames, effectiveTopCount]);

  // Enrichissements Spotify-style : Archétype Gamer, Top Genres, Mois Record & Mon GOTY
  const topGenres = useMemo(
    () => computeTopGenres(completedGames || [], 3),
    [completedGames]
  );

  const peakMonth = useMemo(
    () => computePeakMonth(completedGames || [], selectedYear, resolvedLanguage),
    [completedGames, selectedYear, resolvedLanguage]
  );

  const archetype = useMemo(
    () =>
      computeGamerArchetype(
        completedGames || [],
        selectedYear,
        stats.topPlatform,
        resolvedLanguage
      ),
    [completedGames, selectedYear, stats.topPlatform, resolvedLanguage]
  );

  const resolvedGoty = useMemo(
    () =>
      resolveAnnualGoty({
        enableTgaModule,
        predictions: tgaPredictions,
        edition: TGA_EDITIONS[selectedYear],
        allUserGames,
        completedGames,
      }),
    [enableTgaModule, tgaPredictions, selectedYear, allUserGames, completedGames]
  );

  const activePlayingGames = useMemo(
    () => (isCurrentYear && playingGames ? playingGames : []),
    [isCurrentYear, playingGames]
  );

  const showGotyOnCard = wrappedShowGoty && Boolean(resolvedGoty);
  const showPlayingOnCard = wrappedShowPlaying && activePlayingGames.length > 0;

  const handleExportPng = async () => {
    if (!exportCardRef.current) return;
    setIsExporting(true);
    try {
      const exportWidth = format === 'post' ? BASE_POST_SIZE : BASE_STORY_WIDTH;
      const exportHeight = format === 'post' ? BASE_POST_SIZE : BASE_STORY_HEIGHT;
      const dataUrl = await captureElementToPng(exportCardRef.current, {
        fileName: `stagecleared-wrapped-${selectedYear}`,
        pixelRatio: 2,
        width: exportWidth,
        height: exportHeight,
      });
      downloadDataUrl(dataUrl, `stagecleared-wrapped-${selectedYear}-${format}.png`);
      haptics.success();
    } catch (err) {
      console.error('Erreur export Wrapped:', err);
      haptics.warning();
      toast.error(isEn ? 'Unable to generate HD image' : 'Impossible de générer l’image HD');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyClipboard = async () => {
    if (!exportCardRef.current) return;
    setIsExporting(true);
    try {
      const exportWidth = format === 'post' ? BASE_POST_SIZE : BASE_STORY_WIDTH;
      const exportHeight = format === 'post' ? BASE_POST_SIZE : BASE_STORY_HEIGHT;
      const fileName = `stagecleared-wrapped-${selectedYear}-${format}`;
      const dataUrl = await captureElementToPng(exportCardRef.current, {
        pixelRatio: 2,
        width: exportWidth,
        height: exportHeight,
      });
      const outcome = await shareOrCopyImage(
        dataUrl,
        fileName,
        `StageCleared • Game Wrapped ${selectedYear}`
      );
      if (outcome === 'cancelled') return;

      haptics.success();
      if (outcome === 'shared') {
        setCopyFeedback(isEn ? 'Shared!' : 'Partagé !');
      } else if (outcome === 'copied') {
        setCopyFeedback(isEn ? 'HD image copied to clipboard!' : 'Image HD copiée dans le presse-papier !');
      } else {
        setCopyFeedback(isEn ? 'Downloaded as PNG!' : 'Téléchargé en PNG !');
      }
      setTimeout(() => setCopyFeedback(null), 3000);
    } catch (err) {
      console.error('Erreur copie:', err);
      haptics.warning();
      toast.error(isEn ? 'Unable to share image' : 'Impossible de partager l’image');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Barre d'outils et sélecteur d'année */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 sm:p-6 rounded-3xl bg-card border border-border shadow-sm">
        <div>
          <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-brand shrink-0" />
              <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-foreground leading-tight">
                {t.wrapped.title}
              </h2>
            </div>
            <Badge
              variant="outline"
              className="text-[11px] sm:text-xs border-brand/30 bg-brand/10 text-brand font-semibold shrink-0"
            >
              {isEn ? `Retrospective ${selectedYear}` : `Rétrospective ${selectedYear}`}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {isEn
              ? 'Generate and export your gaming stats as an ultra-high resolution visual card.'
              : 'Générez et exportez vos statistiques ludiques sous forme de carte visuelle ultra-haute résolution.'}
          </p>
        </div>

        {/* Sélecteur d'année, format & actions (alignés proprement en grille sur mobile) */}
        <div className="flex flex-col gap-2.5 w-full lg:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
          {/* Ligne 1 mobile : Année + Format côte à côte */}
          <div className="flex items-center justify-between gap-2 w-full sm:w-auto">
            {/* Sélecteur dynamique d'années issues de la ludothèque */}
            <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border flex-1 sm:flex-initial max-w-[52%] sm:max-w-[260px] overflow-x-auto no-scrollbar">
              {availableYears.map((y) => (
                <button
                  key={y}
                  onClick={() => {
                    setUserSelectedYear(y);
                  }}
                  className={`flex-1 sm:flex-initial text-xs px-2.5 py-1.5 sm:py-1 rounded-lg font-medium transition-colors shrink-0 cursor-pointer ${
                    selectedYear === y
                      ? 'bg-card text-foreground font-semibold shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border shrink-0">
              <button
                onClick={() => {
                  setFormat('story');
                }}
                className={`text-xs px-2.5 py-1.5 sm:py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  format === 'story'
                    ? 'bg-brand text-white font-semibold shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Story 9:16
              </button>
              <button
                onClick={() => {
                  setFormat('post');
                }}
                className={`text-xs px-2.5 py-1.5 sm:py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  format === 'post'
                    ? 'bg-brand text-white font-semibold shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Post 1:1
              </button>
            </div>
          </div>

          {/* Ligne 2 mobile : Bouton Rétrospective plein largeur */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              haptics.selection();
              setStoriesOpen(true);
            }}
            disabled={stats.completedCount === 0}
            className="w-full sm:w-auto h-10 sm:h-9 text-xs rounded-xl border-brand/40 bg-brand/10 hover:bg-brand text-brand hover:text-white font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{isEn ? 'Play Stories' : 'Lancer ma rétrospective'}</span>
          </Button>

          {/* Ligne 3 mobile : Partager + Export PNG HD 50/50 */}
          <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:w-auto">
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopyClipboard}
              disabled={isExporting || stats.completedCount === 0}
              className="w-full sm:w-auto h-10 sm:h-9 text-xs rounded-xl border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center gap-1.5 cursor-pointer"
              title={isEn ? 'Copy image' : 'Copier l\'image'}
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              <span>{isEn ? 'Share' : 'Partager'}</span>
            </Button>

            <Button
              size="sm"
              onClick={handleExportPng}
              disabled={isExporting || stats.completedCount === 0}
              className="w-full sm:w-auto h-10 sm:h-9 text-xs rounded-xl bg-brand hover:brightness-110 text-white font-semibold flex items-center justify-center gap-1.5 shadow-md shadow-brand/20 cursor-pointer"
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isEn ? 'HD PNG Export' : 'Export PNG HD'}</span>
            </Button>
          </div>
        </div>
      </div>

      {copyFeedback && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium text-center animate-in fade-in duration-200">
          ✨ {copyFeedback}
        </div>
      )}

      {/* Ruban de Personnalisation Graphique & Filtres de Contenu */}
      <div className="flex flex-col gap-3.5 p-4 rounded-3xl bg-card border border-border shadow-xs">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
          {/* Ambiance de fond */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <div className="text-xs font-semibold text-foreground flex items-center gap-1.5 shrink-0">
                <Palette className="w-4 h-4 text-brand" />
                <span>{t.wrapped.themeTitle}</span>
              </div>

              {/* Indicateur de gabarit visible à droite du titre sur mobile */}
              <div className="flex sm:hidden items-center gap-1.5 text-[11px] text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-lg border border-border/60">
                <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="font-medium text-foreground">
                  {format === 'story' ? 'Top 5' : 'Top 3'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  updateSettings({ wrappedTheme: 'dark' });
                }}
                className={`flex-1 sm:flex-initial text-xs px-2.5 py-1.5 sm:py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  wrappedTheme === 'dark'
                    ? 'bg-foreground text-background font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.wrapped.themeDark}
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSettings({ wrappedTheme: 'brand' });
                }}
                className={`flex-1 sm:flex-initial text-xs px-2.5 py-1.5 sm:py-1 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  wrappedTheme === 'brand'
                    ? 'bg-brand text-white font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-current shadow-xs shrink-0" />
                <span className="truncate">
                  {isEn
                    ? `Theme (${settings.primaryColor})`
                    : `Thème (${settings.primaryColor})`}
                </span>
              </button>
              {settings.unlockedRetroSkin && (
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ wrappedTheme: 'retro16bit' });
                  }}
                  className={`flex-1 sm:flex-initial text-xs px-2.5 py-1.5 sm:py-1 rounded-lg font-mono font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    isRetro
                      ? 'bg-cyan-400 text-slate-950 font-bold shadow-xs'
                      : 'text-cyan-600 dark:text-cyan-400 hover:text-cyan-500'
                  }`}
                >
                  <span>👾</span>
                  <span>{t.wrapped.themeRetro16Bit}</span>
                </button>
              )}
            </div>
          </div>

          {/* Indicateur de gabarit automatique selon le format (Desktop) */}
          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground bg-muted/60 px-3 py-1.5 rounded-xl border border-border/60">
            <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="font-medium text-foreground">
              {format === 'story'
                ? isEn ? 'Story 9:16 : Top 5 Centered' : 'Story 9:16 : Top 5 Centré'
                : isEn ? 'Post 1:1 : Square Top 3' : 'Post 1:1 : Top 3 Carré'}
            </span>
          </div>
        </div>

        {/* Filtres de contenu : grille 2 colonnes alignée sur mobile, flex compact sur desktop */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 pt-2.5 border-t border-border/60 text-xs">
          <div className="text-[11px] font-medium text-muted-foreground shrink-0">
            {isEn ? 'Card display filters:' : 'Filtres d’affichage sur la carte :'}
          </div>
          <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:flex-wrap sm:items-center sm:gap-4">
            <label className="flex items-center justify-between sm:justify-start gap-2 px-3 py-2 sm:p-0 rounded-xl sm:rounded-none bg-muted/40 sm:bg-transparent border border-border/60 sm:border-0 cursor-pointer select-none text-foreground sm:text-muted-foreground hover:text-foreground">
              <span className="truncate">{isEn ? 'Playtime' : 'Temps de jeu'}</span>
              <Switch
                size="sm"
                checked={wrappedShowHours}
                onCheckedChange={(checked) => updateSettings({ wrappedShowHours: checked })}
                aria-label="Afficher ou masquer les heures de jeu"
              />
            </label>

            <label className="flex items-center justify-between sm:justify-start gap-2 px-3 py-2 sm:p-0 rounded-xl sm:rounded-none bg-muted/40 sm:bg-transparent border border-border/60 sm:border-0 cursor-pointer select-none text-foreground sm:text-muted-foreground hover:text-foreground">
              <span className="truncate">{isEn ? 'Top Platform' : 'Plateforme'}</span>
              <Switch
                size="sm"
                checked={wrappedShowPlatform}
                onCheckedChange={(checked) => updateSettings({ wrappedShowPlatform: checked })}
                aria-label="Afficher ou masquer la plateforme reine"
              />
            </label>

            <label className="flex items-center justify-between sm:justify-start gap-2 px-3 py-2 sm:p-0 rounded-xl sm:rounded-none bg-muted/40 sm:bg-transparent border border-border/60 sm:border-0 cursor-pointer select-none text-foreground sm:text-muted-foreground hover:text-foreground">
              <span className="truncate">{isEn ? 'Totem / Letdown' : 'Totem / Écart'}</span>
              <Switch
                size="sm"
                checked={wrappedShowDelta}
                onCheckedChange={(checked) => updateSettings({ wrappedShowDelta: checked })}
                aria-label="Afficher ou masquer les divergences totem et désillusion"
              />
            </label>

            <label className="flex items-center justify-between sm:justify-start gap-2 px-3 py-2 sm:p-0 rounded-xl sm:rounded-none bg-muted/40 sm:bg-transparent border border-border/60 sm:border-0 cursor-pointer select-none text-foreground sm:text-muted-foreground hover:text-foreground">
              <span className="truncate">{isEn ? 'Archetype' : 'Archétype'}</span>
              <Switch
                size="sm"
                checked={wrappedShowArchetype}
                onCheckedChange={(checked) => updateSettings({ wrappedShowArchetype: checked })}
                aria-label="Afficher ou masquer l'archétype gamer et le top genre"
              />
            </label>

            {resolvedGoty && (
              <label className="flex items-center justify-between sm:justify-start gap-2 px-3 py-2 sm:p-0 rounded-xl sm:rounded-none bg-muted/40 sm:bg-transparent border border-border/60 sm:border-0 cursor-pointer select-none text-foreground sm:text-muted-foreground hover:text-foreground">
                <span className="truncate">{isEn ? 'My GOTY' : 'Mon GOTY'}</span>
                <Switch
                  size="sm"
                  checked={wrappedShowGoty}
                  onCheckedChange={(checked) => updateSettings({ wrappedShowGoty: checked })}
                  aria-label="Afficher ou masquer mon GOTY"
                />
              </label>
            )}

            {activePlayingGames.length > 0 && (
              <label className="flex items-center justify-between sm:justify-start gap-2 px-3 py-2 sm:p-0 rounded-xl sm:rounded-none bg-muted/40 sm:bg-transparent border border-border/60 sm:border-0 cursor-pointer select-none text-foreground sm:text-muted-foreground hover:text-foreground">
                <span className="truncate">{isEn ? 'Playing' : 'En cours'}</span>
                <Switch
                  size="sm"
                  checked={wrappedShowPlaying}
                  onCheckedChange={(checked) => updateSettings({ wrappedShowPlaying: checked })}
                  aria-label="Afficher ou masquer les jeux en cours"
                />
              </label>
            )}
          </div>
        </div>
      </div>

      {stats.completedCount === 0 ? (
        <div className="py-20 text-center flex flex-col items-center justify-center border border-dashed border-border rounded-3xl p-8 bg-card/60 dark:bg-neutral-900/20">
          <div className="w-16 h-16 rounded-2xl bg-brand/10 border border-brand/25 flex items-center justify-center text-brand mb-4 shadow-sm">
            <Calendar className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">
            {t.wrapped.noGamesCompleted(selectedYear)}
          </h3>
          <p className="text-sm text-muted-foreground max-w-md mt-1 mb-6">
            {t.wrapped.noGamesDesc}
          </p>
        </div>
      ) : (
        /* Conteneur de prévisualisation et d'export avec mise à l'échelle mobile réactive */
        (() => {
          const baseWidth = format === 'post' ? BASE_POST_SIZE : BASE_STORY_WIDTH;
          const baseHeight = format === 'post' ? BASE_POST_SIZE : BASE_STORY_HEIGHT;
          const scaledWidth = previewScale < 1 ? Math.round(baseWidth * previewScale) : baseWidth;
          const scaledHeight = previewScale < 1 ? Math.round(baseHeight * previewScale) : baseHeight;

          return (
            <div ref={previewContainerRef} className="w-full flex justify-center py-1 sm:p-4">
              <div
                style={{
                  width: `${scaledWidth}px`,
                  height: `${scaledHeight}px`,
                }}
                className="relative shrink-0"
              >
                <div
                  style={{
                    width: `${baseWidth}px`,
                    height: `${baseHeight}px`,
                    transform: previewScale < 1 ? `scale(${previewScale})` : undefined,
                    transformOrigin: 'top left',
                  }}
                  className="origin-top-left"
                >
                  <div
                    ref={exportCardRef}
                    style={{
                      width: `${baseWidth}px`,
                      height: `${baseHeight}px`,
                      backgroundColor: isRetro ? '#0b1448' : '#09090b',
                      backgroundImage: isRetro
                        ? 'linear-gradient(160deg, #0b1448 0%, #190e44 52%, #070b24 100%)'
                        : wrappedTheme === 'brand'
                        ? `radial-gradient(ellipse at 50% -10%, ${activePalette.colorHex}99 0%, transparent 75%), radial-gradient(circle at 15% 95%, ${activePalette.colorHex}40 0%, transparent 50%), linear-gradient(135deg, #0a0a0f 0%, #111116 100%)`
                        : 'linear-gradient(135deg, #09090b 0%, #121217 50%, #09090b 100%)',
                      boxShadow: isRetro
                        ? 'inset 0 0 0 3px #facc15, 0 0 30px rgba(34, 211, 238, 0.28)'
                        : undefined,
                    }}
                    className={`relative ${
                      isRetro
                        ? 'rounded-xl border-2 border-cyan-300 font-mono'
                        : wrappedTheme === 'brand'
                        ? 'rounded-3xl bg-[#09090b] border border-brand/40 shadow-2xl shadow-brand/15'
                        : 'rounded-3xl bg-[#09090b] border border-neutral-800 shadow-2xl'
                    } ${
                      format === 'story'
                        ? 'p-5 sm:p-6'
                        : 'p-4 sm:p-5'
                    } overflow-hidden transition-colors flex flex-col justify-between`}
                  >
            {/* Scanlines CRT subtiles en mode 16-Bit RPG / Arcade */}
            {isRetro && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none z-20 opacity-45"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(to bottom, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 4px)',
                }}
              />
            )}

            {/* Effet d'arrière-plan Glowing Aura dynamique */}
            <div
              className="absolute top-0 right-0 w-80 h-80 rounded-full blur-3xl pointer-events-none transition-all duration-300"
              style={{
                backgroundColor: isRetro
                  ? 'rgba(34, 211, 238, 0.16)'
                  : wrappedTheme === 'brand'
                  ? `${activePalette.colorHex}30`
                  : 'rgba(99, 102, 241, 0.08)',
              }}
            />
            <div
              className="absolute bottom-0 left-0 w-80 h-80 rounded-full blur-3xl pointer-events-none transition-all duration-300"
              style={{
                backgroundColor: isRetro
                  ? 'rgba(232, 121, 249, 0.14)'
                  : wrappedTheme === 'brand'
                  ? `${activePalette.colorHex}20`
                  : 'rgba(168, 85, 247, 0.06)',
              }}
            />

            {/* Effet Cinématique : Halo diffus de la jaquette du jeu #1 */}
            {stats.topGames[0]?.coverUrl && (
              <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-20 transition-opacity duration-300">
                <img
                  src={stats.topGames[0].coverUrl}
                  alt=""
                  className="w-full h-full object-cover blur-3xl scale-125 saturate-150"
                />
                <div className="absolute inset-0 bg-neutral-950/70" />
              </div>
            )}

            {/* En-tête de la carte Wrapped */}
            <div
              className={`relative z-10 flex items-center justify-between border-b ${
                isRetro ? 'border-cyan-400/50' : 'border-neutral-800/80'
              } ${format === 'post' ? 'pb-2.5' : 'pb-3.5'}`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`${
                    format === 'post' ? 'w-8 h-8' : 'w-9 h-9'
                  } ${
                    isRetro ? 'rounded-md border-2 border-amber-300' : 'rounded-xl'
                  } flex items-center justify-center shadow-lg text-white shrink-0`}
                  style={{
                    background: isRetro
                      ? 'linear-gradient(135deg, #06b6d4, #d946ef)'
                      : wrappedTheme === 'brand'
                      ? 'var(--brand-gradient, linear-gradient(135deg, #6366f1, #a855f7))'
                      : 'linear-gradient(135deg, #6366f1, #9333ea)',
                  }}
                >
                  <Gamepad2
                    className={`${format === 'post' ? 'w-4 h-4' : 'w-4.5 h-4.5'} text-white`}
                  />
                </div>
                <div>
                  <div className="font-bold text-xs sm:text-sm tracking-tight text-white flex items-center gap-1.5">
                    <span className={isRetro ? 'uppercase tracking-wider text-cyan-200' : ''}>
                      StageCleared
                    </span>
                    <span
                      className={`text-[9px] sm:text-[10px] font-mono ${
                        isRetro
                          ? 'px-1.5 py-0.2 rounded-xs bg-amber-400 text-neutral-950 font-black'
                          : 'text-indigo-400'
                      }`}
                    >
                      {isRetro ? '16-BIT' : 'WRAPPED'}
                    </span>
                  </div>
                  <div className={`text-[9px] sm:text-[10px] ${isRetro ? 'text-cyan-300/80' : 'text-neutral-400'}`}>
                    {isEn ? 'Player Retrospective' : 'Rétrospective Joueur'}
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div
                  className={`${
                    format === 'post' ? 'text-2xl' : 'text-3xl'
                  } font-black tracking-tight text-transparent bg-clip-text font-mono`}
                  style={{
                    backgroundImage: isRetro
                      ? 'linear-gradient(to bottom, #fef08a 0%, #facc15 55%, #f97316 100%)'
                      : wrappedTheme === 'brand'
                      ? 'linear-gradient(to right, rgb(var(--brand-primary)), #e0e7ff, rgb(var(--brand-primary)))'
                      : 'linear-gradient(to right, #818cf8, #c084fc, #f472b6)',
                  }}
                >
                  {selectedYear}
                </div>
                <div className={`text-[9px] font-mono tracking-wider uppercase mt-0.5 ${isRetro ? 'text-amber-300/90' : 'text-neutral-400'}`}>
                  {format === 'story' ? 'Story 9:16' : 'Post 1:1'}
                </div>
              </div>
            </div>

            {/* Ruban Archétype Gamer & Top Genre (façon Spotify Wrapped) */}
            {wrappedShowArchetype && (
              <div
                className={`relative z-10 flex items-center justify-between gap-2 shrink-0 ${
                  format === 'post' ? 'mt-1.5 px-2.5 py-1.5 rounded-xl' : 'mt-2 px-3 py-2 rounded-2xl'
                } ${
                  isRetro
                    ? 'bg-[#121c5c]/90 border-2 border-cyan-400/60'
                    : 'bg-neutral-900/70 border border-neutral-800/90 backdrop-blur-md'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={format === 'post' ? 'text-base leading-none' : 'text-lg leading-none'}>
                    {archetype.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                        {isEn ? 'Archetype' : 'Archétype'}
                      </span>
                      <span className="text-[11px] font-black text-white truncate">
                        {archetype.title}
                      </span>
                    </div>
                    {format === 'story' && (
                      <div className="text-[10px] text-neutral-400 truncate">
                        {archetype.reason}
                        {peakMonth ? ` • ${isEn ? 'Peak' : 'Pic'} : ${peakMonth.label}` : ''}
                      </div>
                    )}
                  </div>
                </div>

                {topGenres[0] && (
                  <span
                    className="px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 border"
                    style={{
                      backgroundColor: `${archetype.accentHex}22`,
                      borderColor: `${archetype.accentHex}55`,
                      color: '#f8fafc',
                    }}
                  >
                    #1 {topGenres[0].genre}
                  </span>
                )}
              </div>
            )}

            {/* Grille de statistiques clés adaptative */}
            {(() => {
              const statsCount = 2 + (wrappedShowHours ? 1 : 0) + (wrappedShowPlatform ? 1 : 0);
              const gridColsClass =
                format === 'post'
                  ? statsCount === 4
                    ? 'grid-cols-4 gap-1.5 my-2'
                    : statsCount === 3
                    ? 'grid-cols-3 gap-2 my-2'
                    : 'grid-cols-2 gap-2 my-2'
                  : statsCount === 4
                  ? 'grid-cols-2 gap-2 my-2'
                  : statsCount === 3
                  ? 'grid-cols-3 gap-2 my-2'
                  : 'grid-cols-2 gap-2 my-2';

              const statBoxThemeClass = isRetro
                ? 'bg-[#0e1a58]/90 border-2 border-cyan-400/60 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]'
                : 'bg-neutral-900/60 border border-neutral-800/80 backdrop-blur-md';
              const statBoxRadiusClass = isRetro
                ? 'rounded-lg'
                : format === 'post' || statsCount === 3
                ? 'rounded-xl'
                : 'rounded-2xl';
              const statBoxPaddingClass = format === 'post' || statsCount === 3 ? 'p-2' : 'p-2.5';

              return (
                <div className={`relative z-10 grid ${gridColsClass}`}>
                  <div className={`${statBoxPaddingClass} ${statBoxRadiusClass} ${statBoxThemeClass}`}>
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'text-[10px]' : 'text-[11px]'
                      } text-neutral-400 flex items-center gap-1`}
                    >
                      <CheckCircle2
                        className={`${format === 'post' || statsCount === 3 ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-blue-400`}
                      />
                      <span className="truncate">{t.wrapped.statsCompleted}</span>
                    </div>
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'text-lg' : 'text-2xl'
                      } font-black text-white mt-0.5`}
                    >
                      {stats.completedCount}
                    </div>
                  </div>

                  {wrappedShowHours && (
                    <div className={`${statBoxPaddingClass} ${statBoxRadiusClass} ${statBoxThemeClass}`}>
                      <div
                        className={`${
                          format === 'post' || statsCount === 3 ? 'text-[10px]' : 'text-[11px]'
                        } text-neutral-400 flex items-center gap-1`}
                      >
                        <Clock
                          className={`${format === 'post' || statsCount === 3 ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-purple-400`}
                        />
                        <span className="truncate">{t.wrapped.statsHours}</span>
                      </div>
                      <div
                        className={`${
                          format === 'post' || statsCount === 3 ? 'text-lg' : 'text-2xl'
                        } font-black text-white mt-0.5`}
                      >
                        {stats.totalHours}{' '}
                        <span
                          className={`${
                            format === 'post' || statsCount === 3 ? 'text-xs' : 'text-sm'
                          } font-normal text-neutral-400`}
                        >
                          h
                        </span>
                      </div>
                    </div>
                  )}

                  <div className={`${statBoxPaddingClass} ${statBoxRadiusClass} ${statBoxThemeClass}`}>
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'text-[10px]' : 'text-[11px]'
                      } text-neutral-400 flex items-center gap-1`}
                    >
                      <Flame
                        className={`${format === 'post' || statsCount === 3 ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-emerald-400`}
                      />
                      <span className="truncate">{t.wrapped.statsAvgRating}</span>
                    </div>
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'text-lg' : 'text-2xl'
                      } font-black text-white mt-0.5`}
                    >
                      {stats.averageScore}{' '}
                      <span
                        className={`${
                          format === 'post' || statsCount === 3 ? 'text-xs' : 'text-sm'
                        } font-normal text-neutral-400`}
                      >
                        /100
                      </span>
                    </div>
                  </div>

                  {wrappedShowPlatform && (
                    <div className={`${statBoxPaddingClass} ${statBoxRadiusClass} ${statBoxThemeClass}`}>
                      <div
                        className={`${
                          format === 'post' || statsCount === 3 ? 'text-[10px]' : 'text-[11px]'
                        } text-neutral-400 flex items-center gap-1`}
                      >
                        <Gamepad2
                          className={`${format === 'post' || statsCount === 3 ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-amber-400`}
                        />
                        <span className="truncate">{t.wrapped.queenPlatformTitle}</span>
                      </div>
                      <div
                        className={`${
                          format === 'post' || statsCount === 3 ? 'text-xs' : 'text-base sm:text-lg'
                        } font-bold text-white mt-0.5 truncate`}
                      >
                        {stats.topPlatform}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Top Jeux de l'année : Story = Top 5 Centré verticalement • Post = Top 3 Épuré */}
            <div
              className={`relative z-10 flex-1 min-h-0 flex flex-col justify-center my-auto ${
                format === 'post' ? 'py-1 space-y-1.5' : 'py-1.5 space-y-2'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-neutral-300 tracking-wider uppercase">
                <div className="flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    {isEn
                      ? `Top ${stats.topGames.length} Games`
                      : `Top ${stats.topGames.length} ${
                          stats.topGames.length === 1 ? 'du Jeu' : 'des Jeux'
                        }`}
                  </span>
                </div>
                <span className="text-[10px] text-neutral-400 font-mono font-normal">
                  {isEn ? 'Centennial Rating' : 'Échelle Centésimale'}
                </span>
              </div>

              <div className={format === 'post' ? 'space-y-1.5' : 'space-y-2'}>
                {stats.topGames.map((game, idx) => {
                  const isFirst = idx === 0;
                  const isSecond = idx === 1;
                  const isThird = idx === 2;

                  return (
                    <div
                      key={game.id}
                      className={`flex items-center justify-between ${
                        format === 'post' ? 'p-2' : 'p-2 sm:p-2.5'
                      } ${
                        isRetro ? 'rounded-lg border-2' : `${format === 'post' ? 'rounded-xl' : 'rounded-2xl'} border`
                      } transition-colors ${
                        isRetro
                          ? isFirst
                            ? 'bg-[#1a165e]/95 border-amber-300 shadow-[0_0_14px_rgba(250,204,21,0.25)]'
                            : isSecond
                            ? 'bg-[#121c5c]/95 border-cyan-300/80'
                            : isThird
                            ? 'bg-[#1d1552]/95 border-fuchsia-400/80'
                            : 'bg-[#0d1649]/90 border-cyan-500/40'
                          : isFirst
                          ? 'bg-gradient-to-r from-amber-500/15 via-neutral-900/80 to-neutral-900/60 border-amber-500/50 shadow-md'
                          : isSecond
                          ? 'bg-gradient-to-r from-slate-400/15 via-neutral-900/80 to-neutral-900/60 border-slate-400/40 shadow-xs'
                          : isThird
                          ? 'bg-gradient-to-r from-amber-700/15 via-neutral-900/80 to-neutral-900/60 border-amber-700/40 shadow-xs'
                          : 'bg-neutral-900/60 border-neutral-800/80'
                      } backdrop-blur-md`}
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        {/* Rang / Médaille */}
                        <div className="w-6 shrink-0 text-center flex items-center justify-center">
                          {isFirst && (
                            <span className="w-5 h-5 rounded-full bg-amber-500 text-neutral-950 text-xs font-black flex items-center justify-center shadow-xs">
                              🥇
                            </span>
                          )}
                          {isSecond && (
                            <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-950 text-xs font-black flex items-center justify-center border border-slate-300 shadow-xs">
                              🥈
                            </span>
                          )}
                          {isThird && (
                            <span className="w-5 h-5 rounded-full bg-amber-700 text-amber-50 text-xs font-black flex items-center justify-center border border-amber-600/70 shadow-xs">
                              🥉
                            </span>
                          )}
                          {!isFirst && !isSecond && !isThird && (
                            <span className="font-mono text-xs font-bold text-neutral-400">
                              #{idx + 1}
                            </span>
                          )}
                        </div>

                        {/* Jaquette du jeu */}
                        <div
                          className={`relative ${
                            format === 'post' ? 'w-8 h-11' : 'w-10 h-14 sm:w-11 sm:h-15'
                          } ${isRetro ? 'rounded-md border-2' : 'rounded-xl border'} overflow-hidden shrink-0 shadow-md ${
                            isFirst
                              ? 'border-amber-500/60'
                              : isSecond
                              ? 'border-slate-400/60'
                              : isThird
                              ? 'border-amber-700/60'
                              : 'border-neutral-700/60'
                          } bg-neutral-800`}
                        >
                          {game.coverUrl ? (
                            <img
                              src={game.coverUrl}
                              alt={game.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-neutral-500 text-xs">
                              🎮
                            </div>
                          )}
                        </div>

                        {/* Titre & Plateforme */}
                        <div className="min-w-0 flex-1">
                          <h5
                            className={`font-bold ${
                              format === 'post' ? 'text-xs' : 'text-sm'
                            } text-white truncate`}
                          >
                            {game.title}
                          </h5>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] text-neutral-400 truncate">
                              {game.platform || 'Multiplateforme'}
                            </span>
                            {game.releaseYear && (
                              <span className="text-[9px] text-neutral-500">
                                • {game.releaseYear}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Note Centésimale */}
                      <div className="flex items-center shrink-0 ml-2">
                        <span
                          className={`px-2 py-0.5 rounded-lg text-xs font-black shadow-xs ${
                            isFirst
                              ? 'bg-amber-500 text-neutral-950'
                              : isSecond
                              ? 'bg-slate-200 text-slate-950'
                              : isThird
                              ? 'bg-amber-700 text-amber-50'
                              : 'bg-neutral-800 text-neutral-200 border border-neutral-700'
                          }`}
                        >
                          ★ {game.rating}/100
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Jeu Totem & Divergence Critique (Anti-Rognage : Toujours côte-à-côte si les deux sont présents) */}
            {wrappedShowDelta && (stats.totemGame || stats.disillusionGame) && (
              <div className="relative z-10 my-1.5 shrink-0">
                {stats.totemGame && stats.disillusionGame ? (
                  <div className="grid grid-cols-2 gap-2">
                    {/* Totem */}
                    <div className="p-2 sm:p-2.5 rounded-xl bg-gradient-to-r from-emerald-950/40 via-neutral-900/60 to-neutral-900/40 border border-emerald-800/50 min-w-0">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-emerald-300 flex items-center gap-1 truncate">
                          <Heart className="w-2.5 h-2.5 fill-current text-rose-500 shrink-0" />
                          <span className="truncate">{isEn ? 'Totem' : 'Jeu Totem'}</span>
                        </span>
                        <span className="font-mono font-bold text-emerald-400 text-[10px] shrink-0">
                          +{stats.totemGame.delta} {isEn ? 'pts' : 'pts'}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-white mt-0.5 truncate">
                        « {stats.totemGame.game.title} »
                      </div>
                    </div>

                    {/* Désillusion */}
                    <div className="p-2 sm:p-2.5 rounded-xl bg-gradient-to-r from-rose-950/40 via-neutral-900/60 to-neutral-900/40 border border-rose-800/50 min-w-0">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-rose-300 flex items-center gap-1 truncate">
                          <TrendingDown className="w-2.5 h-2.5 text-rose-400 shrink-0" />
                          <span className="truncate">{isEn ? 'Letdown' : 'Désillusion'}</span>
                        </span>
                        <span className="font-mono font-bold text-rose-400 text-[10px] shrink-0">
                          {stats.disillusionGame.delta} {isEn ? 'pts' : 'pts'}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-white mt-0.5 truncate">
                        « {stats.disillusionGame.game.title} »
                      </div>
                    </div>
                  </div>
                ) : stats.totemGame ? (
                  <div className="p-2 sm:p-2.5 rounded-xl bg-gradient-to-r from-emerald-950/40 to-neutral-900/40 border border-emerald-800/50 flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <Heart className="w-3 h-3 fill-current text-rose-500 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-emerald-300 block">
                          {isEn ? 'Totem Game (Sleeper Hit)' : 'Jeu Totem (Coup de cœur marginal)'}
                        </span>
                        <span className="text-[11px] font-semibold text-white truncate block">
                          « {stats.totemGame.game.title} » ({stats.totemGame.game.rating}/100)
                        </span>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-emerald-400 text-xs shrink-0 ml-2">
                      +{stats.totemGame.delta} {isEn ? 'pts vs press' : 'pts vs presse'}
                    </span>
                  </div>
                ) : stats.disillusionGame ? (
                  <div className="p-2 sm:p-2.5 rounded-xl bg-gradient-to-r from-rose-950/40 to-neutral-900/40 border border-rose-800/50 flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <TrendingDown className="w-3 h-3 text-rose-400 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-rose-300 block">
                          {isEn ? 'Critical Letdown (Harsher Look)' : 'Désillusion (Regard sévère)'}
                        </span>
                        <span className="text-[11px] font-semibold text-white truncate block">
                          « {stats.disillusionGame.game.title} » ({stats.disillusionGame.game.rating}/100)
                        </span>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-rose-400 text-xs shrink-0 ml-2">
                      {stats.disillusionGame.delta} {isEn ? 'pts vs press' : 'pts vs presse'}
                    </span>
                  </div>
                ) : null}
              </div>
            )}

            {/* Ruban Mon GOTY (si TGA utilisé / candidat) & Jeux en cours (année courante) */}
            {(showGotyOnCard || showPlayingOnCard) && format === 'story' && (
              <div className="relative z-10 my-1 shrink-0">
                <div
                  className={
                    showGotyOnCard && showPlayingOnCard
                      ? 'grid grid-cols-2 gap-2'
                      : 'grid grid-cols-1'
                  }
                >
                  {showGotyOnCard && resolvedGoty && (
                    <div className="p-2 rounded-xl bg-gradient-to-r from-amber-500/15 via-neutral-900/70 to-neutral-900/50 border border-amber-500/40 flex items-center gap-2 min-w-0">
                      {resolvedGoty.coverUrl && (
                        <img
                          src={resolvedGoty.coverUrl}
                          alt={resolvedGoty.title}
                          className="w-7 h-9 rounded-md object-cover shrink-0 border border-amber-400/50"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[9px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1 truncate">
                          <Crown className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">
                            {isEn ? `My ${selectedYear} GOTY` : `Mon GOTY ${selectedYear}`}
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-white truncate">
                          {resolvedGoty.title}
                        </div>
                      </div>
                    </div>
                  )}

                  {showPlayingOnCard && activePlayingGames.length > 0 && (
                    <div className="p-2 rounded-xl bg-gradient-to-r from-emerald-500/15 via-neutral-900/70 to-neutral-900/50 border border-emerald-500/35 flex items-center gap-2 min-w-0">
                      <div className="flex -space-x-2 shrink-0">
                        {activePlayingGames.slice(0, 2).map((g) => (
                          <img
                            key={g.id ?? g.igdbId}
                            src={g.coverUrl}
                            alt={g.title}
                            className="w-6 h-8 rounded-md object-cover border border-neutral-900"
                          />
                        ))}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1 truncate">
                          <Flame className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">
                            {isEn
                              ? `Playing (${activePlayingGames.length})`
                              : `En cours (${activePlayingGames.length})`}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-white truncate">
                          {activePlayingGames
                            .slice(0, 2)
                            .map((g) => g.title)
                            .join(', ')}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Filigrane officiel StageCleared */}
            <div
              className={`relative z-10 border-t ${
                isRetro ? 'border-cyan-400/50 text-cyan-200/80' : 'border-neutral-800/80 text-neutral-500'
              } flex items-center justify-between shrink-0 ${
                format === 'post' ? 'pt-1.5 text-[9px]' : 'pt-2.5 text-[10px]'
              }`}
            >
              <span>{isEn ? 'Generated on stagecleared.arkhworks.com' : 'Généré sur stagecleared.arkhworks.com'}</span>
              <span className={`font-mono ${isRetro ? 'text-amber-300 font-bold' : ''}`}>
                {isRetro ? 'STAGE CLEARED! • 16-BIT' : 'Local-First Gaming'}
              </span>
            </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()
      )}

      {/* Mode Stories interactif plein-écran façon Spotify Wrapped */}
      <WrappedStoriesModal
        open={storiesOpen}
        onClose={() => setStoriesOpen(false)}
        lang={resolvedLanguage}
        isExporting={isExporting}
        onExportPng={handleExportPng}
        onShareImage={handleCopyClipboard}
        data={{
          selectedYear,
          isCurrentYear,
          completedCount: stats.completedCount,
          totalHours: stats.totalHours,
          averageScore: stats.averageScore,
          topPlatform: stats.topPlatform,
          topGames: stats.top5Games,
          totemGame: stats.totemGame,
          disillusionGame: stats.disillusionGame,
          archetype,
          topGenres,
          peakMonth,
          resolvedGoty,
          playingGames: activePlayingGames,
          brandColorHex: activePalette.colorHex,
        }}
      />
    </div>
  );
}

import { useState, useRef, useMemo, useEffect } from 'react';
import { useCompletedGamesForYear } from '@/db/hooks';
import { captureElementToPng, downloadDataUrl, copyImageToClipboard } from '@/lib/export-image';
import { getRatingTier } from '@/lib/rating-utils';
import { useAppSettings, PRIMARY_PALETTES } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import { haptics } from '@/lib/haptics';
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
  totemGame: { game: UserGame; delta: number } | null;
  disillusionGame: { game: UserGame; delta: number } | null;
  gotyCandidates: UserGame[];
}

export function WrappedView() {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [format, setFormat] = useState<'story' | 'post'>('story');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  const { settings, updateSettings } = useAppSettings();
  const wrappedTheme = settings.wrappedTheme || 'dark';
  const wrappedShowHours = settings.wrappedShowHours !== false;
  const wrappedShowPlatform = settings.wrappedShowPlatform !== false;
  const wrappedShowDelta = settings.wrappedShowDelta !== false;
  const wrappedTopCount = settings.wrappedTopCount || 5;

  const activePalette = useMemo(() => {
    return PRIMARY_PALETTES.find((p) => p.id === settings.primaryColor) || PRIMARY_PALETTES[0];
  }, [settings.primaryColor]);

  const completedGames = useCompletedGamesForYear(selectedYear);
  const exportCardRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const [previewScale, setPreviewScale] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    const initialWidth = window.innerWidth - 32;
    const targetWidth = 540;
    return initialWidth < targetWidth ? Math.min(1, Math.max(0.4, initialWidth / targetWidth)) : 1;
  });

  useEffect(() => {
    const updateScale = () => {
      if (!previewContainerRef.current) return;
      const containerWidth = previewContainerRef.current.clientWidth;
      const targetWidth = format === 'post' ? BASE_POST_SIZE : BASE_STORY_WIDTH;
      if (containerWidth > 0 && containerWidth < targetWidth) {
        setPreviewScale(Math.min(1, Math.max(0.4, (containerWidth - 8) / targetWidth)));
      } else {
        setPreviewScale(1);
      }
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [format]);

  // Calcul des métriques statistiques de l'année
  const stats = useMemo<GameWrappedStats>(() => {
    if (!completedGames || completedGames.length === 0) {
      return {
        completedCount: 0,
        totalHours: 0,
        averageScore: 0,
        topPlatform: 'N/A',
        topGames: [],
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

    // Top ordonné par note joueur (selon le volume configuré : 3, 5 ou 10)
    const sortedByScore = [...completedGames].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    const topGames = sortedByScore.slice(0, wrappedTopCount);

    return {
      completedCount: completedGames.length,
      totalHours,
      averageScore: scoredCount > 0 ? Math.round(sumScore / scoredCount) : 0,
      topPlatform,
      topGames,
      totemGame: totemGame && totemGame.delta > 0 ? totemGame : null,
      disillusionGame: disillusionGame && disillusionGame.delta < -5 ? disillusionGame : null,
      gotyCandidates,
    };
  }, [completedGames, wrappedTopCount]);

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
      const dataUrl = await captureElementToPng(exportCardRef.current, {
        pixelRatio: 2,
        width: exportWidth,
        height: exportHeight,
      });
      const copied = await copyImageToClipboard(dataUrl);
      haptics.success();
      if (copied) {
        setCopyFeedback(isEn ? 'HD image copied to clipboard!' : 'Image HD copiée dans le presse-papier !');
      } else {
        downloadDataUrl(dataUrl, `stagecleared-wrapped-${selectedYear}-${format}.png`);
        setCopyFeedback(isEn ? 'Downloaded as PNG!' : 'Téléchargé en PNG !');
      }
      setTimeout(() => setCopyFeedback(null), 3000);
    } catch (err) {
      console.error('Erreur copie:', err);
      haptics.warning();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Barre d'outils et sélecteur d'année */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-card border border-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-brand" />
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              {t.wrapped.title}
            </h2>
            <Badge
              variant="outline"
              className="text-xs border-brand/30 bg-brand/10 text-brand font-semibold"
            >
              {isEn ? `Retrospective ${selectedYear}` : `Rétrospective ${selectedYear}`}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {isEn
              ? 'Generate and export your gaming stats as an ultra-high resolution visual card.'
              : 'Générez et exportez vos statistiques ludiques sous forme de carte visuelle ultra-haute résolution.'}
          </p>
        </div>

        {/* Sélecteur d'année & format */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border">
            {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
              <button
                key={y}
                onClick={() => {
                  haptics.selection();
                  setSelectedYear(y);
                }}
                className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  selectedYear === y
                    ? 'bg-card text-foreground font-semibold shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {y}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border">
            <button
              onClick={() => {
                haptics.selection();
                setFormat('story');
              }}
              className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors ${
                format === 'story'
                  ? 'bg-brand text-white font-semibold shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Story 9:16
            </button>
            <button
              onClick={() => {
                haptics.selection();
                setFormat('post');
              }}
              className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors ${
                format === 'post'
                  ? 'bg-brand text-white font-semibold shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Post 1:1
            </button>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={handleCopyClipboard}
            disabled={isExporting || stats.completedCount === 0}
            className="h-9 text-xs rounded-xl border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted flex items-center gap-1.5"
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
            className="h-9 text-xs rounded-xl bg-brand hover:brightness-110 text-white font-semibold flex items-center gap-1.5 shadow-md shadow-brand/20"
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

      {copyFeedback && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium text-center animate-in fade-in duration-200">
          ✨ {copyFeedback}
        </div>
      )}

      {/* Ruban de Personnalisation Graphique & Filtres de Contenu */}
      <div className="flex flex-col gap-3.5 p-3.5 sm:p-4 rounded-3xl bg-card border border-border shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Ambiance de fond */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="text-xs font-semibold text-foreground flex items-center gap-1.5 shrink-0">
              <Palette className="w-4 h-4 text-brand" />
              <span>{t.wrapped.themeTitle}</span>
            </div>

            <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border">
              <button
                type="button"
                onClick={() => {
                  haptics.selection();
                  updateSettings({ wrappedTheme: 'dark' });
                }}
                className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors ${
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
                  haptics.selection();
                  updateSettings({ wrappedTheme: 'brand' });
                }}
                className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors flex items-center gap-1.5 ${
                  wrappedTheme === 'brand'
                    ? 'bg-brand text-white font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-current shadow-xs" />
                <span>
                  {isEn
                    ? `Theme Color (${settings.primaryColor})`
                    : `Couleur Thème (${settings.primaryColor})`}
                </span>
              </button>
            </div>
          </div>

          {/* Nombre de jeux dans le Top */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="text-xs font-semibold text-foreground flex items-center gap-1.5 shrink-0">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>{t.wrapped.topCountTitle}</span>
            </div>

            <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border">
              {([3, 5, 10] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    updateSettings({ wrappedTopCount: count });
                  }}
                  className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors ${
                    wrappedTopCount === count
                      ? 'bg-foreground text-background font-semibold shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Top {count}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Filtres de contenu */}
        <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-border/60 text-xs flex-wrap">
          <div className="text-[11px] text-muted-foreground">
            {isEn ? 'Card display filters:' : 'Filtres d\'affichage sur la carte :'}
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <label className="flex items-center gap-2 cursor-pointer select-none text-muted-foreground hover:text-foreground">
              <Switch
                size="sm"
                checked={wrappedShowHours}
                onCheckedChange={(checked) => updateSettings({ wrappedShowHours: checked })}
                aria-label="Afficher ou masquer les heures de jeu"
              />
              <span>{isEn ? 'Playtime' : 'Temps de jeu'}</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer select-none text-muted-foreground hover:text-foreground">
              <Switch
                size="sm"
                checked={wrappedShowPlatform}
                onCheckedChange={(checked) => updateSettings({ wrappedShowPlatform: checked })}
                aria-label="Afficher ou masquer la plateforme reine"
              />
              <span>{isEn ? 'Top Platform' : 'Plateforme Reine'}</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer select-none text-muted-foreground hover:text-foreground">
              <Switch
                size="sm"
                checked={wrappedShowDelta}
                onCheckedChange={(checked) => updateSettings({ wrappedShowDelta: checked })}
                aria-label="Afficher ou masquer les divergences totem et désillusion"
              />
              <span>{isEn ? 'Totem & Letdown' : 'Totem & Désillusion'}</span>
            </label>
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
        <div ref={previewContainerRef} className="w-full flex justify-center p-1 sm:p-4 overflow-hidden">
          <div
            style={{
              width: format === 'post' ? `${BASE_POST_SIZE}px` : `${BASE_STORY_WIDTH}px`,
              height: format === 'post' ? `${BASE_POST_SIZE}px` : `${BASE_STORY_HEIGHT}px`,
              transform: previewScale < 1 ? `scale(${previewScale})` : undefined,
              transformOrigin: 'top center',
              marginBottom:
                previewScale < 1
                  ? `${-(1 - previewScale) * (format === 'post' ? BASE_POST_SIZE : BASE_STORY_HEIGHT)}px`
                  : undefined,
            }}
            className="shrink-0 transition-transform duration-200"
          >
            <div
              ref={exportCardRef}
              style={{
                width: format === 'post' ? `${BASE_POST_SIZE}px` : `${BASE_STORY_WIDTH}px`,
                height: format === 'post' ? `${BASE_POST_SIZE}px` : `${BASE_STORY_HEIGHT}px`,
                backgroundColor: '#09090b',
                backgroundImage:
                  wrappedTheme === 'brand'
                    ? `radial-gradient(ellipse at 50% -10%, ${activePalette.colorHex}99 0%, transparent 75%), radial-gradient(circle at 15% 95%, ${activePalette.colorHex}40 0%, transparent 50%), linear-gradient(135deg, #0a0a0f 0%, #111116 100%)`
                    : 'linear-gradient(135deg, #09090b 0%, #121217 50%, #09090b 100%)',
              }}
              className={`relative rounded-3xl bg-[#09090b] ${
                wrappedTheme === 'brand'
                  ? 'border-brand/40 shadow-2xl shadow-brand/15'
                  : 'border-neutral-800 shadow-2xl'
              } border ${
                format === 'story'
                  ? 'p-6 sm:p-7'
                  : 'p-4 sm:p-5'
              } overflow-hidden transition-all flex flex-col justify-between`}
            >
            {/* Effet d'arrière-plan Glowing Aura dynamique */}
            <div
              className="absolute top-0 right-0 w-80 h-80 rounded-full blur-3xl pointer-events-none transition-all duration-300"
              style={{
                backgroundColor:
                  wrappedTheme === 'brand'
                    ? `${activePalette.colorHex}30`
                    : 'rgba(99, 102, 241, 0.08)',
              }}
            />
            <div
              className="absolute bottom-0 left-0 w-80 h-80 rounded-full blur-3xl pointer-events-none transition-all duration-300"
              style={{
                backgroundColor:
                  wrappedTheme === 'brand'
                    ? `${activePalette.colorHex}20`
                    : 'rgba(168, 85, 247, 0.06)',
              }}
            />

            {/* En-tête de la carte Wrapped */}
            <div
              className={`relative z-10 flex items-center justify-between border-b border-neutral-800/80 ${
                format === 'post' ? 'pb-2.5 sm:pb-3' : 'pb-4'
              }`}
            >
              <div className="flex items-center gap-2 sm:gap-2.5">
                <div
                  className={`${
                    format === 'post' ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-8 h-8'
                  } rounded-xl flex items-center justify-center shadow-lg text-white`}
                  style={{
                    background:
                      wrappedTheme === 'brand'
                        ? 'var(--brand-gradient, linear-gradient(135deg, #6366f1, #a855f7))'
                        : 'linear-gradient(135deg, #6366f1, #9333ea)',
                  }}
                >
                  <Gamepad2
                    className={`${format === 'post' ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-4 h-4'} text-white`}
                  />
                </div>
                <div>
                  <div className="font-bold text-xs sm:text-sm tracking-tight text-white flex items-center gap-1.5">
                    <span>StageCleared</span>
                    <span className="text-[9px] sm:text-[10px] text-indigo-400 font-mono">WRAPPED</span>
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-neutral-400">
                    {isEn ? 'Player Retrospective' : 'Rétrospective Joueur'}
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div
                  className={`${
                    format === 'post' ? 'text-xl sm:text-2xl' : 'text-2xl'
                  } font-black tracking-tight text-transparent bg-clip-text font-mono`}
                  style={{
                    backgroundImage:
                      wrappedTheme === 'brand'
                        ? 'linear-gradient(to right, rgb(var(--brand-primary)), #e0e7ff, rgb(var(--brand-primary)))'
                        : 'linear-gradient(to right, #818cf8, #c084fc, #f472b6)',
                  }}
                >
                  {selectedYear}
                </div>
              </div>
            </div>

            {/* Grille de statistiques clés adaptative */}
            {(() => {
              const statsCount = 2 + (wrappedShowHours ? 1 : 0) + (wrappedShowPlatform ? 1 : 0);
              const gridColsClass =
                format === 'post'
                  ? statsCount === 4
                    ? 'grid-cols-4 gap-1.5 sm:gap-2 my-2 sm:my-2.5'
                    : statsCount === 3
                    ? 'grid-cols-3 gap-2 my-2 sm:my-2.5'
                    : 'grid-cols-2 gap-2.5 my-2 sm:my-2.5'
                  : statsCount === 4
                  ? 'grid-cols-2 gap-2.5 sm:gap-3 my-3.5'
                  : statsCount === 3
                  ? 'grid-cols-3 gap-2 sm:gap-2.5 my-3.5'
                  : 'grid-cols-2 gap-2.5 sm:gap-3 my-3.5';

              return (
                <div className={`relative z-10 grid ${gridColsClass}`}>
                  <div
                    className={`${
                      format === 'post' || statsCount === 3 ? 'p-2 sm:p-2.5 rounded-xl' : 'p-3.5 rounded-2xl'
                    } bg-neutral-900/60 border border-neutral-800/80 backdrop-blur-md`}
                  >
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'text-[10px]' : 'text-[11px]'
                      } text-neutral-400 flex items-center gap-1 sm:gap-1.5`}
                    >
                      <CheckCircle2
                        className={`${format === 'post' || statsCount === 3 ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-blue-400`}
                      />
                      <span className="truncate">{t.wrapped.statsCompleted}</span>
                    </div>
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'text-lg sm:text-xl' : 'text-2xl'
                      } font-black text-white mt-0.5 sm:mt-1`}
                    >
                      {stats.completedCount}
                    </div>
                  </div>

                  {wrappedShowHours && (
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'p-2 sm:p-2.5 rounded-xl' : 'p-3.5 rounded-2xl'
                      } bg-neutral-900/60 border border-neutral-800/80 backdrop-blur-md`}
                    >
                      <div
                        className={`${
                          format === 'post' || statsCount === 3 ? 'text-[10px]' : 'text-[11px]'
                        } text-neutral-400 flex items-center gap-1 sm:gap-1.5`}
                      >
                        <Clock
                          className={`${format === 'post' || statsCount === 3 ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-purple-400`}
                        />
                        <span className="truncate">{t.wrapped.statsHours}</span>
                      </div>
                      <div
                        className={`${
                          format === 'post' || statsCount === 3 ? 'text-lg sm:text-xl' : 'text-2xl'
                        } font-black text-white mt-0.5 sm:mt-1`}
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

                  <div
                    className={`${
                      format === 'post' || statsCount === 3 ? 'p-2 sm:p-2.5 rounded-xl' : 'p-3.5 rounded-2xl'
                    } bg-neutral-900/60 border border-neutral-800/80 backdrop-blur-md`}
                  >
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'text-[10px]' : 'text-[11px]'
                      } text-neutral-400 flex items-center gap-1 sm:gap-1.5`}
                    >
                      <Flame
                        className={`${format === 'post' || statsCount === 3 ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-emerald-400`}
                      />
                      <span className="truncate">{t.wrapped.statsAvgRating}</span>
                    </div>
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'text-lg sm:text-xl' : 'text-2xl'
                      } font-black text-white mt-0.5 sm:mt-1`}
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
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'p-2 sm:p-2.5 rounded-xl' : 'p-3.5 rounded-2xl'
                      } bg-neutral-900/60 border border-neutral-800/80 backdrop-blur-md`}
                    >
                      <div
                        className={`${
                          format === 'post' || statsCount === 3 ? 'text-[10px]' : 'text-[11px]'
                        } text-neutral-400 flex items-center gap-1 sm:gap-1.5`}
                      >
                        <Gamepad2
                          className={`${format === 'post' || statsCount === 3 ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-amber-400`}
                        />
                        <span className="truncate">{t.wrapped.queenPlatformTitle}</span>
                      </div>
                      <div
                        className={`${
                          format === 'post' || statsCount === 3 ? 'text-xs sm:text-sm' : 'text-base sm:text-lg'
                        } font-bold text-white mt-0.5 sm:mt-1 truncate`}
                      >
                        {stats.topPlatform}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Top Jeux de l'année */}
            <div
              className={`relative z-10 flex-1 ${
                format === 'post' ? 'my-1 sm:my-1.5' : 'my-2'
              } space-y-1.5 sm:space-y-2`}
            >
              <div className="text-xs font-bold text-neutral-300 tracking-wider uppercase flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {isEn
                    ? `Top ${stats.topGames.length} Games`
                    : `Top ${stats.topGames.length} ${
                        stats.topGames.length === 1 ? 'du Jeu' : 'des Jeux'
                      }`}
                </span>
              </div>

              {/* Rendu en grille 2 colonnes pour Top 10 en format carré 1:1 */}
              {format === 'post' && stats.topGames.length > 5 ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {stats.topGames.map((game, idx) => {
                    const tier = getRatingTier(game.rating);
                    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : null;
                    return (
                      <div
                        key={game.id}
                        className="flex items-center justify-between p-1.5 rounded-xl bg-neutral-900/50 border border-neutral-800/60 min-w-0"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[10px] sm:text-xs font-bold text-neutral-400 w-4 shrink-0 text-center">
                            {medal || `#${idx + 1}`}
                          </span>
                          <img
                            src={game.coverUrl}
                            alt={game.title}
                            className="w-6 h-8 sm:w-7 sm:h-9 object-cover rounded bg-neutral-800 shrink-0 shadow-xs"
                          />
                          <div className="min-w-0">
                            <h5 className="font-medium text-[11px] sm:text-xs text-white truncate max-w-[85px] sm:max-w-[120px]">
                              {game.title}
                            </h5>
                            <span className="text-[9px] text-neutral-400 block truncate">
                              {game.platform}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center shrink-0 ml-1">
                          <span className={`text-[10px] sm:text-xs font-bold font-mono ${tier.text}`}>
                            {game.rating}
                            <span className="text-[8px] sm:text-[9px] opacity-70">/100</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Rendu 1 colonne (Story ou Post <= 5 jeux) */
                <div className={format === 'post' ? 'space-y-1 sm:space-y-1.5' : 'space-y-1.5'}>
                  {stats.topGames.map((game, idx) => {
                    const tier = getRatingTier(game.rating);
                    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : null;
                    return (
                      <div
                        key={game.id}
                        className={`flex items-center justify-between ${
                          format === 'post' ? 'p-1.5 sm:p-2' : 'p-2'
                        } rounded-xl bg-neutral-900/40 border border-neutral-800/60`}
                      >
                        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                          <span className="font-mono text-xs font-bold text-neutral-400 w-5 shrink-0 text-center">
                            {medal || `#${idx + 1}`}
                          </span>
                          <img
                            src={game.coverUrl}
                            alt={game.title}
                            className={`${
                              format === 'post' ? 'w-7 h-10' : 'w-8 h-11'
                            } object-cover rounded bg-neutral-800 shrink-0 shadow-xs`}
                          />
                          <div className="min-w-0">
                            <h5 className="font-medium text-xs text-white truncate max-w-[170px] sm:max-w-[260px]">
                              {game.title}
                            </h5>
                            <span className="text-[10px] text-neutral-400">{game.platform}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`text-xs font-bold font-mono ${tier.text}`}>
                            {game.rating}/100
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Jeu Totem & Divergence Critique */}
            {wrappedShowDelta && (stats.totemGame || stats.disillusionGame) && (
              format === 'post' && stats.totemGame && stats.disillusionGame ? (
                /* Mode compact côte-à-côte pour le format carré 1:1 */
                <div className="relative z-10 grid grid-cols-2 gap-1.5 sm:gap-2 my-1">
                  <div className="p-2 sm:p-2.5 rounded-xl bg-gradient-to-r from-emerald-950/40 to-neutral-900/40 border border-emerald-800/50 min-w-0">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-emerald-300 flex items-center gap-1 truncate">
                        <Heart className="w-2.5 h-2.5 fill-current text-rose-500 shrink-0" />
                        <span className="truncate">{isEn ? 'Totem' : 'Totem'}</span>
                      </span>
                      <span className="font-mono font-bold text-emerald-400 text-[10px] shrink-0">
                        +{stats.totemGame.delta} {isEn ? 'pts' : 'pts'}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-white mt-0.5 truncate">
                      « {stats.totemGame.game.title} »
                    </div>
                  </div>

                  <div className="p-2 sm:p-2.5 rounded-xl bg-gradient-to-r from-rose-950/40 to-neutral-900/40 border border-rose-800/50 min-w-0">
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
              ) : (
                /* Mode standard pour format Story ou si un seul élément est présent */
                <>
                  {stats.totemGame && (
                    <div className="relative z-10 p-2.5 sm:p-3 rounded-2xl bg-gradient-to-r from-emerald-950/40 to-neutral-900/40 border border-emerald-800/50 my-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-emerald-300 flex items-center gap-1">
                          <Heart className="w-3 h-3 fill-current text-rose-500" />{' '}
                          {isEn ? 'Totem Game (Sleeper Hit)' : 'Jeu Totem (Coup de cœur marginal)'}
                        </span>
                        <span className="font-mono font-bold text-emerald-400">
                          +{stats.totemGame.delta} {isEn ? 'pts vs press' : 'pts vs presse'}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-white mt-0.5 truncate">
                        « {stats.totemGame.game.title} » ({stats.totemGame.game.rating}/100)
                      </div>
                    </div>
                  )}

                  {stats.disillusionGame && (
                    <div className="relative z-10 p-2.5 sm:p-3 rounded-2xl bg-gradient-to-r from-rose-950/40 to-neutral-900/40 border border-rose-800/50 my-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-rose-300 flex items-center gap-1">
                          <TrendingDown className="w-3 h-3 text-rose-400" />{' '}
                          {isEn ? 'Critical Letdown (Harsher Look)' : 'Désillusion (Regard sévère)'}
                        </span>
                        <span className="font-mono font-bold text-rose-400">
                          {stats.disillusionGame.delta} {isEn ? 'pts vs press' : 'pts vs presse'}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-white mt-0.5 truncate">
                        « {stats.disillusionGame.game.title} » ({stats.disillusionGame.game.rating}/100)
                      </div>
                    </div>
                  )}
                </>
              )
            )}

            {/* Filigrane officiel StageCleared */}
            <div
              className={`relative z-10 border-t border-neutral-800/80 flex items-center justify-between text-neutral-500 ${
                format === 'post' ? 'pt-2 text-[10px]' : 'pt-3 text-[11px]'
              }`}
            >
              <span>{isEn ? 'Generated on StageCleared.com' : 'Généré sur StageCleared.com'}</span>
              <span className="font-mono">Local-First Gaming</span>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}

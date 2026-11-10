import { useState, useRef, useMemo, useEffect } from 'react';
import { useCompletedGamesForYear, useUserGames } from '@/db/hooks';
import { captureElementToPng, downloadDataUrl, copyImageToClipboard } from '@/lib/export-image';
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

  const { settings, updateSettings } = useAppSettings();
  const wrappedTheme = settings.wrappedTheme || 'dark';
  const wrappedShowHours = settings.wrappedShowHours !== false;
  const wrappedShowPlatform = settings.wrappedShowPlatform !== false;
  const wrappedShowDelta = settings.wrappedShowDelta !== false;

  // Règle d'or : Format Story 9:16 = Top 5 centré • Format Post 1:1 = Top 3 carré
  const effectiveTopCount = format === 'post' ? 3 : 5;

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

    // Top ordonné par note joueur (Story: Top 5, Post: Top 3)
    const sortedByScore = [...completedGames].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    const topGames = sortedByScore.slice(0, effectiveTopCount);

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
  }, [completedGames, effectiveTopCount]);

  // Profil ludique / Gamer Persona calculé dynamiquement
  const gamerPersona = useMemo(() => {
    if (stats.completedCount === 0) return null;
    if (stats.averageScore >= 85) {
      return {
        title: isEn ? 'Demanding Connoisseur' : 'Esthète Exigeant',
        emoji: '💎',
        colorClass: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
      };
    }
    if (stats.completedCount >= 8) {
      return {
        title: isEn ? 'Elite Finisher' : 'Finisher d’Élite',
        emoji: '🏆',
        colorClass: 'border-purple-500/40 bg-purple-500/10 text-purple-300',
      };
    }
    if (stats.totalHours >= 80) {
      return {
        title: isEn ? 'Epic Explorer' : 'Grand Aventurier',
        emoji: '🧭',
        colorClass: 'border-blue-500/40 bg-blue-500/10 text-blue-300',
      };
    }
    if (stats.totemGame && stats.totemGame.delta >= 10) {
      return {
        title: isEn ? 'Sleeper Hit Hunter' : 'Dénicheur de Pépites',
        emoji: '❤️',
        colorClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
      };
    }
    return {
      title: isEn ? 'Enlightened Gamer' : 'Joueur Passionné',
      emoji: '✨',
      colorClass: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300',
    };
  }, [stats, isEn]);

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
          {/* Sélecteur dynamique d'années issues de la ludothèque */}
          <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border max-w-[200px] sm:max-w-[260px] overflow-x-auto no-scrollbar">
            {availableYears.map((y) => (
              <button
                key={y}
                onClick={() => {
                  haptics.selection();
                  setUserSelectedYear(y);
                }}
                className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors shrink-0 ${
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

          {/* Indicateur de gabarit automatique selon le format */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/60 px-3 py-1.5 rounded-xl border border-border/60">
            <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="font-medium text-foreground">
              {format === 'story'
                ? isEn ? 'Story 9:16 : Top 5 Centered' : 'Story 9:16 : Top 5 Centré'
                : isEn ? 'Post 1:1 : Square Top 3' : 'Post 1:1 : Top 3 Carré'}
            </span>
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

      {/* Guide des Profils Joueurs (Gamer Persona) & Règles d'Attribution */}
      <div className="rounded-3xl bg-card border border-border p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand shrink-0" />
            <h3 className="text-sm font-bold text-foreground">
              {isEn ? 'Gamer Persona Rules & Honorific Titles' : 'Règles des Profils Joueurs & Titres Honorifiques'}
            </h3>
          </div>
          {gamerPersona && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground text-[11px]">
                {isEn ? `Title unlocked for ${selectedYear} :` : `Titre débloqué pour ${selectedYear} :`}
              </span>
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${gamerPersona.colorClass} shadow-xs`}>
                <span>{gamerPersona.emoji}</span>
                <span>{gamerPersona.title}</span>
              </span>
            </div>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          {isEn
            ? 'Your Gamer Persona badge on the Wrapped card is automatically evaluated based on your annual gaming stats:'
            : 'Le badge Gamer Persona de votre carte Wrapped est calculé automatiquement selon vos statistiques de l\'année :'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
          {/* 1. Esthète Exigeant */}
          <div
            className={`p-3 rounded-2xl border transition-all ${
              gamerPersona?.title === (isEn ? 'Demanding Connoisseur' : 'Esthète Exigeant')
                ? 'border-amber-500/60 bg-amber-500/10 ring-1 ring-amber-500/40 shadow-xs'
                : 'border-border/60 bg-muted/30 hover:border-border'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                <span>💎</span>
                <span>{isEn ? 'Demanding Connoisseur' : 'Esthète Exigeant'}</span>
              </span>
              <span className="text-[11px] font-mono font-bold text-amber-500">
                Moyenne ≥ 85/100
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5">
              {isEn
                ? 'Average score ≥ 85/100 → (Only true masterpieces make the cut)'
                : 'Moyenne ≥ 85/100 → (Seuls les chefs-d\'œuvre trouvent grâce)'}
            </p>
          </div>

          {/* 2. Finisher d'Élite */}
          <div
            className={`p-3 rounded-2xl border transition-all ${
              gamerPersona?.title === (isEn ? 'Elite Finisher' : 'Finisher d’Élite')
                ? 'border-purple-500/60 bg-purple-500/10 ring-1 ring-purple-500/40 shadow-xs'
                : 'border-border/60 bg-muted/30 hover:border-border'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                <span>🏆</span>
                <span>{isEn ? 'Elite Finisher' : 'Finisher d\'Élite'}</span>
              </span>
              <span className="text-[11px] font-mono font-bold text-purple-400">
                Complétions ≥ 8
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5">
              {isEn
                ? 'Completions ≥ 8 games → (Nothing left uncompleted)'
                : 'Complétions ≥ 8 → (Infatigable dompteur de génériques)'}
            </p>
          </div>

          {/* 3. Grand Aventurier */}
          <div
            className={`p-3 rounded-2xl border transition-all ${
              gamerPersona?.title === (isEn ? 'Epic Explorer' : 'Grand Aventurier')
                ? 'border-blue-500/60 bg-blue-500/10 ring-1 ring-blue-500/40 shadow-xs'
                : 'border-border/60 bg-muted/30 hover:border-border'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                <span>🧭</span>
                <span>{isEn ? 'Epic Explorer' : 'Grand Aventurier'}</span>
              </span>
              <span className="text-[11px] font-mono font-bold text-blue-400">
                Heures ≥ 80 h
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5">
              {isEn
                ? 'Playtime ≥ 80 h → (Grand adventurer across virtual worlds)'
                : 'Heures de jeu ≥ 80 h → (Grand aventurier des mondes virtuels)'}
            </p>
          </div>

          {/* 4. Dénicheur de Pépites */}
          <div
            className={`p-3 rounded-2xl border transition-all ${
              gamerPersona?.title === (isEn ? 'Sleeper Hit Hunter' : 'Dénicheur de Pépites')
                ? 'border-emerald-500/60 bg-emerald-500/10 ring-1 ring-emerald-500/40 shadow-xs'
                : 'border-border/60 bg-muted/30 hover:border-border'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                <span>❤️</span>
                <span>{isEn ? 'Sleeper Hit Hunter' : 'Dénicheur de Pépites'}</span>
              </span>
              <span className="text-[11px] font-mono font-bold text-emerald-400">
                Totem Δ ≥ 10 pts
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5">
              {isEn
                ? 'Totem Δ ≥ 10 pts → (Championing hidden gems over critic consensus)'
                : 'Totem Δ ≥ 10 pts → (Trésors loin de la doxa critique)'}
            </p>
          </div>

          {/* 5. Joueur Passionné */}
          <div
            className={`p-3 rounded-2xl border transition-all sm:col-span-2 lg:col-span-2 ${
              gamerPersona?.title === (isEn ? 'Enlightened Gamer' : 'Joueur Passionné')
                ? 'border-indigo-500/60 bg-indigo-500/10 ring-1 ring-indigo-500/40 shadow-xs'
                : 'border-border/60 bg-muted/30 hover:border-border'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                <span>✨</span>
                <span>{isEn ? 'Passionate Gamer' : 'Joueur Passionné'}</span>
              </span>
              <span className="text-[11px] font-mono font-bold text-indigo-400">
                Profil Équilibré
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5">
              {isEn
                ? 'Balanced profile → (A rich year full of varied gaming discoveries)'
                : 'Équilibré → (Une année riche, éclectique et passionnée)'}
            </p>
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

            {/* Effet Cinématique : Halo diffus de la jaquette du jeu #1 */}
            {stats.topGames[0]?.coverUrl && (
              <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-20 transition-opacity duration-300">
                <img
                  src={stats.topGames[0].coverUrl}
                  alt=""
                  className="w-full h-full object-cover blur-3xl scale-125 saturate-150"
                  crossOrigin="anonymous"
                />
                <div className="absolute inset-0 bg-neutral-950/70" />
              </div>
            )}

            {/* En-tête de la carte Wrapped */}
            <div
              className={`relative z-10 flex items-center justify-between border-b border-neutral-800/80 ${
                format === 'post' ? 'pb-2.5' : 'pb-3.5'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`${
                    format === 'post' ? 'w-8 h-8' : 'w-9 h-9'
                  } rounded-xl flex items-center justify-center shadow-lg text-white shrink-0`}
                  style={{
                    background:
                      wrappedTheme === 'brand'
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
                    <span>StageCleared</span>
                    <span className="text-[9px] sm:text-[10px] text-indigo-400 font-mono">WRAPPED</span>
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-neutral-400">
                    {isEn ? 'Player Retrospective' : 'Rétrospective Joueur'}
                  </div>
                  {gamerPersona && (
                    <div className="mt-1 flex items-center">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${gamerPersona.colorClass} shadow-xs`}>
                        <span>{gamerPersona.emoji}</span>
                        <span>{gamerPersona.title}</span>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="text-right">
                <div
                  className={`${
                    format === 'post' ? 'text-2xl' : 'text-3xl'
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
                <div className="text-[9px] text-neutral-400 font-mono tracking-wider uppercase mt-0.5">
                  {format === 'story' ? 'Story 9:16' : 'Post 1:1'}
                </div>
              </div>
            </div>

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
                  ? 'grid-cols-2 gap-2.5 my-3'
                  : statsCount === 3
                  ? 'grid-cols-3 gap-2.5 my-3'
                  : 'grid-cols-2 gap-2.5 my-3';

              return (
                <div className={`relative z-10 grid ${gridColsClass}`}>
                  <div
                    className={`${
                      format === 'post' || statsCount === 3 ? 'p-2 rounded-xl' : 'p-3 rounded-2xl'
                    } bg-neutral-900/60 border border-neutral-800/80 backdrop-blur-md`}
                  >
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
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'p-2 rounded-xl' : 'p-3 rounded-2xl'
                      } bg-neutral-900/60 border border-neutral-800/80 backdrop-blur-md`}
                    >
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

                  <div
                    className={`${
                      format === 'post' || statsCount === 3 ? 'p-2 rounded-xl' : 'p-3 rounded-2xl'
                    } bg-neutral-900/60 border border-neutral-800/80 backdrop-blur-md`}
                  >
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
                    <div
                      className={`${
                        format === 'post' || statsCount === 3 ? 'p-2 rounded-xl' : 'p-3 rounded-2xl'
                      } bg-neutral-900/60 border border-neutral-800/80 backdrop-blur-md`}
                    >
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
              className={`relative z-10 flex-1 flex flex-col justify-center my-auto ${
                format === 'post' ? 'py-1 space-y-1.5' : 'py-2 space-y-2.5'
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

              <div className={format === 'post' ? 'space-y-1.5' : 'space-y-2.5'}>
                {stats.topGames.map((game, idx) => {
                  const isFirst = idx === 0;
                  const isSecond = idx === 1;
                  const isThird = idx === 2;

                  return (
                    <div
                      key={game.id}
                      className={`flex items-center justify-between ${
                        format === 'post' ? 'p-2 rounded-xl' : 'p-2.5 sm:p-3 rounded-2xl'
                      } border transition-all ${
                        isFirst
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
                            format === 'post' ? 'w-8 h-11' : 'w-11 h-15 sm:w-12 sm:h-16'
                          } rounded-xl overflow-hidden shrink-0 shadow-md border ${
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
                              crossOrigin="anonymous"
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

            {/* Filigrane officiel StageCleared */}
            <div
              className={`relative z-10 border-t border-neutral-800/80 flex items-center justify-between text-neutral-500 shrink-0 ${
                format === 'post' ? 'pt-1.5 text-[9px]' : 'pt-2.5 text-[10px]'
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

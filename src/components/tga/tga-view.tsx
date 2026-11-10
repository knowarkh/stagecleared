import { useState, useRef } from 'react';
import tgaData from '@/data/tga-nominees.json';
import { useTgaPredictions } from '@/db/hooks';
import { saveTgaPrediction } from '@/db/operations';
import { captureElementToPng, downloadDataUrl, copyImageToClipboard } from '@/lib/export-image';
import { useTranslation } from '@/lib/i18n';
import { haptics } from '@/lib/haptics';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Trophy,
  Sparkles,
  Heart,
  Eye,
  Download,
  Share2,
  CheckCircle2,
  XCircle,
  Loader2,
  Flame,
} from 'lucide-react';

interface TgaCategory {
  slug: string;
  name: string;
  description: string;
  nominees: Array<{
    igdbId: number;
    title: string;
    coverUrl: string;
    releaseYear: number;
    winner?: boolean;
  }>;
}

export function TgaView() {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const currentYear = tgaData.year || 2026;
  const categories = tgaData.categories as TgaCategory[];
  const predictions = useTgaPredictions(currentYear);

  const [ceremonyMode, setCeremonyMode] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // Référence DOM pour l'export HD de la grille
  const exportRef = useRef<HTMLDivElement>(null);

  // Transformation des pronostics en map par slug de catégorie
  const predictionsMap = new Map(
    predictions?.map((p) => [p.categorySlug, p]) || []
  );

  const handleVote = async (
    categorySlug: string,
    type: 'favorite' | 'prediction',
    gameId: number
  ) => {
    // Si la même option est déjà cochée, on peut désélectionner
    const current = predictionsMap.get(categorySlug);
    const newFavorite =
      type === 'favorite'
        ? current?.favoriteGameId === gameId
          ? undefined
          : gameId
        : current?.favoriteGameId;

    const newPredicted =
      type === 'prediction'
        ? current?.predictedGameId === gameId
          ? undefined
          : gameId
        : current?.predictedGameId;

    await saveTgaPrediction({
      categorySlug,
      year: currentYear,
      favoriteGameId: newFavorite,
      predictedGameId: newPredicted,
    });

    haptics.vote();
  };

  // Calcul du score en mode cérémonie
  let correctCount = 0;
  let totalEvaluated = 0;

  for (const cat of categories) {
    const winner = cat.nominees.find((n) => n.winner);
    const pred = predictionsMap.get(cat.slug);
    if (winner && pred?.predictedGameId) {
      totalEvaluated++;
      if (pred.predictedGameId === winner.igdbId) {
        correctCount++;
      }
    }
  }

  const accuracyPct =
    totalEvaluated > 0 ? Math.round((correctCount / totalEvaluated) * 100) : 0;

  const handleExportPng = async () => {
    if (!exportRef.current) return;
    setIsExporting(true);
    try {
      const dataUrl = await captureElementToPng(exportRef.current, {
        fileName: `stagecleared-tga-${currentYear}`,
        pixelRatio: 2,
      });
      downloadDataUrl(dataUrl, `stagecleared-tga-${currentYear}.png`);
      haptics.success();
    } catch (err) {
      console.error('Erreur export TGA:', err);
      haptics.warning();
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyClipboard = async () => {
    if (!exportRef.current) return;
    setIsExporting(true);
    try {
      const dataUrl = await captureElementToPng(exportRef.current, { pixelRatio: 2 });
      const copied = await copyImageToClipboard(dataUrl);
      haptics.success();
      if (copied) {
        setCopyFeedback(isEn ? 'Image copied to clipboard!' : 'Image copiée dans le presse-papier !');
      } else {
        downloadDataUrl(dataUrl, `stagecleared-tga-${currentYear}.png`);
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
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* En-tête de section TGA */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-card border border-border shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-500" />
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              The Game Awards {currentYear}
            </h2>
            <Badge
              variant="outline"
              className="text-xs border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold"
            >
              {isEn ? 'Official Voting' : 'Élection Officielle'}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground max-w-xl">
            {isEn ? (
              <>
                Vote on two axes: your <strong>Heart Pick</strong> (your personal favorite) and your{' '}
                <strong>Predicted Winner</strong> (who will take the trophy).
              </>
            ) : (
              <>
                Votez selon deux axes : votre <strong>Coup de Cœur</strong> (votre jeu préféré) et votre{' '}
                <strong>Pronostic Vainqueur</strong> (qui remportera la statuette).
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Toggle Mode Cérémonie */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setCeremonyMode((prev) => !prev)}
            className={`h-9 text-xs rounded-xl flex items-center gap-2 transition-all ${
              ceremonyMode
                ? 'bg-amber-500 text-neutral-950 font-bold border-amber-400 shadow-md shadow-amber-500/20'
                : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>
              {ceremonyMode
                ? isEn
                  ? 'Ceremony Mode Active'
                  : 'Mode Cérémonie Actif'
                : isEn
                ? 'Enable Ceremony Mode'
                : 'Activer Mode Cérémonie'}
            </span>
          </Button>

          {/* Export Graphique HD */}
          <Button
            size="sm"
            variant="outline"
            onClick={handleCopyClipboard}
            disabled={isExporting}
            className="h-9 text-xs rounded-xl border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted flex items-center gap-1.5"
            title={isEn ? 'Copy image to clipboard' : 'Copier l\'image dans le presse-papier'}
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
            disabled={isExporting}
            className="h-9 text-xs rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold flex items-center gap-1.5 shadow-md shadow-amber-500/20"
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{isEn ? 'HD Grid Export' : 'Export Image HD'}</span>
          </Button>
        </div>
      </div>

      {copyFeedback && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium text-center animate-in fade-in duration-200">
          ✨ {copyFeedback}
        </div>
      )}

      {/* Bannière récapitulative Mode Cérémonie */}
      {ceremonyMode && (
        <div className="p-5 rounded-2xl bg-card border border-amber-500/40 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="text-base font-bold text-foreground flex items-center gap-2">
                {t.tga.accuracyRate(accuracyPct)}
              </div>
              <p className="text-xs text-muted-foreground">
                {t.tga.scoreSummary(correctCount, totalEvaluated)}
              </p>
            </div>
          </div>

          <div className="text-xs text-muted-foreground flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              <span>{isEn ? 'Correct prediction' : 'Pronostic gagnant'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
              <span>{isEn ? 'Missed prediction' : 'Pronostic manqué'}</span>
            </div>
          </div>
        </div>
      )}

      {/* Grille des Catégories (capturable pour export image) */}
      <div
        ref={exportRef}
        className="space-y-10 p-3 sm:p-5 rounded-3xl bg-card border border-border shadow-sm dark:bg-neutral-950/90 dark:border-neutral-800/80"
      >
        {categories.map((category) => {
          const userPred = predictionsMap.get(category.slug);
          const officialWinner = category.nominees.find((n) => n.winner);

          return (
            <div
              key={category.slug}
              className="p-5 sm:p-6 rounded-3xl border border-border bg-muted/40 dark:bg-neutral-900/30 dark:border-neutral-800/80 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border dark:border-neutral-800/80 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-foreground tracking-tight flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                    {category.name}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{category.description}</p>
                </div>

                {ceremonyMode && officialWinner && (
                  <Badge
                    variant="outline"
                    className="text-xs border-amber-500/50 bg-amber-500/10 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300 flex items-center gap-1 self-start sm:self-auto font-semibold"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-500" /> {isEn ? 'Winner' : 'Vainqueur'} : {officialWinner.title}
                  </Badge>
                )}
              </div>

              {/* Liste des Nommés */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                {category.nominees.map((nominee) => {
                  const isFavorite = userPred?.favoriteGameId === nominee.igdbId;
                  const isPredicted = userPred?.predictedGameId === nominee.igdbId;
                  const isWinner = nominee.winner === true;

                  let borderClass = 'border-border bg-card dark:border-neutral-800/80 dark:bg-neutral-900/40 shadow-xs';
                  if (ceremonyMode) {
                    if (isWinner) {
                      borderClass = 'border-amber-500/80 bg-amber-500/15 dark:bg-amber-950/20 shadow-md shadow-amber-500/10';
                    } else if (isPredicted && !isWinner) {
                      borderClass = 'border-rose-500/50 bg-rose-500/5 dark:border-rose-900/80 dark:bg-rose-950/10 opacity-75';
                    }
                  } else if (isFavorite || isPredicted) {
                    borderClass = 'border-brand/70 bg-brand/5 dark:border-indigo-500/60 dark:bg-neutral-900/80 shadow-xs';
                  }

                  return (
                    <div
                      key={nominee.igdbId}
                      className={`relative flex flex-col rounded-2xl border ${borderClass} overflow-hidden transition-all`}
                    >
                      {/* Image de jaquette */}
                      <div className="relative aspect-[3/4] w-full bg-muted dark:bg-neutral-900 overflow-hidden">
                        <img
                          src={nominee.coverUrl}
                          alt={nominee.title}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />

                        {/* Badges de vote actif */}
                        <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between pointer-events-none">
                          {isFavorite && (
                            <span className="p-1 rounded-md bg-rose-600/90 text-white shadow-md">
                              <Heart className="w-3 h-3 fill-current" />
                            </span>
                          )}
                          {isPredicted && (
                            <span className="p-1 rounded-md bg-amber-500/90 text-neutral-950 font-bold shadow-md ml-auto">
                              <Trophy className="w-3 h-3 fill-current" />
                            </span>
                          )}
                        </div>

                        {/* Badge Gagnant en Mode Cérémonie */}
                        {ceremonyMode && isWinner && (
                          <div className="absolute inset-x-0 bottom-0 py-1 bg-amber-500 text-neutral-950 text-[10px] font-bold text-center tracking-wider uppercase flex items-center justify-center gap-1 shadow-sm">
                            <Trophy className="w-3 h-3" /> {isEn ? 'TGA Winner' : 'Lauréat TGA'}
                          </div>
                        )}
                      </div>

                      {/* Infos et boutons de vote */}
                      <div className="p-2.5 flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="font-semibold text-xs text-foreground line-clamp-1" title={nominee.title}>
                            {nominee.title}
                          </h4>
                          <span className="text-[10px] text-muted-foreground">{nominee.releaseYear}</span>
                        </div>

                        {/* Boutons Double-Vote (masqués en export si souhaité) */}
                        <div className="mt-2.5 pt-2 border-t border-border/70 dark:border-neutral-800/60 flex items-center gap-1" data-export-ignore="true">
                          <button
                            onClick={() => handleVote(category.slug, 'favorite', nominee.igdbId)}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 transition-all ${
                              isFavorite
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-muted text-muted-foreground hover:text-rose-600 dark:hover:text-rose-300 hover:bg-muted/80'
                            }`}
                            title={t.tga.heartPick}
                          >
                            <Heart className={`w-3 h-3 ${isFavorite ? 'fill-current' : ''}`} />
                            <span className="hidden sm:inline">{isEn ? 'Heart' : 'Cœur'}</span>
                          </button>

                          <button
                            onClick={() => handleVote(category.slug, 'prediction', nominee.igdbId)}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 transition-all ${
                              isPredicted
                                ? 'bg-amber-500 text-neutral-950 shadow-xs font-bold'
                                : 'bg-muted text-muted-foreground hover:text-amber-600 dark:hover:text-amber-300 hover:bg-muted/80'
                            }`}
                            title={t.tga.predictionPick}
                          >
                            <Trophy className={`w-3 h-3 ${isPredicted ? 'fill-current' : ''}`} />
                            <span className="hidden sm:inline">{isEn ? 'Bet' : 'Pari'}</span>
                          </button>
                        </div>

                        {/* Indicateur résultat en mode cérémonie */}
                        {ceremonyMode && isPredicted && (
                          <div className="mt-2 pt-1 text-[10px] font-bold flex items-center justify-center gap-1">
                            {isWinner ? (
                              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> {isEn ? 'Correct (+1)' : 'Exact (+1)'}
                              </span>
                            ) : (
                              <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1">
                                <XCircle className="w-3 h-3" /> {isEn ? 'Missed' : 'Manqué'}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Filigrane d'exportation officiel */}
        <div className="pt-4 border-t border-border dark:border-neutral-900 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
          <Flame className="w-3.5 h-3.5 text-amber-500" />
          <span>
            {isEn
              ? `TGA ${currentYear} Prediction Grid • Generated on StageCleared.com`
              : `Grille pronostics TGA ${currentYear} • Généré sur StageCleared.com`}
          </span>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { haptics } from '@/lib/haptics';
import type { UserGame } from '@/types/game';
import type {
  GamerArchetype,
  GenreShare,
  PeakMonthInfo,
  ResolvedGotyPick,
  ResolvedLanguage,
} from '@/lib/wrapped-analytics';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Trophy,
  Clock,
  Flame,
  Gamepad2,
  Sparkles,
  Heart,
  TrendingDown,
  Download,
  Share2,
  Calendar,
  Crown,
} from 'lucide-react';

export interface WrappedStoriesData {
  selectedYear: number;
  isCurrentYear: boolean;
  completedCount: number;
  totalHours: number;
  averageScore: number;
  topPlatform: string;
  topGames: UserGame[];
  totemGame: { game: UserGame; delta: number } | null;
  disillusionGame: { game: UserGame; delta: number } | null;
  archetype: GamerArchetype;
  topGenres: GenreShare[];
  peakMonth: PeakMonthInfo | null;
  resolvedGoty: ResolvedGotyPick | null;
  playingGames: UserGame[];
  brandColorHex: string;
}

interface WrappedStoriesModalProps {
  open: boolean;
  onClose: () => void;
  data: WrappedStoriesData;
  lang: ResolvedLanguage;
  onExportPng: () => void;
  onShareImage: () => void;
  isExporting: boolean;
}

type StorySlideId = 'intro' | 'archetype' | 'top' | 'goty' | 'highlights' | 'outro';

const SLIDE_DURATION_MS = 6500;

export function WrappedStoriesModal(props: WrappedStoriesModalProps) {
  if (!props.open) return null;
  return <WrappedStoriesContent {...props} />;
}

function WrappedStoriesContent({
  onClose,
  data,
  lang,
  onExportPng,
  onShareImage,
  isExporting,
}: WrappedStoriesModalProps) {
  const isEn = lang === 'en';
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const hasPlaying = data.isCurrentYear && data.playingGames.length > 0;
  const hasHighlights = Boolean(data.totemGame || data.disillusionGame || hasPlaying);

  const slides = useMemo<StorySlideId[]>(() => {
    const list: StorySlideId[] = ['intro', 'archetype'];
    if (data.topGames.length > 0) list.push('top');
    if (data.resolvedGoty) list.push('goty');
    if (hasHighlights) list.push('highlights');
    list.push('outro');
    return list;
  }, [data.topGames.length, data.resolvedGoty, hasHighlights]);

  const safeIndex = Math.min(currentIndex, Math.max(0, slides.length - 1));
  const activeSlide = slides[safeIndex];

  const goNext = useCallback(() => {
    haptics.selection();
    setCurrentIndex((prev) => {
      if (prev >= slides.length - 1) {
        return prev;
      }
      return prev + 1;
    });
  }, [slides.length]);

  const goPrev = useCallback(() => {
    haptics.selection();
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, []);

  // Verrouille le scroll arrière-plan tant que le mode Stories est ouvert
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Navigation clavier (Flèches, Espace, Échap)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, goNext, goPrev]);

  const slideBgStyle = (() => {
    switch (activeSlide) {
      case 'archetype':
        return {
          backgroundImage: `radial-gradient(ellipse at 50% 0%, ${data.archetype.accentHex}66 0%, transparent 65%), linear-gradient(160deg, #09090b 0%, #12101d 100%)`,
        };
      case 'goty':
        return {
          backgroundImage:
            'radial-gradient(ellipse at 50% 10%, rgba(245, 158, 11, 0.35) 0%, transparent 60%), linear-gradient(160deg, #09090b 0%, #1a1408 100%)',
        };
      case 'highlights':
        return {
          backgroundImage:
            'radial-gradient(ellipse at 20% 0%, rgba(16, 185, 129, 0.28) 0%, transparent 55%), radial-gradient(ellipse at 85% 90%, rgba(244, 63, 94, 0.22) 0%, transparent 55%), linear-gradient(160deg, #09090b 0%, #11131a 100%)',
        };
      default:
        return {
          backgroundImage: `radial-gradient(ellipse at 50% -10%, ${data.brandColorHex}66 0%, transparent 65%), linear-gradient(160deg, #09090b 0%, #111118 100%)`,
        };
    }
  })();

  const gotySourceLabel =
    data.resolvedGoty?.source === 'tga-podium'
      ? isEn
        ? 'Your #1 TGA Personal Podium'
        : 'Ton #1 du Podium Personnel TGA'
      : data.resolvedGoty?.source === 'tga-favorite'
      ? isEn
        ? 'Your TGA Game of the Year Pick'
        : 'Ton Choix Game of the Year TGA'
      : isEn
      ? 'Your Top GOTY Contender'
      : 'Ton Prétendant GOTY #1';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`StageCleared Wrapped ${data.selectedYear} Stories`}
      className="fixed inset-0 z-[9990] bg-black/95 backdrop-blur-xl flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
    >
      {/* Conteneur vertical format Story sur desktop, plein écran sur mobile */}
      <div
        style={slideBgStyle}
        className="relative w-full h-full sm:max-w-[430px] sm:max-h-[820px] sm:rounded-3xl sm:border sm:border-white/15 shadow-2xl overflow-hidden flex flex-col justify-between text-white select-none"
      >
        {/* Halo subtil de jaquette en arrière-plan sur la slide GOTY */}
        {activeSlide === 'goty' && data.resolvedGoty?.coverUrl && (
          <div className="absolute inset-0 pointer-events-none opacity-20">
            <img
              src={data.resolvedGoty.coverUrl}
              alt=""
              className="w-full h-full object-cover blur-3xl scale-125"
            />
            <div className="absolute inset-0 bg-neutral-950/65" />
          </div>
        )}

        {/* Barre supérieure : Segments de progression + contrôles */}
        <div
          className="relative z-20 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2 space-y-3"
        >
          <div className="flex items-center gap-1.5">
            {slides.map((sId, idx) => {
              const isPast = idx < safeIndex;
              const isCurrent = idx === safeIndex;
              const isAutoPlayingSlide = isCurrent && safeIndex < slides.length - 1;

              return (
                <button
                  key={sId}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setCurrentIndex(idx)}
                  className="flex-1 h-1 rounded-full bg-white/25 overflow-hidden cursor-pointer"
                >
                  {isAutoPlayingSlide ? (
                    <div
                      key={`${sId}-${safeIndex}`}
                      onAnimationEnd={() => {
                        setCurrentIndex((prev) => Math.min(slides.length - 1, prev + 1));
                      }}
                      className="h-full w-full bg-white rounded-full origin-left will-change-transform"
                      style={{
                        animationName: 'wrapped-story-progress',
                        animationDuration: `${SLIDE_DURATION_MS}ms`,
                        animationTimingFunction: 'linear',
                        animationFillMode: 'forwards',
                        animationPlayState: isPaused ? 'paused' : 'running',
                      }}
                    />
                  ) : (
                    <div
                      className="h-full w-full bg-white rounded-full origin-left"
                      style={{
                        transform: isPast || isCurrent ? 'scaleX(1)' : 'scaleX(0)',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
                <Gamepad2 className="w-4 h-4 text-white" />
              </div>
              <div className="leading-tight">
                <div className="text-xs font-bold tracking-tight">
                  StageCleared <span className="font-mono text-indigo-300">WRAPPED</span>
                </div>
                <div className="text-[10px] text-white/60 font-mono">{data.selectedYear}</div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {safeIndex < slides.length - 1 && (
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  aria-label={isPaused ? 'Play' : 'Pause'}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={isEn ? 'Close' : 'Fermer'}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Zones de tap gauche / droite (sur la zone centrale uniquement) */}
        <div className="relative z-10 flex-1 flex flex-col justify-center px-6 py-4 overflow-y-auto">
          {activeSlide !== 'outro' && (
            <>
              <button
                type="button"
                aria-label={isEn ? 'Previous slide' : 'Slide précédente'}
                onClick={goPrev}
                className="absolute inset-y-0 left-0 w-1/3 z-0 cursor-pointer focus:outline-none"
              />
              <button
                type="button"
                aria-label={isEn ? 'Next slide' : 'Slide suivante'}
                onClick={goNext}
                className="absolute inset-y-0 right-0 w-2/3 z-0 cursor-pointer focus:outline-none"
              />
            </>
          )}

          {/* SLIDE 1 : INTRO & CHIFFRES CLÉS */}
          {activeSlide === 'intro' && (
            <div className="relative z-10 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300 pointer-events-none">
              <div className="space-y-2 text-center">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isEn ? 'Your Gaming Year' : 'Ton Année Ludique'}</span>
                </span>
                <h2 className="text-5xl font-black font-mono tracking-tight bg-gradient-to-r from-indigo-300 via-white to-purple-300 bg-clip-text text-transparent">
                  {data.selectedYear}
                </h2>
                <p className="text-sm text-white/75">
                  {isEn
                    ? 'Here is everything you conquered this year.'
                    : 'Voici tout ce que tu as traversé cette année.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-white/8 border border-white/12 backdrop-blur-md">
                  <div className="text-[11px] text-white/65 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-blue-400" />
                    <span>{isEn ? 'Games Cleared' : 'Jeux terminés'}</span>
                  </div>
                  <div className="text-3xl font-black mt-1">{data.completedCount}</div>
                </div>

                <div className="p-4 rounded-2xl bg-white/8 border border-white/12 backdrop-blur-md">
                  <div className="text-[11px] text-white/65 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-purple-400" />
                    <span>{isEn ? 'Playtime' : 'Temps de jeu'}</span>
                  </div>
                  <div className="text-3xl font-black mt-1">
                    {data.totalHours}
                    <span className="text-base font-normal text-white/60 ml-1">h</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/8 border border-white/12 backdrop-blur-md">
                  <div className="text-[11px] text-white/65 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isEn ? 'Avg Score' : 'Note moyenne'}</span>
                  </div>
                  <div className="text-3xl font-black mt-1">
                    {data.averageScore}
                    <span className="text-sm font-normal text-white/60">/100</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/8 border border-white/12 backdrop-blur-md">
                  <div className="text-[11px] text-white/65 flex items-center gap-1.5">
                    <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isEn ? 'Top Platform' : 'Plateforme Reine'}</span>
                  </div>
                  <div className="text-base font-extrabold mt-2 truncate">{data.topPlatform}</div>
                </div>
              </div>

              {data.peakMonth && (
                <div className="p-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-indigo-300 shrink-0" />
                    <span className="text-white/80">
                      {isEn ? 'Peak month:' : 'Mois record :'}
                    </span>
                  </div>
                  <span className="font-bold text-white">
                    {data.peakMonth.label} ({data.peakMonth.count}{' '}
                    {isEn
                      ? data.peakMonth.count > 1
                        ? 'games'
                        : 'game'
                      : data.peakMonth.count > 1
                      ? 'jeux'
                      : 'jeu'}
                    )
                  </span>
                </div>
              )}
            </div>
          )}

          {/* SLIDE 2 : ARCHÉTYPE GAMER & TOP GENRES */}
          {activeSlide === 'archetype' && (
            <div className="relative z-10 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300 pointer-events-none">
              <div className="text-center space-y-3">
                <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-white/70">
                  {isEn ? 'Your Gamer Archetype' : 'Ton Archétype Gamer'}
                </span>
                <div className="w-20 h-20 mx-auto rounded-3xl bg-white/10 border border-white/20 flex items-center justify-center text-4xl shadow-2xl">
                  {data.archetype.emoji}
                </div>
                <h2 className="text-3xl font-black tracking-tight">{data.archetype.title}</h2>
                <p className="text-sm text-white/80 italic leading-relaxed max-w-xs mx-auto">
                  « {data.archetype.tagline} »
                </p>
                <div className="inline-flex items-center px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-white/90">
                  {data.archetype.reason}
                </div>
              </div>

              {data.topGenres.length > 0 && (
                <div className="space-y-2.5 p-4 rounded-2xl bg-white/8 border border-white/12 backdrop-blur-md">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                    {isEn ? 'Top Genres' : 'Tes Genres Dominants'}
                  </div>
                  <div className="space-y-2.5">
                    {data.topGenres.map((g, idx) => (
                      <div key={g.genre} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold truncate">
                            #{idx + 1} {g.genre}
                          </span>
                          <span className="font-mono text-white/75 shrink-0 ml-2">
                            {g.percentage}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${Math.max(12, g.percentage)}%`,
                              backgroundColor: data.archetype.accentHex,
                              opacity: idx === 0 ? 1 : idx === 1 ? 0.75 : 0.5,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SLIDE 3 : TOP JEUX DE L'ANNÉE */}
          {activeSlide === 'top' && (
            <div className="relative z-10 space-y-4 animate-in fade-in slide-in-from-bottom-3 duration-300 pointer-events-none">
              <div className="text-center space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                  {isEn ? `Top ${data.topGames.length} of ${data.selectedYear}` : `Ton Top ${data.topGames.length} de ${data.selectedYear}`}
                </span>
                <h2 className="text-2xl font-black tracking-tight">
                  {isEn ? 'Your Highest-Rated Games' : 'Tes Meilleures Notes'}
                </h2>
              </div>

              <div className="space-y-2.5">
                {data.topGames.slice(0, 5).map((game, idx) => (
                  <div
                    key={game.id ?? `${game.igdbId}-${idx}`}
                    className={`flex items-center gap-3 p-2.5 rounded-2xl border backdrop-blur-md ${
                      idx === 0
                        ? 'bg-amber-500/20 border-amber-400/50 shadow-lg'
                        : 'bg-white/8 border-white/12'
                    }`}
                  >
                    <div className="w-6 text-center font-mono font-black text-sm shrink-0">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </div>
                    <img
                      src={game.coverUrl}
                      alt={game.title}
                      className="w-10 h-14 rounded-lg object-cover bg-neutral-800 shrink-0 border border-white/15"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-sm truncate">{game.title}</div>
                      <div className="text-[11px] text-white/65 truncate">{game.platform}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-xs font-black shrink-0 ${
                        idx === 0
                          ? 'bg-amber-400 text-neutral-950'
                          : 'bg-white/15 text-white'
                      }`}
                    >
                      {game.rating}/100
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SLIDE 4 : MON GOTY (SI MODULE TGA UTILISÉ OU CANDIDAT GOTY) */}
          {activeSlide === 'goty' && data.resolvedGoty && (
            <div className="relative z-10 space-y-5 text-center animate-in fade-in slide-in-from-bottom-3 duration-300 pointer-events-none">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  <Crown className="w-3.5 h-3.5 text-amber-300" />
                  <span>{gotySourceLabel}</span>
                </span>
                <h2 className="text-2xl font-black tracking-tight">
                  {isEn ? `My ${data.selectedYear} GOTY` : `Mon GOTY ${data.selectedYear}`}
                </h2>
              </div>

              <div className="mx-auto w-44 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-amber-400/70 shadow-2xl shadow-amber-500/25">
                <img
                  src={data.resolvedGoty.coverUrl}
                  alt={data.resolvedGoty.title}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="space-y-2">
                <h3 className="text-xl font-black leading-snug">{data.resolvedGoty.title}</h3>
                {data.resolvedGoty.rating !== undefined && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-amber-400 text-neutral-950 font-black text-sm">
                    ★ {data.resolvedGoty.rating}/100
                  </span>
                )}
              </div>
            </div>
          )}

          {/* SLIDE 5 : DIVERGENCE CRITIQUE & JEUX EN COURS */}
          {activeSlide === 'highlights' && (
            <div className="relative z-10 space-y-5 animate-in fade-in slide-in-from-bottom-3 duration-300 pointer-events-none">
              {(data.totemGame || data.disillusionGame) && (
                <div className="space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-white/70 text-center">
                    {isEn ? 'Critical Divergence' : 'Tes Écarts avec la Presse'}
                  </div>

                  {data.totemGame && (
                    <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center gap-3">
                      <img
                        src={data.totemGame.game.coverUrl}
                        alt={data.totemGame.game.title}
                        className="w-11 h-15 rounded-xl object-cover shrink-0 border border-emerald-400/40"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                          <Heart className="w-3 h-3 fill-current text-rose-400" />
                          <span>{isEn ? 'Totem Game' : 'Jeu Totem'}</span>
                        </div>
                        <div className="font-bold text-sm truncate mt-0.5">
                          {data.totemGame.game.title}
                        </div>
                        <div className="text-[11px] text-emerald-200 font-mono font-bold mt-0.5">
                          +{data.totemGame.delta} pts vs IGDB ({data.totemGame.game.rating}/100)
                        </div>
                      </div>
                    </div>
                  )}

                  {data.disillusionGame && (
                    <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/35 flex items-center gap-3">
                      <img
                        src={data.disillusionGame.game.coverUrl}
                        alt={data.disillusionGame.game.title}
                        className="w-11 h-15 rounded-xl object-cover shrink-0 border border-rose-400/40"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-rose-300 flex items-center gap-1">
                          <TrendingDown className="w-3 h-3 text-rose-400" />
                          <span>{isEn ? 'Critical Letdown' : 'Désillusion'}</span>
                        </div>
                        <div className="font-bold text-sm truncate mt-0.5">
                          {data.disillusionGame.game.title}
                        </div>
                        <div className="text-[11px] text-rose-200 font-mono font-bold mt-0.5">
                          {data.disillusionGame.delta} pts vs IGDB ({data.disillusionGame.game.rating}/100)
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {hasPlaying && (
                <div className="space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-300 text-center flex items-center justify-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" />
                    <span>
                      {isEn
                        ? `Currently Playing (${data.playingGames.length})`
                        : `En cours en ce moment (${data.playingGames.length})`}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {data.playingGames.slice(0, 3).map((game) => (
                      <div
                        key={game.id ?? game.igdbId}
                        className="p-2.5 rounded-xl bg-white/8 border border-white/12 flex items-center gap-3"
                      >
                        <img
                          src={game.coverUrl}
                          alt={game.title}
                          className="w-9 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-xs truncate">{game.title}</div>
                          <div className="text-[10px] text-white/65">{game.platform}</div>
                        </div>
                        {game.hoursPlayed > 0 && (
                          <span className="text-[11px] font-mono font-semibold text-emerald-300 shrink-0">
                            {game.hoursPlayed} h
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SLIDE 6 : OUTRO & PARTAGE */}
          {activeSlide === 'outro' && (
            <div className="relative z-10 space-y-6 text-center animate-in fade-in slide-in-from-bottom-3 duration-300">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-3xl">
                {data.archetype.emoji}
              </div>

              <div className="space-y-1.5">
                <h2 className="text-2xl font-black tracking-tight">
                  {isEn ? `That’s a wrap for ${data.selectedYear}!` : `C’est dans la boîte pour ${data.selectedYear} !`}
                </h2>
                <p className="text-xs text-white/75 max-w-xs mx-auto leading-relaxed">
                  {isEn
                    ? 'Export your HD summary card to share on Instagram, X or Discord.'
                    : 'Exporte ta carte récapitulatif HD pour la partager sur Instagram, X ou Discord.'}
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <Button
                  type="button"
                  disabled={isExporting}
                  onClick={() => {
                    onClose();
                    onExportPng();
                  }}
                  className="w-full h-11 rounded-2xl bg-white text-neutral-950 hover:bg-white/90 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{isEn ? 'Export HD PNG Card' : 'Exporter la carte PNG HD'}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={isExporting}
                  onClick={() => {
                    onClose();
                    onShareImage();
                  }}
                  className="w-full h-11 rounded-2xl border-white/25 bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{isEn ? 'Share / Copy Image' : 'Partager / Copier l’image'}</span>
                </Button>

                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs text-white/60 hover:text-white pt-1 cursor-pointer"
                >
                  {isEn ? 'Back to card customizer' : 'Retour à la personnalisation de la carte'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Pied de navigation discret */}
        <div className="relative z-20 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 flex items-center justify-between text-xs text-white/60">
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={goPrev}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-white/10 disabled:opacity-30 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{isEn ? 'Prev' : 'Préc.'}</span>
          </button>

          <span className="font-mono text-[11px]">
            {safeIndex + 1} / {slides.length}
          </span>

          {safeIndex < slides.length - 1 ? (
            <button
              type="button"
              onClick={goNext}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer text-white font-semibold"
            >
              <span>{isEn ? 'Next' : 'Suiv.'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer text-white font-semibold"
            >
              {isEn ? 'Done' : 'Terminer'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

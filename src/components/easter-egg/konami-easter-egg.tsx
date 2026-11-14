import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { haptics } from '@/lib/haptics';
import { playKonamiStepTone, playStageClearedJingle } from '@/lib/chiptune';
import { useAppSettings } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import {
  KONAMI_OPEN_PAD_EVENT,
  KONAMI_SEQUENCE,
  mapKeyboardEventToKonami,
  type KonamiInput,
} from '@/lib/konami';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Gamepad2, RotateCcw, Sparkles, Trophy, X } from 'lucide-react';

interface PixelParticle {
  id: number;
  tx: string;
  ty: string;
  rot: string;
  size: number;
  color: string;
  delayMs: number;
}

// Particules pixelisées déterministes (aucun Math.random pendant le rendu React)
const PIXEL_COLORS = ['#facc15', '#22d3ee', '#f472b6', '#a855f7', '#34d399', '#fb923c'];
const PIXEL_PARTICLES: PixelParticle[] = Array.from({ length: 28 }, (_, index) => {
  const angle = (index / 28) * Math.PI * 2;
  const distance = 90 + ((index * 37) % 130);
  return {
    id: index,
    tx: `${Math.round(Math.cos(angle) * distance)}px`,
    ty: `${Math.round(Math.sin(angle) * distance - 20)}px`,
    rot: `${(index % 2 === 0 ? 1 : -1) * (120 + ((index * 45) % 240))}deg`,
    size: index % 3 === 0 ? 10 : 7,
    color: PIXEL_COLORS[index % PIXEL_COLORS.length],
    delayMs: (index % 5) * 30,
  };
});

interface RetroGamepadVisualProps {
  activeInput: KonamiInput | null;
  interactive?: boolean;
  highlightHint?: 'B' | 'A' | null;
  onPress?: (input: KonamiInput) => void;
}

/**
 * Manette rétro inspirée de la Super NES (silhouette dog-bone, croix en relief et 4 boutons X/Y/B/A).
 * Dimensionnée pour tenir sans chevauchement dès 320 px de large sur mobile.
 */
function RetroGamepadVisual({
  activeInput,
  interactive = false,
  highlightHint = null,
  onPress,
}: RetroGamepadVisualProps) {
  const [extraPressed, setExtraPressed] = useState<'X' | 'Y' | null>(null);

  const flashExtra = (btn: 'X' | 'Y') => {
    haptics.selection();
    setExtraPressed(btn);
    window.setTimeout(() => {
      setExtraPressed((prev) => (prev === btn ? null : prev));
    }, 180);
  };

  const getDirClass = (dir: KonamiInput) =>
    activeInput === dir
      ? 'bg-cyan-400 text-neutral-950 shadow-[0_0_12px_rgba(34,211,238,0.95)] scale-95'
      : 'bg-[#2a2d37] text-neutral-200 hover:bg-[#353946]';

  const getFaceBtnClass = (btn: 'X' | 'Y' | 'B' | 'A') => {
    const isActive = activeInput === btn || extraPressed === btn;
    const isHinted = highlightHint === btn;

    const palette: Record<'X' | 'Y' | 'B' | 'A', { base: string; active: string }> = {
      X: {
        base: 'bg-blue-600 text-white border-blue-800/80 shadow-[inset_0_2px_2px_rgba(255,255,255,0.35)]',
        active: 'bg-blue-400 text-white border-blue-200 shadow-[0_0_14px_rgba(59,130,246,0.95)] scale-95',
      },
      Y: {
        base: 'bg-emerald-600 text-white border-emerald-800/80 shadow-[inset_0_2px_2px_rgba(255,255,255,0.35)]',
        active: 'bg-emerald-400 text-neutral-950 border-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.95)] scale-95',
      },
      B: {
        base: 'bg-amber-400 text-neutral-950 border-amber-600/80 shadow-[inset_0_2px_2px_rgba(255,255,255,0.45)]',
        active: 'bg-amber-200 text-neutral-950 border-white shadow-[0_0_16px_rgba(250,204,21,0.95)] scale-95',
      },
      A: {
        base: 'bg-rose-600 text-white border-rose-800/80 shadow-[inset_0_2px_2px_rgba(255,255,255,0.35)]',
        active: 'bg-rose-400 text-white border-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.95)] scale-95',
      },
    };

    const ringHint = isHinted ? 'ring-2 ring-cyan-300 ring-offset-1 ring-offset-[#9ca2b2] animate-pulse' : '';
    return `${isActive ? palette[btn].active : palette[btn].base} ${ringHint}`;
  };

  const renderDirCell = (
    dir: KonamiInput,
    Icon: typeof ArrowUp,
    label: string,
    roundedClass: string
  ) => {
    const sizeClass = interactive
      ? 'w-[26px] h-[26px] sm:w-[32px] sm:h-[32px]'
      : 'w-[18px] h-[18px]';
    const iconClass = interactive ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-2.5 h-2.5';
    const cls = `${sizeClass} ${roundedClass} flex items-center justify-center transition-all duration-100 select-none ${getDirClass(dir)}`;

    if (!interactive) {
      return (
        <div className={cls} aria-hidden="true">
          <Icon className={iconClass} />
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={() => onPress?.(dir)}
        aria-label={label}
        className={`${cls} cursor-pointer touch-manipulation active:scale-95`}
      >
        <Icon className={iconClass} />
      </button>
    );
  };

  const renderFaceButton = (btn: 'X' | 'Y' | 'B' | 'A', gridPosClass: string) => {
    const sizeClass = interactive
      ? 'w-[26px] h-[26px] sm:w-[32px] sm:h-[32px] text-[11px] sm:text-xs'
      : 'w-[17px] h-[17px] text-[8px]';
    const cls = `${gridPosClass} ${sizeClass} rounded-full border font-black font-mono flex items-center justify-center transition-all duration-100 select-none ${getFaceBtnClass(btn)}`;

    if (!interactive) {
      return (
        <div className={cls} aria-hidden="true">
          {btn}
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={() => {
          if (btn === 'A' || btn === 'B') {
            onPress?.(btn);
          } else {
            flashExtra(btn);
          }
        }}
        aria-label={`Bouton ${btn}`}
        className={`${cls} cursor-pointer touch-manipulation active:scale-95`}
      >
        {btn}
      </button>
    );
  };

  return (
    <div
      className={`relative mx-auto flex items-center justify-center select-none ${
        interactive ? 'w-full max-w-[360px] pt-2.5 sm:pt-3' : 'pt-1.5'
      }`}
    >
      {/* Silhouette "Dog-Bone" Super NES : disque gauche (+ gâchette L) + pont central + disque droit (+ gâchette R) */}
      <div className="relative flex items-center justify-center">
        {/* Poignée gauche : Gâchette L ancrée directement sur le disque gauche */}
        <div className="relative flex items-center justify-center shrink-0">
          <div
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-0 rounded-t-xl bg-[#9ca2b2] border border-b-0 border-[#7e8596] flex items-start justify-center font-mono font-bold text-[#2b2f3c] shadow-xs ${
              interactive
                ? '-top-2.5 w-14 h-6 pt-0.5 text-[9px] sm:-top-3 sm:w-16 sm:h-7 sm:pt-0.5 sm:text-[10px]'
                : '-top-1.5 w-9 h-3.5 pt-px text-[6px]'
            }`}
            aria-hidden="true"
          >
            L
          </div>

          {/* Disque gauche : Croix directionnelle (+) */}
          <div
            className={`relative z-10 rounded-full bg-gradient-to-b from-[#dcdfe6] to-[#c2c7d1] border-2 border-[#9da3b2] shadow-[0_6px_18px_rgba(0,0,0,0.45),inset_0_2px_3px_rgba(255,255,255,0.7)] flex items-center justify-center shrink-0 ${
              interactive ? 'w-[112px] h-[112px] sm:w-[144px] sm:h-[144px]' : 'w-[72px] h-[72px]'
            }`}
          >
            <div
              className={`rounded-full bg-[#b6bcc8]/70 border border-[#9fa6b5] flex items-center justify-center ${
                interactive ? 'w-[90px] h-[90px] sm:w-[114px] sm:h-[114px]' : 'w-[58px] h-[58px]'
              }`}
            >
              <div className="grid grid-cols-3 grid-rows-3 gap-0">
                <div />
                {renderDirCell('UP', ArrowUp, 'Haut', 'rounded-t-md border-t border-x border-neutral-950/70')}
                <div />
                {renderDirCell('LEFT', ArrowLeft, 'Gauche', 'rounded-l-md border-l border-y border-neutral-950/70')}
                <div
                  className={`${
                    interactive ? 'w-[26px] h-[26px] sm:w-[32px] sm:h-[32px]' : 'w-[18px] h-[18px]'
                  } bg-[#2a2d37] flex items-center justify-center`}
                  aria-hidden="true"
                >
                  <span
                    className={`${
                      interactive ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-2 h-2'
                    } rounded-full bg-[#1e2028] border border-neutral-700/70 shadow-inner`}
                  />
                </div>
                {renderDirCell('RIGHT', ArrowRight, 'Droite', 'rounded-r-md border-r border-y border-neutral-950/70')}
                <div />
                {renderDirCell('DOWN', ArrowDown, 'Bas', 'rounded-b-md border-b border-x border-neutral-950/70')}
                <div />
              </div>
            </div>
          </div>
        </div>

        {/* Pont central : SELECT / START & badge 16-BIT */}
        <div
          className={`relative z-0 bg-gradient-to-b from-[#d2d6df] to-[#bcc1cc] border-y-2 border-[#9da3b2] flex flex-col items-center justify-center shrink-0 ${
            interactive
              ? 'w-[76px] sm:w-[104px] h-[88px] sm:h-[112px] -mx-4 sm:-mx-5 px-3'
              : 'w-[52px] h-[56px] -mx-3 px-2'
          }`}
        >
          <span
            className={`${
              interactive ? 'text-[8px] sm:text-[9px] mb-2' : 'text-[6px] mb-1'
            } font-mono font-black tracking-widest text-[#4b5163] uppercase`}
          >
            16-BIT
          </span>

          <div className={`flex items-center ${interactive ? 'gap-2.5 sm:gap-3' : 'gap-1.5'}`}>
            <div className="flex flex-col items-center gap-0.5">
              <span
                className={`${
                  interactive ? 'w-4 h-1.5 sm:w-5 sm:h-2' : 'w-2.5 h-1'
                } rounded-full bg-[#4a4f5e] border border-[#2f333e] -rotate-[28deg] shadow-inner`}
              />
              {interactive && (
                <span className="text-[6px] font-mono font-bold text-[#5a6072] tracking-tight mt-0.5">
                  SEL
                </span>
              )}
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <span
                className={`${
                  interactive ? 'w-4 h-1.5 sm:w-5 sm:h-2' : 'w-2.5 h-1'
                } rounded-full bg-[#4a4f5e] border border-[#2f333e] -rotate-[28deg] shadow-inner`}
              />
              {interactive && (
                <span className="text-[6px] font-mono font-bold text-[#5a6072] tracking-tight mt-0.5">
                  STR
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Poignée droite : Gâchette R ancrée directement sur le disque droit */}
        <div className="relative flex items-center justify-center shrink-0">
          <div
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-0 rounded-t-xl bg-[#9ca2b2] border border-b-0 border-[#7e8596] flex items-start justify-center font-mono font-bold text-[#2b2f3c] shadow-xs ${
              interactive
                ? '-top-2.5 w-14 h-6 pt-0.5 text-[9px] sm:-top-3 sm:w-16 sm:h-7 sm:pt-0.5 sm:text-[10px]'
                : '-top-1.5 w-9 h-3.5 pt-px text-[6px]'
            }`}
            aria-hidden="true"
          >
            R
          </div>

          {/* Disque droit : 4 boutons couleurs SNES (X bleu, Y vert, B jaune, A rouge) */}
          <div
            className={`relative z-10 rounded-full bg-gradient-to-b from-[#dcdfe6] to-[#c2c7d1] border-2 border-[#9da3b2] shadow-[0_6px_18px_rgba(0,0,0,0.45),inset_0_2px_3px_rgba(255,255,255,0.7)] flex items-center justify-center shrink-0 ${
              interactive ? 'w-[112px] h-[112px] sm:w-[144px] sm:h-[144px]' : 'w-[72px] h-[72px]'
            }`}
          >
            <div
              className={`rounded-full bg-[#9ca2b2] border border-[#82889a] shadow-inner flex items-center justify-center ${
                interactive ? 'w-[94px] h-[94px] sm:w-[118px] sm:h-[118px]' : 'w-[58px] h-[58px]'
              }`}
            >
              <div
                className={`grid grid-cols-3 grid-rows-3 place-items-center ${
                  interactive ? 'w-[84px] h-[84px] sm:w-[104px] sm:h-[104px]' : 'w-[52px] h-[52px]'
                }`}
              >
                {renderFaceButton('X', 'col-start-2 row-start-1')}
                {renderFaceButton('Y', 'col-start-1 row-start-2')}
                {renderFaceButton('A', 'col-start-3 row-start-2')}
                {renderFaceButton('B', 'col-start-2 row-start-3')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface KonamiEasterEggProps {
  onOpenWrapped?: () => void;
  keyboardEnabled?: boolean;
}

/**
 * Contrôleur de l'easter egg Konami :
 * - Écoute clavier dans Paramètres → À propos (Desktop) avec mini manette HUD temps réel
 * - Manette tactile via événement personnalisé (Mobile : 7 taps sur la version dans À propos)
 * - Déblocage du skin Export HD 16-Bit RPG/Arcade + animation confettis pixels + jingle chiptune
 */
export function KonamiEasterEgg({
  onOpenWrapped,
  keyboardEnabled = true,
}: KonamiEasterEggProps) {
  const { updateSettings } = useAppSettings();
  const { t } = useTranslation();

  const [progress, setProgress] = useState(0);
  const [activeInput, setActiveInput] = useState<KonamiInput | null>(null);
  const [padOpen, setPadOpen] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationRunId, setCelebrationRunId] = useState(0);

  const progressRef = useRef(0);
  const flashTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
  }, []);

  const triggerUnlock = useCallback(() => {
    clearTimers();
    progressRef.current = 0;
    setProgress(0);
    setPadOpen(false);

    updateSettings({
      unlockedRetroSkin: true,
      wrappedTheme: 'retro16bit',
    });

    haptics.success();
    playStageClearedJingle();

    setCelebrationRunId((prev) => prev + 1);
    setShowCelebration(true);

    if (celebrationTimerRef.current) {
      window.clearTimeout(celebrationTimerRef.current);
    }
    celebrationTimerRef.current = window.setTimeout(() => {
      setShowCelebration(false);
    }, 6500);
  }, [clearTimers, updateSettings]);

  const handleKonamiInput = useCallback(
    (input: KonamiInput, fromTouchPad: boolean) => {
      // Illumination courte du bouton sur la manette
      setActiveInput(input);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => {
        setActiveInput(null);
      }, 220);

      // Réinitialisation automatique après 3,5 s d'inactivité (hors modale tactile ouverte)
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      if (!fromTouchPad) {
        resetTimerRef.current = window.setTimeout(() => {
          progressRef.current = 0;
          setProgress(0);
        }, 3500);
      }

      const currentIdx = progressRef.current;
      const expected = KONAMI_SEQUENCE[currentIdx];

      if (input === expected) {
        const nextProgress = currentIdx + 1;
        if (nextProgress >= KONAMI_SEQUENCE.length) {
          triggerUnlock();
          return;
        }
        progressRef.current = nextProgress;
        setProgress(nextProgress);
        if (fromTouchPad || nextProgress >= 2) {
          haptics.selection();
          playKonamiStepTone(nextProgress);
        }
      } else {
        // Si la touche tapée correspond au début du code ('UP'), repart à 1, sinon 0
        const fallbackProgress = input === KONAMI_SEQUENCE[0] ? 1 : 0;
        progressRef.current = fallbackProgress;
        setProgress(fallbackProgress);
        if (fromTouchPad) {
          haptics.warning();
        }
      }
    },
    [triggerUnlock]
  );

  // Réinitialise la séquence en cours si l'utilisateur quitte l'onglet À propos
  useEffect(() => {
    if (!keyboardEnabled && !padOpen) {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      progressRef.current = 0;
    }
  }, [keyboardEnabled, padOpen]);

  // Écoute clavier restreinte à Paramètres → À propos (Desktop) ou à la modale manette ouverte
  useEffect(() => {
    if (!keyboardEnabled && !padOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable
        ) {
          return;
        }
      }

      const mapped = mapKeyboardEventToKonami(e);
      if (!mapped) return;

      // Évite de scroller la page si l'utilisateur est déjà engagé dans la séquence Konami
      if (progressRef.current >= 2 && mapped !== 'A' && mapped !== 'B') {
        e.preventDefault();
      }
      handleKonamiInput(mapped, padOpen);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKonamiInput, keyboardEnabled, padOpen]);

  // Ouverture manette tactile depuis À propos (7 taps sur la version)
  useEffect(() => {
    const onOpenPad = () => {
      progressRef.current = 0;
      setProgress(0);
      setActiveInput(null);
      setPadOpen(true);
    };
    window.addEventListener(KONAMI_OPEN_PAD_EVENT, onOpenPad);
    return () => window.removeEventListener(KONAMI_OPEN_PAD_EVENT, onOpenPad);
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
    };
  }, [clearTimers]);

  const showKeyboardHud = keyboardEnabled && progress >= 2 && !padOpen && !showCelebration;

  return (
    <>
      {/* 1. Mini manette HUD (s'affiche en bas d'écran pendant la frappe clavier) */}
      {showKeyboardHud && (
        <div
          aria-live="polite"
          className="fixed z-[9997] bottom-[calc(4.9rem+env(safe-area-inset-bottom))] sm:bottom-6 left-1/2 -translate-x-1/2 pointer-events-none animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          <div className="flex flex-col items-center gap-2 rounded-3xl border border-cyan-400/40 bg-slate-950/90 backdrop-blur-xl px-4 py-3 shadow-2xl">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-cyan-300">
              <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
              <span>{t.easterEgg.hudLabel}</span>
              <span className="text-amber-300 font-bold">
                {progress}/{KONAMI_SEQUENCE.length}
              </span>
            </div>

            <RetroGamepadVisual activeInput={activeInput} />

            <div className="flex items-center gap-1">
              {KONAMI_SEQUENCE.map((_, idx) => (
                <span
                  key={idx}
                  className={`w-2 h-2 rounded-xs transition-all ${
                    idx < progress
                      ? 'bg-amber-400 shadow-[0_0_6px_rgba(250,204,21,0.9)] scale-110'
                      : 'bg-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. Modale manette tactile (Mobile & Desktop via 7 taps sur la version) */}
      <Dialog
        open={padOpen}
        onOpenChange={(open) => {
          setPadOpen(open);
          if (!open) {
            progressRef.current = 0;
            setProgress(0);
          }
        }}
      >
        <DialogContent className="sm:max-w-md border-cyan-500/40 bg-slate-950 text-slate-100">
          <DialogHeader className="pr-8">
            <DialogTitle className="flex items-center gap-2 font-mono text-cyan-300 text-sm sm:text-base">
              <Gamepad2 className="w-5 h-5 text-amber-400 shrink-0" />
              <span>{t.easterEgg.padTitle}</span>
            </DialogTitle>
            <DialogDescription className="text-xs font-mono text-slate-400">
              {t.easterEgg.padSubtitle}
            </DialogDescription>
          </DialogHeader>

          <div className="py-2 sm:py-3 space-y-4">
            <RetroGamepadVisual
              activeInput={activeInput}
              interactive
              highlightHint={progress === 8 ? 'B' : progress === 9 ? 'A' : null}
              onPress={(input) => handleKonamiInput(input, true)}
            />

            <div className="flex items-center justify-center gap-1.5">
              {KONAMI_SEQUENCE.map((step, idx) => (
                <span
                  key={`${step}-${idx}`}
                  className={`h-2.5 w-2.5 rounded-xs border transition-all ${
                    idx < progress
                      ? 'bg-amber-400 border-amber-200 shadow-[0_0_8px_rgba(250,204,21,0.9)] scale-110'
                      : 'bg-slate-800 border-slate-700'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  haptics.selection();
                  progressRef.current = 0;
                  setProgress(0);
                }}
                className="text-xs font-mono text-slate-400 hover:text-white gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.easterEgg.padReset}</span>
              </Button>
              <span className="text-xs font-mono text-amber-300 font-bold">
                {progress} / {KONAMI_SEQUENCE.length}
              </span>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 3. Animation de déblocage : Confettis pixels + Flash "STAGE CLEARED !" */}
      {showCelebration && (
        <div
          key={celebrationRunId}
          role="dialog"
          aria-modal="false"
          aria-label={t.easterEgg.unlockBannerTitle}
          onClick={() => setShowCelebration(false)}
          className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
        >
          {/* Explosion de confettis pixelisés 8/16-bit */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
            {PIXEL_PARTICLES.map((particle) => (
              <span
                key={particle.id}
                className="absolute animate-pixel-burst"
                style={
                  {
                    width: `${particle.size}px`,
                    height: `${particle.size}px`,
                    backgroundColor: particle.color,
                    boxShadow: `0 0 8px ${particle.color}`,
                    animationDelay: `${particle.delayMs}ms`,
                    '--tx': particle.tx,
                    '--ty': particle.ty,
                    '--rot': particle.rot,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          {/* Fenêtre RPG / Arcade Néon "STAGE CLEARED !" */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-sm w-full rounded-xl border-2 border-amber-300 bg-gradient-to-b from-[#11194d] via-[#191042] to-[#0b0d26] p-5 text-center shadow-[0_0_45px_rgba(34,211,238,0.4),inset_0_0_0_2px_rgba(34,211,238,0.65)] animate-in zoom-in-95 duration-200"
          >
            <button
              type="button"
              onClick={() => setShowCelebration(false)}
              aria-label={t.easterEgg.padClose}
              className="absolute top-3 right-3 text-cyan-200/70 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg border-2 border-cyan-300 bg-cyan-500/20 text-amber-300 mb-3 shadow-[0_0_20px_rgba(34,211,238,0.45)] animate-pulse">
              <Trophy className="w-6 h-6" />
            </div>

            <div className="font-mono text-2xl sm:text-3xl font-black tracking-widest text-amber-300 drop-shadow-[0_2px_0_#7c2d12] animate-pulse">
              {t.easterEgg.unlockBannerTitle}
            </div>

            <p className="mt-2 text-xs font-mono text-cyan-100 leading-relaxed">
              {t.easterEgg.unlockBannerSubtitle}
            </p>

            {onOpenWrapped && (
              <div className="mt-4 flex justify-center">
                <Button
                  size="sm"
                  onClick={() => {
                    haptics.selection();
                    setShowCelebration(false);
                    onOpenWrapped();
                  }}
                  className="bg-amber-400 hover:bg-amber-300 text-neutral-950 font-mono font-bold text-xs rounded-lg px-4 shadow-[0_0_16px_rgba(250,204,21,0.5)] flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.easterEgg.openWrappedCta}</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}


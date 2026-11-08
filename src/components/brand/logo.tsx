import { useState } from 'react';

export type LogoVariant = 'gamepad-contour' | 'gamepad-solid' | 'gamepad-cleared' | 'gamepad-retro';

interface StageClearedLogoProps {
  variant?: LogoVariant;
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
  interactive?: boolean; // Permet de cliquer sur le logo pour switcher entre les 4 pads
  onVariantChange?: (variant: LogoVariant) => void;
  className?: string;
}

/**
 * 1. Variante "Gamepad Contour" (Le Gamepad iconique épuré)
 * La silhouette de manette que vous aimiez, avec poignées ergonomiques,
 * D-pad et boutons, en trait vectoriel blanc ultra net.
 */
export function GamepadContourIcon({ className = 'w-5 h-5 text-white' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Croix directionnelle (D-Pad) */}
      <line x1="6" y1="11" x2="10" y2="11" />
      <line x1="8" y1="9" x2="8" y2="13" />
      {/* Boutons d'action */}
      <circle cx="15" cy="12" r="0.8" fill="currentColor" />
      <circle cx="18" cy="10" r="0.8" fill="currentColor" />
      {/* Contour ergonomique du contrôleur */}
      <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />
    </svg>
  );
}

/**
 * 2. Variante "Gamepad Solid" (La Silhouette Pleine / Bold)
 * Corps du pad entièrement rempli de blanc pur avec découpes négatives en noir
 * pour la croix et les boutons. Lisibilité maximale en favicon 16x16 / 32x32.
 */
export function GamepadSolidIcon({ className = 'w-5 h-5 text-white' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
      {/* Corps du contrôleur plein */}
      <path
        d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.702-7.41A4 4 0 0 0 17.32 5z"
        fill="currentColor"
      />
      {/* D-Pad découpé en noir */}
      <rect x="7.1" y="8.5" width="1.8" height="5" rx="0.4" fill="black" />
      <rect x="5.5" y="10.1" width="5" height="1.8" rx="0.4" fill="black" />
      {/* Boutons d'action découpés en noir */}
      <circle cx="15.5" cy="12" r="1" fill="black" />
      <circle cx="18" cy="9.8" r="1" fill="black" />
      {/* Bouton Home central subtil */}
      <circle cx="12" cy="10.5" r="0.75" fill="black" />
    </svg>
  );
}

/**
 * 3. Variante "Gamepad Cleared" (Le Pad avec Coche de Complétion)
 * Une manette de jeu dont le centre arbore fièrement une coche de victoire,
 * symbolisant immédiatement le niveau validé ("Stage Cleared").
 */
export function GamepadClearedIcon({ className = 'w-5 h-5 text-white' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Silhouette de manette */}
      <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.702-7.41A4 4 0 0 0 17.32 5z" />
      {/* Coche de complétion lumineuse au centre */}
      <path
        d="M10.2 11.2L11.8 12.8L14.8 9.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Croix gauche épurée */}
      <circle cx="6.5" cy="11.5" r="1" fill="currentColor" stroke="none" />
      {/* Bouton droit épuré */}
      <circle cx="17.5" cy="11.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 4. Variante "Gamepad Rétro" (Le Pad 16-Bit Super Nintendo / Arcade)
 * Lignes oblongues arrondies horizontales, D-pad vintage à gauche et
 * boutons diamant A/B/X/Y à droite.
 */
export function GamepadRetroIcon({ className = 'w-5 h-5 text-white' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
      {/* Corps oblong rétro arrondi */}
      <rect x="2.5" y="7" width="19" height="10" rx="5" fill="currentColor" />
      {/* D-Pad rétro découpé */}
      <rect x="6.2" y="9.2" width="1.6" height="5.6" rx="0.3" fill="black" />
      <rect x="4.2" y="11.2" width="5.6" height="1.6" rx="0.3" fill="black" />
      {/* Boutons Select & Start centraux */}
      <rect x="10.8" y="12.2" width="1" height="2.2" rx="0.4" transform="rotate(-25 10.8 12.2)" fill="black" />
      <rect x="12.8" y="12.2" width="1" height="2.2" rx="0.4" transform="rotate(-25 12.8 12.2)" fill="black" />
      {/* 4 Boutons d'action géométriques */}
      <circle cx="16.8" cy="9.8" r="0.9" fill="black" />
      <circle cx="18.8" cy="11.8" r="0.9" fill="black" />
      <circle cx="14.8" cy="11.8" r="0.9" fill="black" />
      <circle cx="16.8" cy="13.8" r="0.9" fill="black" />
    </svg>
  );
}

const VARIANTS_LIST: LogoVariant[] = [
  'gamepad-contour',
  'gamepad-solid',
  'gamepad-cleared',
  'gamepad-retro',
];

export function StageClearedLogo({
  variant = 'gamepad-contour',
  size = 'md',
  animated = true,
  interactive = true,
  onVariantChange,
  className = '',
}: StageClearedLogoProps) {
  const [currentVariant, setCurrentVariant] = useState<LogoVariant>(variant);

  const handleCycleVariant = () => {
    if (!interactive) return;
    const nextIdx = (VARIANTS_LIST.indexOf(currentVariant) + 1) % VARIANTS_LIST.length;
    const nextVariant = VARIANTS_LIST[nextIdx];
    setCurrentVariant(nextVariant);
    onVariantChange?.(nextVariant);
  };

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
  }[size];

  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
  }[size];

  return (
    <div
      onClick={handleCycleVariant}
      className={`group flex items-center gap-3 select-none ${
        interactive ? 'cursor-pointer' : ''
      } ${className}`}
      title={
        interactive
          ? `Gamepad : « ${currentVariant} » (Cliquez pour faire défiler les 4 styles)`
          : undefined
      }
    >
      {/* Conteneur Circulaire Noir (Cercle noir profond, bordure graphite et halo au survol) */}
      <div
        className={`relative ${sizeClasses} rounded-full bg-black border border-neutral-800 flex items-center justify-center shrink-0 shadow-lg shadow-black/80 transition-all duration-300 ${
          animated
            ? 'group-hover:scale-110 group-hover:border-neutral-500 group-hover:rotate-[-6deg] group-hover:shadow-[0_0_22px_rgba(255,255,255,0.22)] active:scale-95'
            : ''
        }`}
      >
        {/* Halo de brillance interne au survol */}
        <div className="absolute inset-0 rounded-full bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

        {/* Rendu dynamique de l'icône Gamepad avec contre-rotation gyroscopique au survol */}
        <div
          className={`transition-all duration-300 ${
            animated ? 'group-hover:scale-105 group-hover:rotate-[6deg]' : ''
          }`}
        >
          {currentVariant === 'gamepad-contour' && (
            <GamepadContourIcon className={`${iconSizes} text-white`} />
          )}
          {currentVariant === 'gamepad-solid' && (
            <GamepadSolidIcon className={`${iconSizes} text-white`} />
          )}
          {currentVariant === 'gamepad-cleared' && (
            <GamepadClearedIcon className={`${iconSizes} text-white`} />
          )}
          {currentVariant === 'gamepad-retro' && (
            <GamepadRetroIcon className={`${iconSizes} text-white`} />
          )}
        </div>
      </div>

      {/* Titre & Slogan épurés */}
      <div className="flex flex-col">
        <div className="flex items-center gap-1.5">
          <span className="font-extrabold tracking-tight text-base sm:text-lg text-white transition-colors duration-200 group-hover:text-neutral-100">
            StageCleared
          </span>
          {interactive && (
            <span className="opacity-0 group-hover:opacity-100 text-[10px] text-neutral-400 font-mono transition-opacity duration-200 hidden lg:inline">
              [{currentVariant}]
            </span>
          )}
        </div>
        <p className="text-[11px] text-neutral-400 hidden sm:block tracking-tight">
          Tracker ludique & Bilan Annuel
        </p>
      </div>
    </div>
  );
}

export interface StageClearedLogoProps {
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
  className?: string;
}

/**
 * Icône officielle StageCleared : « Gamepad Cleared »
 * Manette ergonomique moderne fusionnée avec la coche de victoire (Stage Cleared).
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
      {/* Silhouette ergonomique de la manette */}
      <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.702-7.41A4 4 0 0 0 17.32 5z" />
      {/* Coche de victoire centrale (Stage Cleared) */}
      <path
        d="M10.2 11.2L11.8 12.8L14.8 9.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* D-Pad gauche et boutons droits épurés */}
      <circle cx="6.5" cy="11.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="17.5" cy="11.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function StageClearedLogo({
  size = 'md',
  animated = true,
  className = '',
}: StageClearedLogoProps) {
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
    <div className={`group flex items-center gap-3 select-none cursor-pointer ${className}`}>
      {/* Médaillon circulaire avec fond couleur Primary (dégradé indigo/violet signature) */}
      <div
        className={`relative ${sizeClasses} rounded-full bg-gradient-to-br from-indigo-500 via-indigo-600 to-purple-600 border border-indigo-400/40 flex items-center justify-center shrink-0 shadow-lg shadow-indigo-600/30 transition-all duration-300 ${
          animated
            ? 'group-hover:scale-110 group-hover:border-indigo-300/60 group-hover:rotate-[-6deg] group-hover:shadow-[0_0_24px_rgba(99,102,241,0.55)] active:scale-95'
            : ''
        }`}
      >
        {/* Halo lumineux interne */}
        <div className="absolute inset-0 rounded-full bg-white/15 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

        {/* Icône Gamepad Cleared blanche avec contre-rotation gyroscopique au survol */}
        <div
          className={`transition-all duration-300 ${
            animated ? 'group-hover:scale-105 group-hover:rotate-[6deg]' : ''
          }`}
        >
          <GamepadClearedIcon className={`${iconSizes} text-white drop-shadow`} />
        </div>
      </div>

      {/* Titre et sous-titre officiels */}
      <div className="flex flex-col">
        <span className="font-extrabold tracking-tight text-base sm:text-lg text-white transition-colors duration-200 group-hover:text-neutral-100">
          StageCleared
        </span>
        <p className="text-[11px] text-neutral-400 hidden sm:block tracking-tight">
          Tracker ludique & Bilan Annuel
        </p>
      </div>
    </div>
  );
}

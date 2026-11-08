import { useAppSettings } from '@/lib/theme';
import { haptics } from '@/lib/haptics';
import { Moon, Sun } from 'lucide-react';

interface JoystickThemeSwitchProps {
  className?: string;
  size?: 'sm' | 'md';
}

export function JoystickThemeSwitch({ className = '', size = 'md' }: JoystickThemeSwitchProps) {
  const { isDark, toggleTheme } = useAppSettings();

  const handleToggle = () => {
    haptics.selection();
    toggleTheme();
  };

  const isSmall = size === 'sm';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={!isDark}
      aria-label="Basculer entre thème sombre et thème clair"
      onClick={handleToggle}
      title={isDark ? 'Passer en thème clair (Studio)' : 'Passer en thème sombre (OLED)'}
      className={`group relative inline-flex items-center select-none cursor-pointer rounded-full shrink-0 transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
        isSmall ? 'w-12 h-6' : 'w-14 h-7'
      } ${
        isDark
          ? 'bg-neutral-900/90 border border-neutral-800 shadow-inner shadow-black/80'
          : 'bg-neutral-200/90 border border-neutral-300/80 shadow-inner shadow-neutral-400/30'
      } ${className}`}
    >
      {/* Pictogrammes gravés dans le socle */}
      <div className="absolute inset-x-1.5 flex items-center justify-between pointer-events-none text-[10px]">
        <Moon
          className={`transition-colors duration-300 shrink-0 ${
            isSmall ? 'w-2.5 h-2.5' : 'w-3 h-3'
          } ${isDark ? 'text-indigo-400 opacity-90' : 'text-neutral-400 opacity-40'}`}
        />
        <Sun
          className={`transition-colors duration-300 shrink-0 ${
            isSmall ? 'w-2.5 h-2.5' : 'w-3 h-3'
          } ${!isDark ? 'text-amber-500 opacity-90' : 'text-neutral-600 opacity-40'}`}
        />
      </div>

      {/* Le Thumbstick (Stick analogique de gamepad) */}
      <div
        className={`absolute top-0.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] flex items-center justify-center shadow-md ${
          isSmall ? 'w-5 h-5' : 'w-6 h-6'
        } ${
          isDark
            ? 'left-0.5 rotate-[-18deg] bg-gradient-to-b from-neutral-700 via-neutral-800 to-neutral-900 border border-neutral-600 shadow-black/80'
            : isSmall
            ? 'left-[1.625rem] rotate-[18deg] bg-gradient-to-b from-white via-neutral-100 to-neutral-200 border border-neutral-300 shadow-neutral-400/60'
            : 'left-[1.875rem] rotate-[18deg] bg-gradient-to-b from-white via-neutral-100 to-neutral-200 border border-neutral-300 shadow-neutral-400/60'
        } group-hover:scale-105 active:scale-95`}
      >
        {/* Grip texturé supérieur du joystick (anneau concave & 4 micro-points tactiles) */}
        <div
          className={`rounded-full flex items-center justify-center border transition-colors ${
            isSmall ? 'w-3.5 h-3.5' : 'w-4 h-4'
          } ${
            isDark
              ? 'border-neutral-600/70 bg-neutral-800/80'
              : 'border-neutral-300 bg-white/90 shadow-inner'
          }`}
        >
          {/* Les 4 micro-points de grip de manette */}
          <div className="grid grid-cols-2 gap-0.5 pointer-events-none">
            <span
              className={`w-0.5 h-0.5 rounded-full ${
                isDark ? 'bg-neutral-500' : 'bg-neutral-400'
              }`}
            />
            <span
              className={`w-0.5 h-0.5 rounded-full ${
                isDark ? 'bg-neutral-500' : 'bg-neutral-400'
              }`}
            />
            <span
              className={`w-0.5 h-0.5 rounded-full ${
                isDark ? 'bg-neutral-500' : 'bg-neutral-400'
              }`}
            />
            <span
              className={`w-0.5 h-0.5 rounded-full ${
                isDark ? 'bg-neutral-500' : 'bg-neutral-400'
              }`}
            />
          </div>
        </div>
      </div>
    </button>
  );
}


import { Gamepad2, Compass, Trophy, Sparkles } from 'lucide-react';
import { haptics } from '@/lib/haptics';

export type ActiveView = 'library' | 'radar' | 'tga' | 'wrapped';

interface BottomDockProps {
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  gamesCount?: number;
}

export function BottomDock({ activeView, onViewChange, gamesCount }: BottomDockProps) {
  const handleTabClick = (view: ActiveView) => {
    if (activeView !== view) {
      haptics.selection();
      onViewChange(view);
    }
  };

  const navItems = [
    {
      id: 'library' as const,
      label: 'Ludothèque',
      icon: Gamepad2,
      badge: gamesCount !== undefined && gamesCount > 0 ? gamesCount : undefined,
      activeColor: 'text-indigo-400',
      activeBg: 'bg-indigo-950/50 border-indigo-800/40',
      indicator: 'bg-indigo-500',
    },
    {
      id: 'radar' as const,
      label: 'Radar',
      icon: Compass,
      activeColor: 'text-blue-400',
      activeBg: 'bg-blue-950/50 border-blue-800/40',
      indicator: 'bg-blue-500',
    },
    {
      id: 'tga' as const,
      label: 'TGA 2026',
      icon: Trophy,
      activeColor: 'text-amber-400',
      activeBg: 'bg-amber-950/50 border-amber-800/40',
      indicator: 'bg-amber-500',
    },
    {
      id: 'wrapped' as const,
      label: 'Wrapped',
      icon: Sparkles,
      activeColor: 'text-purple-400',
      activeBg: 'bg-purple-950/50 border-purple-800/40',
      indicator: 'bg-purple-500',
    },
  ];

  return (
    <nav
      aria-label="Navigation mobile principale"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-neutral-950/90 backdrop-blur-xl border-t border-neutral-800/80 px-2 pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] shadow-2xl shadow-black"
    >
      <div className="grid grid-cols-4 gap-1 max-w-md mx-auto">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabClick(item.id)}
              className={`relative flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all duration-200 select-none ${
                isActive
                  ? `${item.activeBg} border shadow-inner`
                  : 'text-neutral-400 hover:text-neutral-200 border border-transparent'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-5 h-5 transition-transform duration-200 ${
                    isActive ? `${item.activeColor} scale-110` : 'text-neutral-400'
                  }`}
                />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center shadow-sm">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>

              <span
                className={`text-[10px] font-medium mt-1 truncate tracking-tight transition-colors ${
                  isActive ? 'text-neutral-100 font-semibold' : 'text-neutral-400'
                }`}
              >
                {item.label}
              </span>

              {isActive && (
                <div
                  className={`absolute bottom-0.5 w-1 h-1 rounded-full ${item.indicator} shadow-[0_0_8px]`}
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}


import { Home, Gamepad2, Compass, Trophy, Sparkles } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

export type ActiveView = 'home' | 'library' | 'radar' | 'tga' | 'wrapped' | 'settings';

interface BottomDockProps {
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  gamesCount?: number;
  radarCount?: number;
  enableTgaModule?: boolean;
}

export function BottomDock({ activeView, onViewChange, gamesCount, radarCount, enableTgaModule = true }: BottomDockProps) {
  const { t } = useTranslation();

  const handleTabClick = (view: ActiveView) => {
    if (activeView !== view) {
      onViewChange(view);
    }
  };

  const navItems = [
    {
      id: 'home' as const,
      label: t.nav.home,
      icon: Home,
    },
    {
      id: 'library' as const,
      label: t.nav.library,
      icon: Gamepad2,
      badge: gamesCount !== undefined && gamesCount > 0 ? gamesCount : undefined,
    },
    {
      id: 'radar' as const,
      label: t.nav.radar,
      icon: Compass,
      badge: radarCount !== undefined && radarCount > 0 ? radarCount : undefined,
    },
    {
      id: 'wrapped' as const,
      label: t.nav.wrapped,
      icon: Sparkles,
    },
    {
      id: 'tga' as const,
      label: t.nav.tga,
      icon: Trophy,
    },
  ];

  const filteredNavItems = navItems.filter((item) => {
    if (item.id === 'tga' && !enableTgaModule) return false;
    return true;
  });

  return (
    <nav
      aria-label="Navigation mobile principale"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-card/95 dark:bg-neutral-950/90 backdrop-blur-xl border-t border-border px-2 pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] shadow-2xl shadow-black/10 dark:shadow-black"
    >
      <div className={`grid ${filteredNavItems.length === 4 ? 'grid-cols-4' : 'grid-cols-5'} gap-1 max-w-md mx-auto`}>
        {filteredNavItems.map((item) => {
          const isActive = activeView === item.id;
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabClick(item.id)}
              className={`group relative flex flex-col items-center justify-center min-h-[52px] py-2 px-1 rounded-2xl transition-all duration-200 select-none cursor-pointer active:scale-95 ${
                isActive
                  ? 'bg-brand/10 border border-brand/25 text-brand shadow-inner'
                  : 'text-muted-foreground hover:text-brand hover:bg-brand/5 dark:hover:bg-brand/10 border border-transparent'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-5 h-5 transition-transform duration-200 ${
                    isActive ? 'text-brand scale-110' : 'text-muted-foreground group-hover:text-brand group-hover:scale-110'
                  }`}
                />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-brand text-white text-[9px] font-bold flex items-center justify-center shadow-sm">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>

              <span
                className={`text-[11px] font-medium mt-1 truncate tracking-tight transition-colors ${
                  isActive ? 'text-foreground font-semibold' : 'text-muted-foreground group-hover:text-foreground'
                }`}
              >
                {item.label}
              </span>

              {isActive && (
                <div
                  className="absolute bottom-0.5 w-1 h-1 rounded-full bg-brand shadow-[0_0_8px_var(--brand-shadow)]"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}


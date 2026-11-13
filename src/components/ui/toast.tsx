import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { subscribeToasts, dismissToast, type ToastItem } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X, ArrowRight } from 'lucide-react';

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    return subscribeToasts((updated) => {
      setItems(updated);
    });
  }, []);

  if (typeof document === 'undefined' || items.length === 0) return null;

  const content = (
    <aside
      aria-live="polite"
      aria-label="Notifications"
      className="fixed z-[9999] bottom-[calc(4.8rem+env(safe-area-inset-bottom))] inset-x-3 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[25rem] flex flex-col-reverse gap-2.5 pointer-events-none select-none"
    >
      {items.map((item) => {
        const IconComponent = {
          success: CheckCircle2,
          error: AlertCircle,
          warning: AlertTriangle,
          info: Info,
        }[item.type];

        const accentBorder = {
          success: 'border-emerald-500/40 shadow-emerald-500/10 ring-emerald-500/20',
          error: 'border-rose-500/40 shadow-rose-500/10 ring-rose-500/20',
          warning: 'border-amber-500/40 shadow-amber-500/10 ring-amber-500/20',
          info: 'border-brand/40 shadow-brand/10 ring-brand/20',
        }[item.type];

        const iconColor = {
          success: 'text-emerald-500',
          error: 'text-rose-500',
          warning: 'text-amber-500',
          info: 'text-brand',
        }[item.type];

        return (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto rounded-2xl border bg-card/95 backdrop-blur-2xl p-3.5 shadow-2xl ring-1 flex items-start gap-3.5 transition-all animate-in slide-in-from-bottom-4 fade-in duration-300 ease-out ${accentBorder}`}
          >
            {/* Jaquette du jeu (si fournie) OU icône d'état */}
            {item.imageUrl ? (
              <div className="relative shrink-0">
                <img
                  src={item.imageUrl}
                  alt=""
                  className="w-11 h-15 object-cover rounded-xl bg-muted border border-white/10 shadow-md"
                  loading="lazy"
                />
                <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-sm">
                  <CheckCircle2 className="w-3 h-3 text-white" />
                </div>
              </div>
            ) : (
              <div className="w-9 h-9 rounded-xl bg-muted/80 border border-border flex items-center justify-center shrink-0 mt-0.5 shadow-inner">
                <IconComponent className={`w-4 h-4 ${iconColor}`} />
              </div>
            )}

            {/* Corps du message */}
            <div className="flex-1 min-w-0 pr-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  {item.type === 'success' ? 'Succès' : item.type.toUpperCase()}
                </span>
              </div>
              <div className="font-bold text-sm text-card-foreground leading-snug truncate mt-0.5">
                {item.title}
              </div>
              {item.description && (
                <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed line-clamp-2">
                  {item.description}
                </div>
              )}

              {/* Action contextuelle (ex: Voir la fiche) */}
              {item.action && (
                <div className="mt-2.5">
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      item.action?.onClick();
                      dismissToast(item.id);
                    }}
                    className="h-7 text-xs px-3 rounded-lg border-border bg-muted/80 hover:bg-muted text-foreground font-semibold flex items-center gap-1 shadow-sm"
                  >
                    <span>{item.action.label}</span>
                    <ArrowRight className="w-3 h-3 text-brand" />
                  </Button>
                </div>
              )}
            </div>

            {/* Bouton fermer */}
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              className="text-muted-foreground hover:text-foreground rounded-lg p-1 transition-colors shrink-0 -mr-1 -mt-1 cursor-pointer"
              aria-label="Fermer la notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </aside>
  );

  return createPortal(content, document.body);
}

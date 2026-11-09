import { useState, useEffect } from 'react';
import { subscribeToasts, dismissToast, type ToastItem } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    return subscribeToasts((updated) => {
      setItems(updated);
    });
  }, []);

  if (items.length === 0) return null;

  return (
    <aside
      aria-live="polite"
      aria-label="Notifications"
      className="fixed z-50 bottom-[calc(4.8rem+env(safe-area-inset-bottom))] md:bottom-6 left-3 right-3 md:left-auto md:right-6 md:w-96 flex flex-col gap-2 pointer-events-none"
    >
      {items.map((item) => {
        const IconComponent = {
          success: CheckCircle2,
          error: AlertCircle,
          warning: AlertTriangle,
          info: Info,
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
            className="pointer-events-auto rounded-2xl border border-border bg-card/95 backdrop-blur-xl shadow-2xl p-3 flex items-start gap-3 transition-all animate-in slide-in-from-bottom-4 fade-in duration-200"
          >
            {/* Jaquette du jeu (si fournie) OU icône de statut */}
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt=""
                className="w-10 h-14 object-cover rounded-lg bg-muted border border-border shrink-0 shadow-sm"
                loading="lazy"
              />
            ) : (
              <div className="w-8 h-8 rounded-xl bg-muted/80 border border-border flex items-center justify-center shrink-0 mt-0.5">
                <IconComponent className={`w-4 h-4 ${iconColor}`} />
              </div>
            )}

            {/* Corps du message */}
            <div className="flex-1 min-w-0 pr-1">
              <div className="font-semibold text-xs text-card-foreground leading-tight truncate">
                {item.title}
              </div>
              {item.description && (
                <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug line-clamp-2">
                  {item.description}
                </div>
              )}

              {/* Bouton d'action contextuelle (ex: Voir la fiche) */}
              {item.action && (
                <div className="mt-2">
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      item.action?.onClick();
                      dismissToast(item.id);
                    }}
                    className="h-6 text-[11px] px-2.5 rounded-lg border-border bg-muted/60 hover:bg-muted text-foreground font-medium"
                  >
                    {item.action.label}
                  </Button>
                </div>
              )}
            </div>

            {/* Bouton fermer manuel */}
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              className="text-muted-foreground hover:text-foreground rounded-lg p-1 transition-colors shrink-0 -mr-1 -mt-1"
              aria-label="Fermer la notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </aside>
  );
}

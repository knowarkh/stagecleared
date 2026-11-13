import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Trash2, Loader2 } from 'lucide-react';
import { haptics } from '@/lib/haptics';
import { useTranslation } from '@/lib/i18n';
import type { UserGame } from '@/types/game';

interface GameDeleteConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  game: UserGame | null;
  onConfirm: () => Promise<void> | void;
}

export function GameDeleteConfirmDialog({
  open,
  onOpenChange,
  game,
  onConfirm,
}: GameDeleteConfirmDialogProps) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const [isDeleting, setIsDeleting] = useState(false);

  if (!game) return null;

  const handleCancel = () => {
    haptics.selection();
    onOpenChange(false);
  };

  const handleConfirm = async () => {
    haptics.warning();
    setIsDeleting(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (err) {
      console.error('Erreur lors de la suppression :', err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-3xl border-border bg-card dark:bg-neutral-900/95 backdrop-blur-xl p-6 shadow-2xl space-y-5">
        <DialogHeader className="space-y-3">
          {/* Badge d'alerte rouge */}
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center shrink-0 shadow-inner">
            <AlertTriangle className="w-6 h-6 animate-pulse" />
          </div>

          <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
            {t.library.deleteConfirmTitle}
          </DialogTitle>

          <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
            {isEn
              ? 'This action will remove the game from your sovereign local collection on this device.'
              : 'Cette action retirera le jeu de votre collection locale souveraine sur cet appareil.'}
          </DialogDescription>
        </DialogHeader>

        {/* Aperçu du jeu ciblé */}
        <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-muted/60 dark:bg-neutral-950/40 border border-border">
          <img
            src={game.coverUrl}
            alt={game.title}
            className="w-12 h-16 object-cover rounded-xl border border-border/80 shadow-xs shrink-0"
          />
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-semibold text-foreground truncate">
              {game.title}
            </h4>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
              <span>{game.platform}</span>
              <span>•</span>
              <span>{game.releaseYear}</span>
            </div>
            {game.rating > 0 && (
              <span className="inline-block mt-1 text-[11px] font-mono text-brand font-semibold">
                {t.rating.score} : {game.rating}/100
              </span>
            )}
          </div>
        </div>

        <p className="text-xs text-rose-500/90 dark:text-rose-400/90 font-medium bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-xl flex items-center gap-2">
          <span>⚠️</span>
          <span>
            {isEn
              ? 'Your ratings, playtime hours and personal review will be permanently erased.'
              : 'Vos notes, heures de jeu et avis associés seront effacés.'}
          </span>
        </p>

        <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleCancel}
            disabled={isDeleting}
            className="h-10 rounded-xl text-xs font-medium"
          >
            {t.common.cancel}
          </Button>

          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={isDeleting}
            className="h-10 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1.5 shadow-md shadow-rose-600/20"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{isEn ? 'Removing...' : 'Suppression...'}</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'Yes, remove game' : 'Oui, retirer le jeu'}</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatusDot } from '@/components/ui/status-dot';
import { GameRatingGauge } from '@/components/game/game-rating-gauge';
import { updateGame } from '@/db/operations';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { useTranslation } from '@/lib/i18n';
import { Trophy, Clock, CheckCircle2, Plus, Minus, Sparkles } from 'lucide-react';
import type { UserGame } from '@/types/game';

interface QuickCompleteModalProps {
  game: UserGame | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGameCompleted?: () => void;
}

export function QuickCompleteModal({
  game,
  open,
  onOpenChange,
  onGameCompleted,
}: QuickCompleteModalProps) {
  if (!game) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <QuickCompleteContent
        key={game.id}
        game={game}
        onClose={() => onOpenChange(false)}
        onGameCompleted={onGameCompleted}
      />
    </Dialog>
  );
}

interface QuickCompleteContentProps {
  game: UserGame;
  onClose: () => void;
  onGameCompleted?: () => void;
}

function QuickCompleteContent({
  game,
  onClose,
  onGameCompleted,
}: QuickCompleteContentProps) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const [rating, setRating] = useState<number>(() => (game.rating > 0 ? game.rating : 80));
  const [hours, setHours] = useState<number>(() => game.hoursPlayed || 0);
  const [isGoty, setIsGoty] = useState<boolean>(() => Boolean(game.isGotyCandidate));
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [currentYear] = useState(() => new Date().getFullYear());

  const handleConfirm = async () => {
    if (!game.id) return;
    setIsSubmitting(true);
    try {
      await updateGame(game.id, {
        status: 'completed',
        rating,
        hoursPlayed: Math.max(0, hours),
        completedAt: new Date().toISOString().split('T')[0],
        isGotyCandidate: isGoty,
      });

      haptics.success();
      toast.success(
        isEn
          ? `Stage Cleared! "${game.title}" completed (${rating}/100) 🏆`
          : `Félicitations ! « ${game.title} » terminé (${rating}/100) 🏆`,
        {
          description: isEn
            ? `Successfully logged into your ${currentYear} Game Wrapped retrospective.`
            : `Inscrit avec succès dans votre bilan Game Wrapped ${currentYear}.`,
          imageUrl: game.coverUrl,
        }
      );

      onGameCompleted?.();
      onClose();
    } catch (err) {
      console.error('Erreur lors de la complétion du jeu :', err);
      toast.error(t.common.error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DialogContent className="w-full sm:max-w-lg p-0 gap-0 overflow-hidden bg-card text-card-foreground border-border shadow-2xl rounded-t-3xl sm:rounded-3xl">
      {/* En-tête avec jaquette du jeu et badge de célébration */}
      <DialogHeader className="p-4 sm:p-5 border-b border-border bg-gradient-to-br from-emerald-500/10 via-muted/40 to-card">
        <div className="flex items-center gap-3.5">
          <div className="relative w-12 h-16 sm:w-14 sm:h-18 rounded-xl overflow-hidden bg-muted shrink-0 shadow-sm border border-border">
            <img
              src={game.coverUrl}
              alt={game.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute top-1 left-1">
              <StatusDot variant="emerald" size="sm" pulse />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Badge variant="readonly" className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1">
                <Trophy className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                {t.home.completeAction}
              </Badge>
              <Badge variant="readonly" className="text-[10px] text-muted-foreground border-border">
                {game.platform}
              </Badge>
            </div>
            <DialogTitle className="text-base sm:text-lg font-bold text-foreground truncate mt-1">
              {game.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-0.5">
              {t.quickComplete.subtitle}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      {/* Corps : Jauge de notation centésimale + Heures + GOTY */}
      <div className="p-4 sm:p-5 space-y-4 max-h-[70vh] overflow-y-auto">
        {/* 1. Double Jauge et Delta Critique */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider font-mono flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-brand" />
            <span>{t.quickComplete.ratingScore} :</span>
          </label>
          <GameRatingGauge
            playerRating={rating}
            criticRating={game.criticRating}
            isEditable={true}
            onRatingChange={(newRating) => setRating(newRating)}
          />
        </div>

        {/* 2. Ajustement des Heures de jeu */}
        <div className="flex items-center justify-between p-3 rounded-2xl bg-muted/40 border border-border">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-brand" />
            <div>
              <span className="text-xs font-semibold text-foreground block">{t.quickComplete.hoursPlayed}</span>
              <span className="text-[10px] text-muted-foreground">
                {isEn ? 'Time spent playing this adventure' : 'Heures passées sur l\'aventure'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 bg-card p-1 rounded-xl border border-border shadow-2xs">
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setHours((h) => Math.max(0, h - 1));
              }}
              className="w-7 h-7 rounded-lg bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
              title="-1"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="font-mono font-bold text-xs text-foreground px-2 min-w-[36px] text-center">
              {hours} {t.common.hoursAbbr}
            </span>
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setHours((h) => h + 1);
              }}
              className="w-7 h-7 rounded-lg bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
              title="+1"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* 3. Prétendant GOTY Personnel */}
        <div
          onClick={() => {
            haptics.toggle();
            setIsGoty(!isGoty);
          }}
          className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between text-xs select-none ${
            isGoty
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300 font-semibold shadow-xs'
              : 'bg-muted/30 border-border text-muted-foreground hover:text-foreground hover:bg-muted/50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
              isGoty ? 'bg-amber-500 text-neutral-950 font-bold' : 'bg-muted text-muted-foreground'
            }`}>
              <Trophy className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="font-bold block text-foreground">
                {isEn ? `GOTY Candidate ${currentYear}` : `Candidat GOTY ${currentYear}`}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {isEn ? 'Preselect for annual Top 10' : 'Présélectionner pour le Top 10 annuel'}
              </span>
            </div>
          </div>

          <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase ${
            isGoty ? 'bg-amber-500 text-neutral-950' : 'bg-muted text-muted-foreground'
          }`}>
            {isGoty ? (isEn ? 'Selected' : 'Retenu') : (isEn ? 'No' : 'Non')}
          </span>
        </div>
      </div>

      {/* Footer avec boutons d'action */}
      <div className="p-3.5 sm:p-4 border-t border-border bg-muted/30 flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="text-xs rounded-xl cursor-pointer"
          disabled={isSubmitting}
        >
          {t.common.cancel}
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={handleConfirm}
          disabled={isSubmitting}
          className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{t.quickComplete.confirmButton} 🏆</span>
        </Button>
      </div>
    </DialogContent>
  );
}

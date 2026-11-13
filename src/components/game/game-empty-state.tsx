import { Button } from '@/components/ui/button';
import { haptics } from '@/lib/haptics';
import { useTranslation } from '@/lib/i18n';
import type { GameStatus } from '@/types/game';
import {
  Gamepad2,
  Joystick,
  Mouse,
  Keyboard,
  Headphones,
  Search,
  RotateCcw,
} from 'lucide-react';

interface GameEmptyStateProps {
  statusFilter: GameStatus | 'all';
  statusLabel?: string;
  onOpenSearch: () => void;
  onResetFilter?: () => void;
}

/**
 * Empty State officiel de la ludothèque StageCleared : « Floating Gaming Gear »
 * Composition interactive de périphériques gaming (manette, stick arcade, souris, clavier, casque)
 * en lévitation subtile avec retour tactile de type « bouton d'arcade ».
 */
export function GameEmptyState({
  statusFilter,
  statusLabel,
  onOpenSearch,
  onResetFilter,
}: GameEmptyStateProps) {
  const { t, resolvedLanguage } = useTranslation();
  const isEn = resolvedLanguage === 'en';
  const isFiltered = statusFilter !== 'all';

  return (
    <div className="py-16 sm:py-20 text-center flex flex-col items-center justify-center border border-dashed border-border rounded-3xl p-6 sm:p-10 bg-card/60 dark:bg-neutral-900/20 backdrop-blur-sm relative overflow-hidden transition-all">
      {/* Halo radial ambiant */}
      <div className="absolute w-72 h-72 rounded-full bg-brand/10 blur-3xl pointer-events-none -top-10 -left-10" />
      <div className="absolute w-72 h-72 rounded-full bg-amber-500/10 blur-3xl pointer-events-none -bottom-10 -right-10" />

      {/* Composition de périphériques gaming en apesanteur (Floating Gaming Gear) */}
      <div className="relative w-44 h-40 flex items-center justify-center mb-6 select-none">
        {/* Périphérique Central : Manette de jeu signature (taille harmonisée) */}
        <div
          style={{ background: 'var(--brand-gradient)' }}
          className="w-16 h-16 rounded-2xl border border-white/25 flex items-center justify-center text-white shadow-xl shadow-brand/35 animate-float z-10 transition-transform hover:scale-110"
        >
          <Gamepad2 className="w-8 h-8 drop-shadow-md text-white" />
        </div>

        {/* Satellite 1 (Haut-Gauche) : Stick Arcade Rétro */}
        <div
          className="absolute -top-1 -left-2 w-11 h-11 rounded-2xl bg-card border border-border shadow-lg shadow-black/5 dark:shadow-black/40 flex items-center justify-center text-amber-500 animate-float-alt transition-transform hover:scale-115 hover:rotate-6 cursor-default"
          title="Stick Arcade & Rétrogaming"
        >
          <Joystick className="w-5 h-5 text-amber-500" />
        </div>

        {/* Satellite 2 (Haut-Droite) : Souris Gaming PC */}
        <div
          className="absolute -top-1 -right-2 w-11 h-11 rounded-2xl bg-card border border-border shadow-lg shadow-black/5 dark:shadow-black/40 flex items-center justify-center text-blue-500 animate-float-delayed transition-transform hover:scale-115 hover:-rotate-6 cursor-default"
          title="Souris Gaming PC"
        >
          <Mouse className="w-5 h-5 text-blue-500" />
        </div>

        {/* Satellite 3 (Bas-Gauche) : Clavier Mécanique */}
        <div
          className="absolute -bottom-1 -left-1 w-11 h-11 rounded-2xl bg-card border border-border shadow-lg shadow-black/5 dark:shadow-black/40 flex items-center justify-center text-emerald-500 animate-float transition-transform hover:scale-115 hover:-rotate-6 cursor-default"
          title="Clavier Mécanique"
        >
          <Keyboard className="w-5 h-5 text-emerald-500" />
        </div>

        {/* Satellite 4 (Bas-Droite) : Casque Audio Gaming */}
        <div
          className="absolute -bottom-1 -right-1 w-11 h-11 rounded-2xl bg-card border border-border shadow-lg shadow-black/5 dark:shadow-black/40 flex items-center justify-center text-purple-500 animate-float-alt transition-transform hover:scale-115 hover:rotate-6 cursor-default"
          title="Casque Audio Immersion"
        >
          <Headphones className="w-5 h-5 text-purple-500" />
        </div>
      </div>

      {/* Titre & Description contextuels */}
      <div className="max-w-md mx-auto space-y-2">
        <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-foreground">
          {isFiltered
            ? (isEn ? `No games in "${statusLabel}"` : `Aucun jeu classé dans « ${statusLabel} »`)
            : (isEn ? 'Your library is awaiting its first adventures' : 'Votre ludothèque attend ses premières aventures')}
        </h3>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {isFiltered
            ? (isEn
                ? `You don't have any titles marked as "${statusLabel}" yet. Update an existing game's status or search a new game.`
                : `Vous n'avez pas encore de titre avec le statut « ${statusLabel} ». Modifiez le statut d'un jeu de votre collection ou ajoutez une nouvelle pépite.`)
            : (isEn
                ? 'Search your favorite games from the global IGDB catalog to begin tracking your playthroughs, 100-point scores and favorites.'
                : 'Recherchez vos jeux favoris parmi le catalogue mondial IGDB pour commencer à répertorier votre historique, vos notes centésimales et vos coups de cœur.')}
        </p>
      </div>

      {/* Boutons d'Action (Tactile Arcade Press) */}
      <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
        {isFiltered && onResetFilter && (
          <Button
            variant="outline"
            onClick={() => {
              haptics.selection();
              onResetFilter();
            }}
            className="h-10 px-4 rounded-xl border-border bg-card hover:bg-muted text-foreground text-xs font-semibold flex items-center gap-2 shadow-sm arcade-press"
          >
            <RotateCcw className="w-3.5 h-3.5 text-muted-foreground" />
            <span>{isEn ? 'View entire library' : 'Voir toute ma ludothèque'}</span>
          </Button>
        )}

        <Button
          variant="default"
          onClick={() => {
            haptics.selection();
            onOpenSearch();
          }}
          style={{ background: 'var(--brand-gradient)' }}
          className="h-10 px-5 rounded-xl bg-primary hover:opacity-95 text-primary-foreground font-bold text-xs flex items-center gap-2 shadow-lg shadow-brand/25 text-white border border-white/10 arcade-press transition-all"
        >
          <Search className="w-4 h-4 text-white" />
          <span className="text-white">
            {isFiltered
              ? (isEn ? 'Search a game to add' : 'Rechercher un jeu à ajouter')
              : (isEn ? 'Search my first game' : 'Rechercher mon premier jeu')}
          </span>
        </Button>
      </div>

      {/* Raccourci clavier indicatif */}
      <p className="text-[11px] text-muted-foreground mt-4 font-mono select-none flex items-center gap-1.5 opacity-80">
        <span>{isEn ? 'Quick shortcut:' : 'Raccourci rapide :'}</span>
        <kbd className="px-1.5 py-0.5 rounded-md bg-muted border border-border text-foreground text-[10px] font-semibold">
          ⌘K
        </kbd>
        <span>{t.common.or}</span>
        <kbd className="px-1.5 py-0.5 rounded-md bg-muted border border-border text-foreground text-[10px] font-semibold">
          Ctrl+K
        </kbd>
      </p>
    </div>
  );
}

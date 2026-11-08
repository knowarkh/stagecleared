import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { GameRatingGauge } from './game-rating-gauge';
import { updateGame, deleteGame } from '@/db/operations';
import { haptics } from '@/lib/haptics';
import type { UserGame, GameStatus } from '@/types/game';
import {
  Calendar,
  Clock,
  Trophy,
  Trash2,
  Save,
  CheckCircle2,
  Gamepad,
  Sparkles,
} from 'lucide-react';

interface GameDetailDialogProps {
  game: UserGame | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated?: () => void;
  onDeleted?: () => void;
}

const ALL_STATUSES: Array<{ id: GameStatus; label: string }> = [
  { id: 'playing', label: 'En cours' },
  { id: 'completed', label: 'Terminé' },
  { id: 'mastered', label: '100% / Platine' },
  { id: 'backlog', label: 'Backlog' },
  { id: 'wishlist', label: 'Wishlist' },
  { id: 'dropped', label: 'Abandonné' },
];

const PLATFORM_PRESETS = ['PC', 'PS5', 'Switch', 'Xbox Series', 'Steam Deck', 'Rétro'];

interface GameDetailContentProps {
  game: UserGame;
  onOpenChange: (open: boolean) => void;
  onUpdated?: () => void;
  onDeleted?: () => void;
}

function GameDetailContent({
  game,
  onOpenChange,
  onUpdated,
  onDeleted,
}: GameDetailContentProps) {
  // Initialisation directe sans useEffect grâce au 'key' prop du composant parent
  const [rating, setRating] = useState<number>(game.rating || 0);
  const [status, setStatus] = useState<GameStatus>(game.status);
  const [platform, setPlatform] = useState<string>(game.platform || 'PC');
  const [hoursPlayed, setHoursPlayed] = useState<number>(game.hoursPlayed || 0);
  const [completedAt, setCompletedAt] = useState<string>(game.completedAt || '');
  const [userReview, setUserReview] = useState<string>(game.userReview || '');
  const [isGotyCandidate, setIsGotyCandidate] = useState<boolean>(Boolean(game.isGotyCandidate));
  const [isSaved, setIsSaved] = useState<boolean>(false);

  const handleStatusChange = (newStatus: GameStatus) => {
    haptics.selection();
    setStatus(newStatus);
    if ((newStatus === 'completed' || newStatus === 'mastered') && !completedAt) {
      setCompletedAt(new Date().toISOString().split('T')[0]);
    }
  };

  const handleSave = async () => {
    if (!game.id) return;
    try {
      await updateGame(game.id, {
        rating,
        status,
        platform,
        hoursPlayed: Math.max(0, hoursPlayed),
        completedAt: completedAt || undefined,
        userReview: userReview || undefined,
        isGotyCandidate,
      });
      haptics.success();
      setIsSaved(true);
      onUpdated?.();
      setTimeout(() => setIsSaved(false), 2000);
    } catch (err) {
      console.error('Erreur mise à jour jeu:', err);
      haptics.warning();
    }
  };

  const handleDelete = async () => {
    if (!game.id) return;
    haptics.warning();
    const confirmDelete = window.confirm(
      `Êtes-vous sûr de vouloir retirer « ${game.title} » de votre ludothèque ?`
    );
    if (!confirmDelete) return;

    try {
      await deleteGame(game.id);
      haptics.success();
      onDeleted?.();
      onOpenChange(false);
    } catch (err) {
      console.error('Erreur suppression:', err);
    }
  };

  return (
    <>
      <DialogHeader className="p-4 sm:p-6 border-b border-neutral-800/80 bg-neutral-900/40">
        <div className="flex gap-4 items-start">
          <img
            src={game.coverUrl}
            alt={game.title}
            className="w-20 h-28 object-cover rounded-xl bg-neutral-900 shadow-xl border border-neutral-800 shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <DialogTitle className="text-lg sm:text-xl font-bold tracking-tight text-neutral-100">
                {game.title}
              </DialogTitle>
              <Badge
                variant="outline"
                className="text-xs border-neutral-800 bg-neutral-900 text-neutral-400"
              >
                {game.releaseYear}
              </Badge>
            </div>

            {game.genres && game.genres.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {game.genres.map((genre) => (
                  <span
                    key={genre}
                    className="text-[11px] px-2 py-0.5 rounded-md bg-neutral-900 border border-neutral-800 text-neutral-400"
                  >
                    {genre}
                  </span>
                ))}
              </div>
            )}

            {game.releaseDateText && (
              <p className="text-xs text-neutral-400 mt-2">
                Sortie : <span className="text-neutral-200">{game.releaseDateText}</span>
              </p>
            )}
          </div>
        </div>
      </DialogHeader>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 divide-y divide-neutral-900">
        {/* Section 1 : La Double Jauge Comparative & Curseur */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-3">
            Notation Centésimale & Écart Presse
          </h4>
          <GameRatingGauge
            playerRating={rating}
            criticRating={game.criticRating}
            isEditable={true}
            onRatingChange={setRating}
          />
        </div>

        {/* Section 2 : Statut du cycle de vie */}
        <div className="pt-5 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
            Statut du jeu
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ALL_STATUSES.map((st) => {
              const isSelected = status === st.id;
              return (
                <Button
                  key={st.id}
                  type="button"
                  size="sm"
                  variant={isSelected ? 'default' : 'outline'}
                  onClick={() => handleStatusChange(st.id)}
                  className={`h-9 text-xs justify-start px-3 rounded-xl transition-all ${
                    isSelected
                      ? 'bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-md shadow-indigo-600/20'
                      : 'border-neutral-800 bg-neutral-900/40 text-neutral-300 hover:text-white hover:bg-neutral-800'
                  }`}
                >
                  {st.label}
                </Button>
              );
            })}
          </div>
        </div>

        {/* Section 3 : Plateforme & Horodatage */}
        <div className="pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Support / Plateforme */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-neutral-300 flex items-center gap-1.5">
              <Gamepad className="w-3.5 h-3.5 text-neutral-400" />
              <span>Plateforme :</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PLATFORM_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    setPlatform(p);
                  }}
                  className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                    platform === p
                      ? 'bg-neutral-100 text-neutral-950 font-semibold border-neutral-100'
                      : 'bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Heures jouées */}
          <div className="space-y-2">
            <label
              htmlFor="hours-played-input"
              className="text-xs font-medium text-neutral-300 flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5 text-neutral-400" />
              <span>Temps de jeu (heures) :</span>
            </label>
            <Input
              id="hours-played-input"
              type="number"
              min={0}
              value={hoursPlayed || ''}
              onChange={(e) => setHoursPlayed(parseInt(e.target.value, 10) || 0)}
              placeholder="Ex: 45"
              className="bg-neutral-900 border-neutral-800 text-neutral-100 h-9"
            />
          </div>

          {/* Date de complétion */}
          <div className="space-y-2 sm:col-span-2">
            <label
              htmlFor="completion-date-input"
              className="text-xs font-medium text-neutral-300 flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-neutral-400" />
              <span>Date de fin (pivot pour le bilan Wrapped) :</span>
            </label>
            <Input
              id="completion-date-input"
              type="date"
              value={completedAt}
              onChange={(e) => setCompletedAt(e.target.value)}
              className="bg-neutral-900 border-neutral-800 text-neutral-100 h-9 max-w-xs"
            />
          </div>
        </div>

        {/* Section 4 : Candidat GOTY & Micro-Critique */}
        <div className="pt-5 space-y-4">
          <div className="flex items-center justify-between p-3.5 rounded-xl border border-neutral-800 bg-neutral-900/30">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  isGotyCandidate
                    ? 'bg-amber-950/80 text-amber-400 border border-amber-800/60'
                    : 'bg-neutral-900 text-neutral-500 border border-neutral-800'
                }`}
              >
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-neutral-200">
                  Candidat à mon GOTY personnel
                </div>
                <div className="text-[11px] text-neutral-500">
                  Présélectionne ce jeu pour composer votre Top 10 annuel
                </div>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant={isGotyCandidate ? 'default' : 'outline'}
              onClick={() => {
                haptics.toggle();
                setIsGotyCandidate(!isGotyCandidate);
              }}
              className={`h-8 text-xs font-semibold ${
                isGotyCandidate
                  ? 'bg-amber-500 hover:bg-amber-400 text-neutral-950'
                  : 'border-neutral-800 text-neutral-400 hover:text-white'
              }`}
            >
              {isGotyCandidate ? 'Présélectionné' : 'Sélectionner'}
            </Button>
          </div>

          {/* Micro-critique personnelle */}
          <div className="space-y-2">
            <label
              htmlFor="user-review-input"
              className="text-xs font-medium text-neutral-300 flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-neutral-400" />
              <span>Mon avis / Micro-critique :</span>
            </label>
            <textarea
              id="user-review-input"
              rows={3}
              value={userReview}
              onChange={(e) => setUserReview(e.target.value)}
              placeholder="Vos impressions, points forts, coup de cœur..."
              className="w-full rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-100 text-xs p-3 placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* Footer avec actions de sauvegarde */}
      <div className="p-4 sm:p-5 border-t border-neutral-800/80 bg-neutral-900/50 flex items-center justify-between">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleDelete}
          className="text-neutral-500 hover:text-rose-400 hover:bg-rose-950/20 text-xs flex items-center gap-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Retirer de la ludothèque</span>
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={handleSave}
          className={`text-xs font-medium flex items-center gap-1.5 transition-all ${
            isSaved
              ? 'bg-emerald-600 text-white'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/20'
          }`}
        >
          {isSaved ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Enregistré !</span>
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              <span>Sauvegarder</span>
            </>
          )}
        </Button>
      </div>
    </>
  );
}

export function GameDetailDialog({
  game,
  open,
  onOpenChange,
  onUpdated,
  onDeleted,
}: GameDetailDialogProps) {
  if (!game) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-neutral-950 text-neutral-100 border-neutral-800">
        <GameDetailContent
          key={game.id}
          game={game}
          onOpenChange={onOpenChange}
          onUpdated={onUpdated}
          onDeleted={onDeleted}
        />
      </DialogContent>
    </Dialog>
  );
}

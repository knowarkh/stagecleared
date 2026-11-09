import React from 'react';
import {
  ArrowUpDown,
  Gamepad2,
  Calendar,
  Trophy,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { APP_PLATFORMS, type LibrarySortOption } from '@/types/game';
import { haptics } from '@/lib/haptics';

interface GameSortFilterBarProps {
  sortOption: LibrarySortOption;
  onSortChange: (sort: LibrarySortOption) => void;
  platformFilter: string;
  onPlatformFilterChange: (platform: string) => void;
  yearFilter: string; // 'all' ou '2026', '2025'...
  onYearFilterChange: (year: string) => void;
  gotyOnly: boolean;
  onGotyOnlyToggle: () => void;
  availableYears: number[];
  totalCount: number;
  filteredCount: number;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
}

const SORT_LABELS: Record<LibrarySortOption, string> = {
  'updatedAt-desc': 'Dernières modifications',
  'completedAt-desc': 'Date de fin (Derniers finis)',
  'releaseYear-desc': 'Sortie : Plus récents',
  'releaseYear-asc': 'Sortie : Plus anciens',
  'rating-desc': 'Note joueur (100 → 0)',
  'criticRating-desc': 'Presse IGDB (100 → 0)',
  'platform-asc': 'Plateforme (A → Z)',
  'title-asc': 'Titre alphabétique (A → Z)',
};

export function GameSortFilterBar({
  sortOption,
  onSortChange,
  platformFilter,
  onPlatformFilterChange,
  yearFilter,
  onYearFilterChange,
  gotyOnly,
  onGotyOnlyToggle,
  availableYears,
  totalCount,
  filteredCount,
  hasActiveFilters,
  onResetFilters,
}: GameSortFilterBarProps) {
  const handleSortSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    haptics.selection();
    onSortChange(e.target.value as LibrarySortOption);
  };

  const handlePlatformSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    haptics.selection();
    onPlatformFilterChange(e.target.value);
  };

  const handleYearSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    haptics.selection();
    onYearFilterChange(e.target.value);
  };

  const handleToggleGoty = () => {
    haptics.toggle();
    onGotyOnlyToggle();
  };

  const handleReset = () => {
    haptics.selection();
    onResetFilters();
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 py-1 text-xs">
      {/* Groupe de contrôles : Tris & Filtres */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Sélecteur de Tri */}
        <div className="relative inline-flex items-center">
          <div className="absolute left-2.5 pointer-events-none text-muted-foreground flex items-center">
            <ArrowUpDown className="w-3.5 h-3.5" />
          </div>
          <select
            value={sortOption}
            onChange={handleSortSelect}
            className="h-8 pl-8 pr-7 bg-card dark:bg-neutral-900/60 border border-border hover:border-brand/50 rounded-xl text-xs font-medium text-foreground appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-brand shadow-sm transition-all"
            title="Ordre d'affichage de la ludothèque"
          >
            <option value="updatedAt-desc">🕒 {SORT_LABELS['updatedAt-desc']}</option>
            <option value="completedAt-desc">🏁 {SORT_LABELS['completedAt-desc']}</option>
            <option value="releaseYear-desc">📅 {SORT_LABELS['releaseYear-desc']}</option>
            <option value="releaseYear-asc">📅 {SORT_LABELS['releaseYear-asc']}</option>
            <option value="rating-desc">⭐ {SORT_LABELS['rating-desc']}</option>
            <option value="criticRating-desc">🏆 {SORT_LABELS['criticRating-desc']}</option>
            <option value="platform-asc">🎮 {SORT_LABELS['platform-asc']}</option>
            <option value="title-asc">🔤 {SORT_LABELS['title-asc']}</option>
          </select>
          <div className="absolute right-2.5 pointer-events-none text-muted-foreground text-[10px]">
            ▼
          </div>
        </div>

        {/* Filtre Plateforme */}
        <div className="relative inline-flex items-center">
          <div className="absolute left-2.5 pointer-events-none text-muted-foreground flex items-center">
            <Gamepad2 className="w-3.5 h-3.5" />
          </div>
          <select
            value={platformFilter}
            onChange={handlePlatformSelect}
            className={`h-8 pl-8 pr-7 rounded-xl text-xs font-medium appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-brand shadow-sm transition-all ${
              platformFilter !== 'all'
                ? 'bg-brand/10 text-brand border-brand/40 font-semibold'
                : 'bg-card dark:bg-neutral-900/60 border-border text-foreground hover:border-brand/50'
            } border`}
            title="Filtrer par plateforme"
          >
            <option value="all">Toutes les plateformes</option>
            {APP_PLATFORMS.map((plat) => (
              <option key={plat} value={plat}>
                {plat}
              </option>
            ))}
          </select>
          <div className="absolute right-2.5 pointer-events-none text-muted-foreground text-[10px]">
            ▼
          </div>
        </div>

        {/* Filtre Année */}
        <div className="relative inline-flex items-center">
          <div className="absolute left-2.5 pointer-events-none text-muted-foreground flex items-center">
            <Calendar className="w-3.5 h-3.5" />
          </div>
          <select
            value={yearFilter}
            onChange={handleYearSelect}
            className={`h-8 pl-8 pr-7 rounded-xl text-xs font-medium appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-brand shadow-sm transition-all ${
              yearFilter !== 'all'
                ? 'bg-brand/10 text-brand border-brand/40 font-semibold'
                : 'bg-card dark:bg-neutral-900/60 border-border text-foreground hover:border-brand/50'
            } border`}
            title="Filtrer par année de sortie ou de fin"
          >
            <option value="all">Toutes les années</option>
            {availableYears.map((year) => (
              <option key={year} value={String(year)}>
                {year}
              </option>
            ))}
          </select>
          <div className="absolute right-2.5 pointer-events-none text-muted-foreground text-[10px]">
            ▼
          </div>
        </div>

        {/* Toggle Rapide GOTY Top 10 */}
        <Button
          type="button"
          size="sm"
          variant={gotyOnly ? 'default' : 'outline'}
          onClick={handleToggleGoty}
          className={`h-8 text-xs rounded-xl px-2.5 flex items-center gap-1.5 transition-all ${
            gotyOnly
              ? 'bg-amber-500 text-neutral-950 font-bold border-amber-400 shadow-md shadow-amber-500/20 hover:bg-amber-400'
              : 'border-border bg-card dark:bg-neutral-900/60 text-muted-foreground hover:text-foreground hover:border-amber-500/40'
          }`}
          title="Afficher uniquement les candidats sélectionnés pour votre Top 10 GOTY"
        >
          <Trophy className={`w-3.5 h-3.5 ${gotyOnly ? 'text-neutral-950 fill-neutral-950' : 'text-amber-500'}`} />
          <span>GOTY</span>
        </Button>

        {/* Bouton de réinitialisation si des filtres sont actifs */}
        {hasActiveFilters && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleReset}
            className="h-8 text-xs px-2 text-muted-foreground hover:text-foreground rounded-xl flex items-center gap-1 hover:bg-muted"
            title="Réinitialiser tous les filtres secondaires"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">Effacer filtres</span>
          </Button>
        )}
      </div>

      {/* Indicateur de jeux affichés vs total */}
      <div className="text-[11px] text-muted-foreground font-medium ml-auto flex items-center gap-1">
        {hasActiveFilters ? (
          <span>
            <strong className="text-foreground font-semibold">{filteredCount}</strong> sur {totalCount} jeux
          </span>
        ) : (
          <span>{totalCount} jeu{totalCount > 1 ? 'x' : ''}</span>
        )}
      </div>
    </div>
  );
}

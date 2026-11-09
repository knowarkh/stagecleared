import { useMemo } from 'react';
import {
  ArrowUpDown,
  Gamepad2,
  Calendar,
  Trophy,
  RotateCcw,
  LayoutGrid,
  List,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CustomSelect, type SelectOption } from '@/components/ui/select';
import { APP_PLATFORMS, type LibrarySortOption, type LibraryLayoutMode } from '@/types/game';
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
  layoutMode: LibraryLayoutMode;
  onLayoutModeChange: (mode: LibraryLayoutMode) => void;
}

const SORT_OPTIONS: SelectOption<LibrarySortOption>[] = [
  { value: 'updatedAt-desc', label: 'Dernières modifications', icon: '🕒' },
  { value: 'completedAt-desc', label: 'Date de fin (Derniers finis)', icon: '🏁' },
  { value: 'releaseYear-desc', label: 'Sortie : Plus récents', icon: '📅' },
  { value: 'releaseYear-asc', label: 'Sortie : Plus anciens', icon: '📅' },
  { value: 'rating-desc', label: 'Note joueur (100 → 0)', icon: '⭐' },
  { value: 'criticRating-desc', label: 'Presse IGDB (100 → 0)', icon: '🏆' },
  { value: 'platform-asc', label: 'Plateforme (A → Z)', icon: '🎮' },
  { value: 'title-asc', label: 'Titre alphabétique (A → Z)', icon: '🔤' },
];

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
  layoutMode,
  onLayoutModeChange,
}: GameSortFilterBarProps) {
  const platformOptions: SelectOption[] = useMemo(() => {
    return [
      { value: 'all', label: 'Toutes les plateformes' },
      ...APP_PLATFORMS.map((plat) => ({
        value: plat,
        label: plat,
      })),
    ];
  }, []);

  const yearOptions: SelectOption[] = useMemo(() => {
    return [
      { value: 'all', label: 'Toutes les années' },
      ...availableYears.map((year) => ({
        value: String(year),
        label: `Année ${year}`,
        badge: String(year),
      })),
    ];
  }, [availableYears]);

  const handleToggleGoty = () => {
    haptics.toggle();
    onGotyOnlyToggle();
  };

  const handleReset = () => {
    haptics.selection();
    onResetFilters();
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      {/* Contrôles modernes de tri et filtres */}
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {/* Sélecteur de Tri */}
        <CustomSelect<LibrarySortOption>
          value={sortOption}
          onChange={onSortChange}
          options={SORT_OPTIONS}
          icon={<ArrowUpDown className="w-3.5 h-3.5" />}
          isActive={sortOption !== 'updatedAt-desc'}
          title="Ordre d'affichage de la ludothèque"
        />

        {/* Filtre Plateforme */}
        <CustomSelect
          value={platformFilter}
          onChange={onPlatformFilterChange}
          options={platformOptions}
          icon={<Gamepad2 className="w-3.5 h-3.5" />}
          isActive={platformFilter !== 'all'}
          title="Filtrer par plateforme"
        />

        {/* Filtre Année */}
        <CustomSelect
          value={yearFilter}
          onChange={onYearFilterChange}
          options={yearOptions}
          icon={<Calendar className="w-3.5 h-3.5" />}
          isActive={yearFilter !== 'all'}
          align="right"
          title="Filtrer par année de sortie ou de complétion"
        />

        {/* Bouton Tactile GOTY Top 10 */}
        <Button
          type="button"
          size="sm"
          variant={gotyOnly ? 'default' : 'outline'}
          onClick={handleToggleGoty}
          className={`h-8 text-xs rounded-xl px-2.5 flex items-center gap-1.5 transition-all select-none ${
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

      {/* Côté Droit : Sélecteur Grille/Liste & Indicateur de comptage */}
      <div className="flex items-center gap-2.5 ml-auto">
        {/* Bascule Grille / Liste */}
        <div className="flex items-center bg-muted/60 dark:bg-neutral-900/70 p-0.5 rounded-xl border border-border shrink-0 shadow-inner">
          <button
            type="button"
            onClick={() => {
              haptics.selection();
              onLayoutModeChange('grid');
            }}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
              layoutMode === 'grid'
                ? 'bg-card text-foreground font-semibold shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Affichage en Grille de jaquettes"
            aria-label="Affichage en Grille de jaquettes"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              haptics.selection();
              onLayoutModeChange('list');
            }}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
              layoutMode === 'list'
                ? 'bg-card text-foreground font-semibold shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
            title="Affichage en Liste détaillée"
            aria-label="Affichage en Liste détaillée"
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Indicateur de jeux affichés vs total */}
        <div className="text-[11px] text-muted-foreground font-medium shrink-0">
          {hasActiveFilters ? (
            <span>
              <strong className="text-foreground font-semibold">{filteredCount}</strong> sur {totalCount} jeux
            </span>
          ) : (
            <span>{totalCount} jeu{totalCount > 1 ? 'x' : ''}</span>
          )}
        </div>
      </div>
    </div>
  );
}

# 03 — Notation Centésimale, Double Jauge & Ludothèque

## 1. Échelle centésimale (0 à 100)

Contrairement aux systèmes à 5 étoiles ou sur 10, **StageCleared** impose une notation entière stricte de **0 à 100** :
- Alignement direct avec le consensus presse IGDB / Metacritic / OpenCritic sans perte de précision.
- Les paliers chromatiques sont centralisés dans `getRatingTier()` ([`src/lib/rating-utils.ts`](../../src/lib/rating-utils.ts)) :
  - `75 – 100` : **Émeraude** (*Acclamé / Prétendant GOTY*)
  - `50 – 74` : **Ambre** (*Mitigé / Joueurs avertis*)
  - `0 – 49` : **Rose** (*Déception critique*)

## 2. Double Jauge & Indice de Divergence Critique ($\Delta$)

La fonction `calculateCriticDelta()` ([`src/lib/rating-utils.ts`](../../src/lib/rating-utils.ts)) calcule l’écart dès que le joueur a attribué une note (`> 0`) et qu’une note presse IGDB est disponible :

$$\Delta = \text{Note Joueur} - \text{Note Presse IGDB}$$

| Plage $\Delta$ | Qualification (FR / EN) | Signification |
| :--- | :--- | :--- |
| $\Delta > +10$ | *Coup de Cœur Marginal* / *Sleeper Hit* | Pépite sous-estimée par la presse mais adorée par le joueur. |
| $+6 \le \Delta \le +10$ | *Regard Favorable* / *Favorable Stance* | Appréciation supérieure au consensus critique. |
| $-5 \le \Delta \le +5$ | *Alignement Parfait* / *Perfect Alignment* | Accord avec la critique internationale. |
| $-10 \le \Delta \le -6$ | *Regard Sévère* / *Critical View* | Plus exigeant que le consensus. |
| $\Delta < -10$ | *La Désillusion* / *The Disillusion* | Titre acclamé qui n’a pas convaincu le joueur. |

Le composant [`GameRatingGauge`](../../src/components/game/game-rating-gauge.tsx) combine les deux barres de progression et un slider tactile avec retour haptique (`haptics.slider()`).

## 3. Gestion de la Ludothèque, Tris & Filtres (`src/App.tsx`)

La vue Ludothèque ([`src/App.tsx`](../../src/App.tsx) et [`GameSortFilterBar`](../../src/components/game/game-sort-filter-bar.tsx)) sépare le contrôle en deux niveaux :
1. **Puces de statuts majeurs :** *Tous*, *En cours*, *Terminés*, *Platine / 100 %*, *Backlog*, *Wishlist*, *Abandonnés* (avec compteurs réactifs `useLibraryStats`).
2. **Outils de tri et filtres secondaires :**
   - **8 modes de tri (`LibrarySortOption`) :** dernière modification (`updatedAt-desc`), date de fin (`completedAt-desc`), année de sortie (`releaseYear-desc` / `asc`), note personnelle, note presse, plateforme, ordre alphabétique.
   - **Filtres :** plateforme, année (sortie ou complétion), et interrupteur **Candidats GOTY** (`isGotyCandidate`).
   - **Double affichage :** Grille de jaquettes HD (`grid`) ou Liste détaillée ([`GameListItem`](../../src/components/game/game-list-item.tsx)).

### Arbitrage Tri en mémoire (`useMemo`) vs Index composés Dexie
Combiner 8 tris avec 3 filtres orthogonaux nécessiterait une explosion combinatoire d’index composés dans IndexedDB. Pour une ludothèque personnelle (quelques dizaines à quelques milliers de titres), le filtrage par `status` via Dexie suivi du tri/filtrage secondaire mémorisé dans `useMemo` s’exécute en moins de 1 ms et reste trivial à maintenir.


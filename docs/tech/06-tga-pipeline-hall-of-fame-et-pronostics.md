# 06 — The Game Awards : Archives 2014–2026, Pipeline d’Ingestion & Pronostics

## 1. Cycle de vie et Architecture UX à Deux Piliers

Le module [`TgaView`](../../src/components/tga/tga-view.tsx) est scindé au niveau supérieur en deux vues majeures distinctes évitant toute confusion temporelle :

1. **🏆 Course GOTY {CURRENT_TGA_YEAR} (En cours) :**
   - QG interactif de la saison en direct, articulé autour de deux sous-onglets :
     - **🔥 Prétendants GOTY :** radar temps réel IGDB (`type=pretenders`) fusionné avec la ludothèque locale (`candidatePoolForYear`), filtrable par statut et favoris.
     - **🗳️ Grille & Pronostics :** double vote (*❤️ Coup de Cœur* et *🏆 Pari officiel*) sur les **8 grandes catégories maîtresses permanentes** (`CORE_RECURRING_TGA_CATEGORIES`) en phase anticipée via [`TgaGamePickerModal`](../../src/components/tga/tga-game-picker-modal.tsx) (sélecteur visuel avec jaquettes et recherche IGDB), rapprochées automatiquement dès publication de l'ensemble des catégories officielles. L'évaluation de cérémonie (`Exact` / `Manqué`) ne s'active que lorsqu'un lauréat officiel (`winner: true`) est présent dans la catégorie.
     - Bouton contextuel **« Exporter mes Pronostics »** dans la bannière de la grille ouvrant le modal d'export (Mes Pronostics TGA par défaut + Mon Top 3 GOTY personnel).

2. **🏛️ Archives & Panthéon (2014 → Année passée) :**
   - Espace dédié à la mémoire historique du jeu vidéo :
     - **👑 Hall of Fame GOTY :** rétrospective des 12 lauréats suprêmes depuis 2014 avec export social Retina dédié.
     - **Frise chronologique des éditions passées :** consultation intégrale des nominations et vainqueurs officiels de chaque année archivée.
   - Exclusion stricte des actions de pronostic et d'export contemporain hors de propos.

## 2. Registre multi-éditions (`src/data/tga/`)

Les données officielles sont stockées par édition dans `src/data/tga/{year}.json` (`2014.json` à `2026.json`) et exposées par [`src/data/tga/index.ts`](../../src/data/tga/index.ts) via `TGA_EDITIONS`, `AVAILABLE_TGA_YEARS` et `getTgaEdition(year)`.

Les constantes temporelles (`FIRST_TGA_YEAR`, `CURRENT_YEAR`, `CURRENT_TGA_YEAR`, `LAST_COMPLETED_TGA_YEAR`, `isArchiveTgaYear`, `isCurrentTgaYear`) sont centralisées dans [`src/lib/tga-constants.ts`](../../src/lib/tga-constants.ts).

## 3. Hub de Partage TGA Unifié (`TgaShareModal`) & Export Social HD

[`TgaShareModal`](../../src/components/tga/top3-goty-modal.tsx) (intitulé « Exporter mes Pronostics TGA ({year}) ») centralise l'ensemble des exports visuels sociaux de la saison TGA sous une modale unifiée à deux onglets :

1. **Onglet 1 (défaut) : Mes Pronostics TGA (Catégories Votées) :**
   - Synthèse des votes enregistrés sur l'ensemble des catégories officielles votées (ou des 8 catégories récurrentes en phase anticipée) avec résolution de jaquettes depuis la ludothèque, le pool prétendants et les nominés officiels.
   - Pour chaque catégorie, affichage du double vote : **Pari Vainqueur 🏆** et **Coup de Cœur ❤️** avec jaquettes miniatures Retina et titres.
   - Modale structurée en `flex-col` avec pied de page fixe (*sticky footer*) pour garantir l'accessibilité immédiate des boutons **Partager** et **Télécharger PNG HD** sur mobile sans piège de défilement imbriqué.
   - Export Retina généré à 100% côté client (`720px` × `pixelRatio: 2` = `1440px`), rendu hors du conteneur transformé de la modale pour éviter tout rognage Canvas sur mobile.

2. **Onglet 2 : Mon Top 3 GOTY Personnel :**
   - Composition d'un podium annuel de 1 à 3 jeux (sélection rapide tactile ou réorganisation par glisser-déposer HTML5).
   - Persistance locale dans IndexedDB sous le slug dédié `PERSONAL_GOTY_PODIUM_SLUG` (`personal-goty-podium`) avec badges Or / Argent / Bronze, double notation (note personnelle /100 vs note presse IGDB) et calcul du $\Delta$ critique.
   - Carte sociale Retina haute résolution (`1080px`, hauteur dynamique adaptative selon le mode Solo, Duo ou Trio).

L'accès à cette modale s'effectue directement depuis le bouton « Exporter mes Pronostics » dans la bannière de « Grille & Pronostics ».

## 4. Pipeline d’ingestion automatisé (`scripts/sync-tga.ts`)

Le script [`scripts/sync-tga.ts`](../../scripts/sync-tga.ts) (`npm run sync:tga`) synchronise les nominés et lauréats :
- **Sources multi-canaux :** `thegameawards.com` (GraphQL / `__NEXT_DATA__`) avec repli résilient sur l’API REST **MediaWiki Wikipédia** (`The_Game_Awards_{year}`).
- **Réconciliation IGDB & intégrité pré-cérémonie :** nettoyage ciblé des titres (préservation des traits d’union internes tels que *Spider-Man* ou *Half-Life*), filtrage strict des colonnes d'en-têtes (sans exclure *Game of the Year* ni *Games for Impact*), pondération IGDB par `game_type`, `version_parent` et notoriété, score de similarité (Sørensen-Dice) avec pondération temporelle, IDs de repli déterministes, et détection stricte du lauréat par double dague (`‡`) sur l'édition courante afin d'éviter tout faux gagnant avant la cérémonie.
- **Automatisation GitHub Actions ([`.github/workflows/sync-tga.yml`](../../.github/workflows/sync-tga.yml)) :** exécution quotidienne planifiée entre le 15 novembre et le 15 décembre (ou manuelle via `workflow_dispatch`), commit automatique des deltas dans `src/data/tga/`, rapport *Job Summary* et création automatique de GitHub Issues en cas de nouvelles données ou d’échec.

## 5. Modularité Rétrogaming (`enableTgaModule`)

Les joueurs souhaitant utiliser StageCleared exclusivement comme tracker personnel / rétrogaming peuvent désactiver l’onglet TGA via `AppSettings.enableTgaModule` dans [`SettingsView`](../../src/components/settings/settings-view.tsx) :
- La vue active est dérivée dans [`App.tsx`](../../src/App.tsx) sans `useEffect` (`currentView`).
- [`BottomDock`](../../src/components/layout/bottom-dock.tsx) adapte automatiquement sa grille mobile de `grid-cols-5` à `grid-cols-4`.


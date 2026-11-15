# 06 — The Game Awards : Archives 2014–2026, Pipeline d’Ingestion & Pronostics

## 1. Cycle de vie annuel du module TGA

Le module [`TgaView`](../../src/components/tga/tga-view.tsx) couvre trois phases annuelles ainsi que les archives historiques :
1. **Janvier → Mi-Novembre (Mode Prétendants & Pronostics anticipés) :**
   - Flux temps réel IGDB `type=pretenders` fusionné avec les jeux de l’année issus de la ludothèque locale (`candidatePoolForYear`).
   - **Double Slot anticipé** sur les catégories permanentes récurrentes (`CORE_RECURRING_TGA_CATEGORIES` dans [`src/lib/tga-constants.ts`](../../src/lib/tga-constants.ts)) : *❤️ Coup de Cœur Personnel* et *🏆 Pari du Jury*, rapprochés automatiquement lors de l’annonce officielle de novembre.
2. **Mi-Novembre → Cérémonie (Grille Officielle) :**
   - Double vote sur les catégories officielles (`predictedGameId` et `favoriteGameId` persistés dans `db.predictions`).
3. **Soir de Cérémonie & Archives (`2014`–`2026`) :**
   - Affichage des lauréats (`winner: true`), calcul du taux de réussite sur les éditions pronostiquées, et **Hall of Fame GOTY** retraçant tous les gagnants depuis 2014 (avec export social 16:9 / grille complète).

## 2. Registre multi-éditions (`src/data/tga/`)

Les données officielles sont stockées par édition dans `src/data/tga/{year}.json` (`2014.json` à `2026.json`) et exposées par [`src/data/tga/index.ts`](../../src/data/tga/index.ts) via `TGA_EDITIONS`, `AVAILABLE_TGA_YEARS` et `getTgaEdition(year)`.

Les constantes temporelles (`FIRST_TGA_YEAR`, `CURRENT_YEAR`, `CURRENT_TGA_YEAR`, `LAST_COMPLETED_TGA_YEAR`, `isArchiveTgaYear`, `isCurrentTgaYear`) sont centralisées dans [`src/lib/tga-constants.ts`](../../src/lib/tga-constants.ts).

## 3. Podium Top 3 GOTY Personnel (`Top3GotyModal`)

[`Top3GotyModal`](../../src/components/tga/top3-goty-modal.tsx) permet de composer un podium annuel de 1 à 3 jeux (sélection + réorganisation par glisser-déposer HTML5), persisté en IndexedDB dans `db.predictions` sous le slug dédié `PERSONAL_GOTY_PODIUM_SLUG` (`personal-goty-podium`) avec badges olympiques Or / Argent / Bronze et export HD dédié. Pour l’édition en cours (`isCurrentTgaYear`), un sous-onglet dédié **Mes Candidats GOTY** (`my-goty`) intercalé entre *Prétendants* et *Grille Officielle* centralise la présélection issue de la ludothèque et l’accès au podium sans surcharger les deux autres vues.

## 4. Pipeline d’ingestion automatisé (`scripts/sync-tga.ts`)

Le script [`scripts/sync-tga.ts`](../../scripts/sync-tga.ts) (`npm run sync:tga`) synchronise les nominés et lauréats :
- **Sources multi-canaux :** `thegameawards.com` (GraphQL / `__NEXT_DATA__`) avec repli résilient sur l’API REST **MediaWiki Wikipédia** (`The_Game_Awards_{year}`).
- **Réconciliation IGDB :** nettoyage ciblé des titres (préservation des traits d’union internes tels que *Spider-Man* ou *Half-Life*), score de similarité (Sørensen-Dice) avec pondération temporelle sur l’année cible, élimination des mods/romhacks et traitement spécifique des catégories non-jeu (*Best Performance*, *Adaptation*, *Esports*).
- **Automatisation GitHub Actions ([`.github/workflows/sync-tga.yml`](../../.github/workflows/sync-tga.yml)) :** exécution quotidienne planifiée entre le 15 novembre et le 15 décembre (ou manuelle via `workflow_dispatch`), commit automatique des deltas dans `src/data/tga/`, rapport *Job Summary* et création automatique de GitHub Issues en cas de nouvelles données ou d’échec.

## 5. Modularité Rétrogaming (`enableTgaModule`)

Les joueurs souhaitant utiliser StageCleared exclusivement comme tracker personnel / rétrogaming peuvent désactiver l’onglet TGA via `AppSettings.enableTgaModule` dans [`SettingsView`](../../src/components/settings/settings-view.tsx) :
- La vue active est dérivée dans [`App.tsx`](../../src/App.tsx) sans `useEffect` (`currentView`).
- [`BottomDock`](../../src/components/layout/bottom-dock.tsx) adapte automatiquement sa grille mobile de `grid-cols-5` à `grid-cols-4`.


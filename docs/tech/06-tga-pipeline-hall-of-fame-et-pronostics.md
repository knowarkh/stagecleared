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

## 3. Hub de Partage TGA Unifié (`TgaShareModal`) & Export Social HD

[`TgaShareModal`](../../src/components/tga/top3-goty-modal.tsx) (anciennement `Top3GotyModal`) centralise l'ensemble des exports visuels sociaux de la saison TGA sous une modale unifiée à deux onglets :

1. **Onglet 1 : Mon Top 3 GOTY Personnel :**
   - Composition d'un podium annuel de 1 à 3 jeux (sélection rapide tactile ou réorganisation par glisser-déposer HTML5).
   - Persistance locale dans IndexedDB sous le slug dédié `PERSONAL_GOTY_PODIUM_SLUG` (`personal-goty-podium`) avec badges Or / Argent / Bronze, double notation (note personnelle /100 vs note presse IGDB) et calcul du $\Delta$ critique.
   - Carte sociale Retina haute résolution (`1080px`, hauteur dynamique adaptative selon le mode Solo, Duo ou Trio).

2. **Onglet 2 : Mes Pronostics TGA (Grille Officielle des 8 Catégories Phares) :**
   - Synthèse élégante des votes enregistrés sur les **8 catégories récurrentes maîtresses** (`CORE_RECURRING_TGA_CATEGORIES`).
   - Pour chaque catégorie, affichage du double vote : **Pari Vainqueur 🏆** et **Coup de Cœur ❤️** avec jaquettes miniatures Retina et titres.
   - Badge de progression en temps réel : `{votedCount} / 8 catégories votées` (avec badge de validation « Grille 100% Complète »).
   - Export carré Retina 1:1 (`1080x1080`), taillé pour les publications Twitter/X, Instagram et Discord, généré à 100% côté client via Canvas HTML5 (`html-to-image`).

L'accès à ce hub est accessible de manière contextuelle depuis le bouton principal « Partager & Exporter » du header TGA, depuis l'onglet « Mes Candidats GOTY » (`tab='goty'`), ainsi que directement depuis la bannière de « Grille & Pronostics » (`tab='predictions'`).

## 4. Pipeline d’ingestion automatisé (`scripts/sync-tga.ts`)

Le script [`scripts/sync-tga.ts`](../../scripts/sync-tga.ts) (`npm run sync:tga`) synchronise les nominés et lauréats :
- **Sources multi-canaux :** `thegameawards.com` (GraphQL / `__NEXT_DATA__`) avec repli résilient sur l’API REST **MediaWiki Wikipédia** (`The_Game_Awards_{year}`).
- **Réconciliation IGDB :** nettoyage ciblé des titres (préservation des traits d’union internes tels que *Spider-Man* ou *Half-Life*), score de similarité (Sørensen-Dice) avec pondération temporelle sur l’année cible, élimination des mods/romhacks et traitement spécifique des catégories non-jeu (*Best Performance*, *Adaptation*, *Esports*).
- **Automatisation GitHub Actions ([`.github/workflows/sync-tga.yml`](../../.github/workflows/sync-tga.yml)) :** exécution quotidienne planifiée entre le 15 novembre et le 15 décembre (ou manuelle via `workflow_dispatch`), commit automatique des deltas dans `src/data/tga/`, rapport *Job Summary* et création automatique de GitHub Issues en cas de nouvelles données ou d’échec.

## 5. Modularité Rétrogaming (`enableTgaModule`)

Les joueurs souhaitant utiliser StageCleared exclusivement comme tracker personnel / rétrogaming peuvent désactiver l’onglet TGA via `AppSettings.enableTgaModule` dans [`SettingsView`](../../src/components/settings/settings-view.tsx) :
- La vue active est dérivée dans [`App.tsx`](../../src/App.tsx) sans `useEffect` (`currentView`).
- [`BottomDock`](../../src/components/layout/bottom-dock.tsx) adapte automatiquement sa grille mobile de `grid-cols-5` à `grid-cols-4`.


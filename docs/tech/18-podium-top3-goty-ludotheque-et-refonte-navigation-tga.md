# Fiche Technique 18 : Podium Top 3 GOTY Personnel, Refonte Navigation TGA & Préservation des Titres 🎮🏆

## 🎯 Contexte & Enjeux Métier

Dans **StageCleared**, l'onglet The Game Awards ne doit pas se limiter à un simple catalogue passif de l'académie américaine, mais doit incarner la promesse **Local-First & Souveraine** : permettre au joueur de célébrer **ses propres favoris de l'année** issus de sa collection locale, et de partager son propre podium Game of the Year.

Cette itération résout quatre défis ergonomiques, sémantiques et techniques majeurs :
1. **Refonte de la Navigation TGA sur 2 Lignes Dédiées :** Élimination de la collision des barres de défilement horizontal constatée sur mobile et tablettes en dissociant la navigation par sous-onglets (`Prétendants GOTY`, `Palmarès`, `Hall of Fame`) du sélecteur d'édition historique (`2026 ✨` à `2014`).
2. **Correction Critique de Troncation des Titres à Traits d'Union :** Résolution d'un bug dans l'expression régulière de nettoyage qui transformait des titres cultes tels que *Marvel's Spider-Man 2* en *Marvel's Spider*, *Half-Life: Alyx* en *Half*, ou *One-Punch Man* en *One.*.
3. **Plafond d'Ingestion Anti-Accumulation pour la Performance d'Acteur :** Blocage strict de la fusion des tables récapitulatives ou historiques annexes de Wikipédia afin de garantir qu'une édition ne présente que ses 5 ou 6 nommés contemporains.
4. **Moteur d'Export Ciblé : "Mon Podium Top 3 GOTY" :** Remplacement de l'export lourd et fragile de la grille intégrale (30 catégories, plus de 150 jaquettes soumises aux aléas CORS et de mémoire) par une modale interactive permettant de sélectionner, classer (1er 🥇, 2ème 🥈, 3ème 🥉) et exporter un visuel Retina HD focalisé sur la collection personnelle du joueur.

---

## 🏛️ 1. Architecture & Décisions Techniques

### A. Anatomie de la Régression de Titre (*Spider-Man*, *Half-Life*)

Dans le script d'ingestion `scripts/sync-tga.ts`, le nettoyage des suffixes studio/éditeur utilisait initialement :
```typescript
// ❌ Bug identifié : \s* autorise zéro espace avant et après le trait d'union !
s = s.replace(/\s*–\s*.*$/, '').replace(/\s*-\s*.*$/, '');
```
Dans *Marvel's Spider-Man 2*, le trait d'union interne de `Spider-Man` n'a aucun espace autour de lui. En rencontrant `-`, `\s*-\s*.*$` consommait l'intégralité de la chaîne à partir de `-Man 2`, réduisant le titre à `Marvel's Spider` ! Le même phénomène réduisait *Half-Life: Alyx* à *Half* et *One-Punch Man* à *One.*.

**Solution mise en œuvre :**
```typescript
// ✅ Correction : exigence formelle d'espaces autour du tiret séparateur
if (!preserveRole) {
  s = s.replace(/\s+[-–—]\s+.*$/, '');
}
```
Les mots composés contenant des traits d'union non entourés d'espaces (*Spider-Man*, *Half-Life*, *Pac-Man*, *Mega-Man*, *X-Men*) restent intacts, tandis que les séparateurs éditeur de Wikipédia (`Jeu – Studio / Publisher`) sont scrupuleusement tronqués.

---

### B. Refonte Ergonomique de l'En-tête TGA sur Deux Lignes Dédiées

Sur écran réduit, juxtaposer les onglets d'état et le sélecteur d'éditions sur une même rangée flex provoquait une compression inesthétique et l'apparition de deux barres de défilement horizontal superposées.

La structure a été refondue en **2 lignes indépendantes, aérées et fluides** :
- **Ligne 1 : Les Sous-Onglets Métier :**
  Pills larges à forte valeur d'action : `[ ✨ Prétendants GOTY ] [ 🏆 Palmarès 2024 ] [ 👑 Hall of Fame GOTY ]`.
- **Ligne 2 : Le Sélecteur d'Édition (2026 ✨ à 2014) :**
  Un ruban autonome plein écran avec badge `[ 🕐 Édition TGA ]`, autorisant un scroll horizontal naturel sans entrer en concurrence avec les sous-onglets.

---

### C. Drag-and-Drop HTML5 & Modale Adaptative 1 à 3 Jeux (`Top3GotyModal`)

La modale de composition du palmarès personnel propose une ergonomie tactile et souris complète :
1. **Drag-and-Drop HTML5 Infaillible :**
   - Glisser depuis la ludothèque vers n'importe quelle marche (#1, #2, #3).
   - Glisser d'une marche à l'autre pour intervertir ou promouvoir des titres.
   - Types MIME `application/json` et `text/plain` avec `effectAllowed = 'all'`, éliminant les blocages cross-navigateurs (Chromium/Firefox/WebKit).
   - États de survol visuels dynamiques (`ring-2 ring-amber-400 scale-[1.02]`).
2. **Assignation Directe en 1 Clic (Ergonomie Mobile) :**
   - Clic sur la jaquette d'un jeu pour l'assigner instantanément au premier slot libre.
   - Boutons `#1`, `#2`, `#3` pour une attribution déterministe immédiate sans nécessiter de geste de glissement.
3. **Mise en Page Sociale Adaptative (1, 2 ou 3 jeux) :**
   - **1 seul jeu (Hero Ultime) :** Présentation majestueuse centrée (`w-[420px]`), grande jaquette, couronne dorée, note centésimale et delta critique, sans aucune case vide inesthétique sur les côtés.
   - **2 jeux (Duo 1er & Dauphin) :** Mise en page 2 colonnes équilibrée.
   - **3 jeux (Podium 3 Marches) :** Marches surélevées avec vainqueur central rehaussé.

---

### D. Hiérarchie Temporelle & Navigation TGA (Années en Ligne 1 & Hall of Fame Dédié)

Afin d'offrir une clarté absolue entre le contexte temporel (l'année consultée) et le mode de vue (prétendants vs palmarès officiel) :
1. **Ligne 1 : Le Sélecteur d'Éditions (Années) & Bouton Hall of Fame :**
   - Placée **en première position**, avec mise en avant immédiate de l'édition courante (`2026 ✨`) via une bordure et un fond ambrés distinctifs (`border-amber-500/50 bg-amber-500/10`).
   - Le bouton **`👑 Hall of Fame GOTY`** est positionné **immédiatement à côté** de ce ruban d'années sur la Ligne 1.
   - **Comportement exclusif du Hall of Fame :** Le Hall of Fame étant une vue rétrospective globale (2014 à nos jours), l'activation de ce mode **masque intégralement la Ligne 2** (les sous-onglets spécifiques aux éditions annuelles n'ont pas lieu d'être affichés).
2. **Ligne 2 : Sous-Onglets Contextuels de l'Édition :**
   - Affichée uniquement lorsque l'on consulte une édition annuelle (`activeSubView !== 'hall-of-fame'`).
   - Pour l'année en cours : `[ ✨ Prétendants GOTY ({count}) ] [ 🏆 Grille & Pronostics ({count}) ]`.
   - Pour les archives passées : `[ 🏆 Palmarès {year} ({count}) ]`.
3. **Mise en Avant "Local-First" de la Ludothèque Personnelle :**
   - Dans l'onglet *Grille & Pronostics* de l'année courante, la carte **"Mes Candidats GOTY (Ma Ludothèque)"** est affichée **en toute première position** (au-dessus du bandeau d'attente des nominations de l'académie de novembre).
   - Si le joueur n'a pas encore tagué de candidat pour l'année, un encart d'invitation convivial `+ Composer mon Podium GOTY {selectedYear}` lui permet d'ouvrir immédiatement la modale et de classer ses favoris.

---

### E. Immuabilité des Éditions Passées (2014–2025) & Suppression du Script One-Shot

Une décision architecturale structurante a été actée pour les archives de **The Game Awards** :

1. **Immuabilité des Palmarès Officiels Passés (`2014.json` à `2025.json`) :**
   Une fois une cérémonie achevée (comme l'édition **2025** couronnant *Clair Obscur: Expedition 33* avec 9 trophées historiques), ses catégories, nommés et lauréats sont **figés dans l'histoire**.
   - Dans [`scripts/sync-tga.ts`](../../scripts/sync-tga.ts), toute édition passée (`targetYear < CURRENT_YEAR`) déjà peuplée et validée est désormais **verrouillée par défaut en lecture seule** lors des synchronisations courantes (un drapeau explicite `--force-archive` est requis pour la ré-ingérer). Cela protège le palmarès contre toute régression de parsing externe et économise 100 % des quotas IGDB/Twitch.
2. **Suppression Définitive de `scripts/sanitize-tga-json.ts` :**
   Le script transitoire `sanitize-tga-json.ts` (qui avait servi de *one-shot* mais présentait le défaut d'avoir supprimé certains titres légitimes à cause de dates de portages IGDB ou remplacé des athlètes eSport par le nom de leur jeu en italique) a été **supprimé** du dépôt et de [`package.json`](../../package.json).
3. **Correction Native dans `scripts/sync-tga.ts` & Dictionnaire FR/EN Complet (`src/lib/tga-constants.ts`) :**
   - **Préservation intégrale des intitulés hors-jeu (`preserveFullEntry`) :** Lors de l'extraction MediaWiki, les catégories *Best Esports Athlete*, *Best Esports Team*, *Best Esports Coach*, *Best Esports Event*, *Content Creator* et *Best Performance* ne tronquent plus l'intitulé au seul bloc `<i>...</i>` (qui ne contenait que le nom du jeu en italique comme *League of Legends* ou *Counter-Strike 2*), mais conservent le nom complet du lauréat et de son équipe (ex. `Jung "Chovy" Ji-hoon (Gen.G – League of Legends)`, `Team Vitality (Counter-Strike 2)`).
   - **Normalisation des jeux Live Service :** Les jeux récurrents (*No Man's Sky*, *Final Fantasy XIV*, *Genshin Impact*, *Helldivers 2*, *Counter-Strike 2*, *League of Legends*, *Valorant*) pointent vers leur fiche canonique et non vers une extension ou un spin-off homonyme.
   - **Couverture bilingue FR/EN à 100 % :** [`src/lib/tga-constants.ts`](../../src/lib/tga-constants.ts) référence désormais l'intégralité des 50+ slugs historiques et modernes de 2014 à 2025 (alignés sur la nomenclature officielle et le palmarès Wikipédia francophone).

---

### F. Cohérence Temporelle & Unicité du Lauréat TGA

1. **Suppression des Limites Arbitraires :**
   - Suppression du plafond `nominees.length < 6` dans le script d'ingestion Wikipédia, garantissant l'évolutivité si l'académie venait à élargir le nombre de nommés.
2. **Filtrage des Faux Positifs Temporels :**
   - Rejet systématique de tout nominé dont la date de sortie est postérieure à l'année de la cérémonie (`releaseYear > targetYear`), à l'exception légitime de la catégorie "Jeu le plus attendu" (*Most Anticipated Game*).
3. **Unicité Inviolable du Lauréat :**
   - L'interface et le script garantissent qu'une catégorie officielle ne peut posséder qu'un seul et unique lauréat (`winner: true`), éliminant tout doublon de badges "LAURÉAT TGA".

---

### G. Mutualisation de la Carte "Mes Candidats GOTY (Ma Ludothèque)"

Afin de supprimer les doublons et les sauts d'interface lors de la navigation entre les sous-onglets :
- La carte **"Mes Candidats GOTY (Ma Ludothèque)"** a été extraite de l'intérieur de `Prétendants GOTY` et de `Grille & Pronostics` pour devenir un **composant mutualisé unique**.
- Elle se positionne directement sous le panneau de navigation principal dès qu'une édition annuelle est active (`activeSubView !== 'hall-of-fame'`).
- La bascule entre le flux dynamique des prétendants et la grille de pronostics conserve donc la sélection personnelle du joueur parfaitement stable au sommet.

---

### H. Harmonisation Esthétique du Podium GOTY & Rétrospective Wrapped

1. **Unification Visuelle du Podium GOTY (Export & Modale) :**
   - Élimination des fonds disparates argent (gris terne) et bronze (marron) sur les 2ème et 3ème places.
   - Les 3 cartes bénéficient du même dégradé sombre et ambré signature StageCleared (`from-amber-500/15 via-neutral-900/95 to-neutral-900/95 border border-amber-500/40`), avec les badges et notes en or ambré unifié (`bg-amber-500 text-neutral-950 font-black`).
   - La 1ère place conserve son élévation verticale (`-translate-y-4`) et sa bordure dorée renforcée pour marquer le chef-d'œuvre suprême.
2. **Résolution du Rognage Bas du Bilan Annuel (Wrapped Story) :**
   - **Dimensions Retina HD 9:16 :** Ajustement des dimensions de base de la carte Story de `420 x 746` à **`540 x 960`** (export natif en `1080 x 1920` avec `pixelRatio: 2`).
   - Gain de plus de 214 px de hauteur évitant tout débordement ou coupure du jeu totem, de la désillusion critique ou du filigrane de bas de page.
3. **Contrôle Granulaire de la « Plateforme Reine » :**
   - Ajout du paramètre `wrappedShowPlatform` dans `AppSettings` (`src/lib/theme.ts`) et dans les paramètres globaux.
   - Nouveau Switch de bascule dans le ruban de filtres du Wrapped permettant d'afficher ou masquer la plateforme dominante selon les préférences du joueur, avec réorganisation automatique de la grille en 2, 3 ou 4 colonnes.

---

## 🛡️ 2. Revue Qualité & DevSecOps

- **Compilation TypeScript Strict :** `tsc -b && vite build` validé avec succès (0 erreur).
- **Analyse Statique ESLint :** `npm run lint` validé avec 0 warning et 0 erreur.
- **Étanchéité des Secrets :** Aucun secret Twitch/IGDB présent côté client.
- **Local-First & Souveraineté :** Toutes les données proviennent d'IndexedDB via Dexie.js sans dépendance à un serveur cloud.

### F. Unification UX des Prétendants GOTY & Persistance IndexedDB du Podium Top 3
- **Migration du Podium Top 3 vers IndexedDB (`db.predictions`) :**
  - Le tuple ordonné `podiumGameIds?: [number | null, number | null, number | null]` est ajouté au contrat `TgaPrediction` (`src/types/game.ts`) sous la clé composite `['personal-goty-podium', year]`.
  - Cette architecture garantit que le classement exact du Podium (`🥇 #1`, `🥈 #2`, `🥉 #3`) est inclus nativement dans les exports JSON (`stagecleared-backup.json`) et la synchronisation Google Drive, avec migration transparente *one-shot* d'éventuelles anciennes clés `localStorage`.
- **Suppression du doublon cognitif « Cœur » vs « Candidat GOTY » :**
  - L'ancien vote isolé `goty-pretender` (bouton « Cœur » limité à un seul jeu et décorrélé de la ludothèque) est fusionné avec le système de **Candidat GOTY** (`UserGame.isGotyCandidate`).
  - Sur chaque carte du *Radar des Prétendants GOTY*, le bouton **`+ GOTY` / `GOTY ✓`** permet en **1 seul clic** de taguer un jeu comme Candidat GOTY (en l'ajoutant automatiquement à la ludothèque en statut `backlog` s'il n'y figurait pas encore), tandis que les médailles du Podium (`🥇 #1`, `🥈 #2`, `🥉 #3`) s'affichent dynamiquement sur les jaquettes.
- **Raffinement de la requête IGDB (`/api/games?type=pretenders`) & Filtres Client :**
  - Côté proxy (`api/games.ts`), filtrage strict sur `version_parent = null` (exclusion des bundles/éditions Deluxe), seuil de fiabilité critique (`(aggregated_rating >= 80 & aggregated_rating_count >= 2) | (total_rating >= 80 & total_rating_count >= 5)`), dédoublonnage par titre de base et tri composite départagé par le volume de critiques.
  - Côté client (`src/components/tga/tga-view.tsx`), ajout d'une barre de filtrage instantané (*Tous*, *Dans ma ludothèque*, *À découvrir*, *Mes Candidats GOTY*) et d'un sélecteur de tri (*Note Presse*, *Popularité Presse*, *Ma Note*).

### G. Pronostics Anticipés sur les 10 Grandes Catégories Permanentes & Rapprochement A Posteriori
- **Constante `CORE_RECURRING_TGA_CATEGORIES` (`src/lib/tga-constants.ts`) :**
  - Définit les 10 grandes catégories phares présentes chaque année aux Game Awards (`game-of-the-year`, `best-game-direction`, `best-narrative`, `best-art-direction`, `best-score-and-music`, `best-audio-design`, `best-independent-game`, `best-action-game`, `best-action-adventure-game`, `best-role-playing-game`) avec leurs slugs canoniques et affinités de genres IGDB (`genreHints`).
- **Sélecteur Réutilisable Élégant (`CustomSelect`) avec Groupes et Pictos :**
  - Dans l'en-tête de chaque catégorie en mode pronostics anticipés, intégration du composant réutilisable `CustomSelect` (`src/components/ui/select.tsx`) étendu avec support des en-têtes de groupes (`group`).
  - Le dropdown affiche un rendu glassmorphism élégant avec chevron animé, retour haptique, pictos au début de chaque entrée et badges de notes :
    - `🎮 Dans ma ludothèque` (jeux de la collection, triés par titre avec note joueur `★ X`).
    - `🔖 Dans ma wishlist` (jeux en attente, triés par titre).
    - `🔥 Prétendants Presse` (jeux IGDB éligibles $\ge 80$, triés par note critique avec badge score).
- **Rapprochement *a posteriori* automatique :**
  - Dès que `src/data/tga/{year}.json` reçoit les nominés officiels, les votes stockés dans IndexedDB (`[categorySlug, year]`) s'alignent automatiquement par `igdbId`.
  - Si un jeu pronostiqué en anticipé ne fait pas partie des 6 retenus par l'académie, le bandeau contextuel `📌 Votre pronostic anticipé [Titre] n'a pas été retenu par le jury dans cette catégorie` s'affiche au-dessus de la catégorie pour reporter sa voix en 1 clic.
- **Filigrane Dynamique Contextuel :**
  - Suppression de la mention anachronique « Grille officielle TGA 2026 » au profit d'une dénomination adaptative selon l'état de l'édition : *« Pronostics TGA 2026 »* en phase pré-cérémonie, *« Grille des Pronostics TGA {year} »* post-annonces, et *« The Game Awards {year} • Palmarès Officiel »* pour les archives.




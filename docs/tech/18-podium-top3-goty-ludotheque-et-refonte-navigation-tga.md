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

### D. Réorganisation de la Navigation & Boutons TGA

1. **Header Principal TGA (En Haut à Droite) :**
   - Remplacement du bouton `Mon Top 3 GOTY` par le bouton `👑 Hall of Fame` offrant une bascule instantanée entre la grille de l'année et l'histoire des grands vainqueurs depuis 2014.
2. **Carte "Mes Candidats GOTY (Ma Ludothèque)" :**
   - Reste la porte d'entrée de composition et d'export du palmarès personnel, avec le bouton `🏆 Exporter mon Top 3`.
   - Présente sur toutes les éditions (course 2026 et archives historiques 2014-2025).
3. **Vue Hall of Fame :**
   - Le badge statistique passif a été retiré pour céder la place aux boutons d'action concrets : `Exporter le Hall of Fame HD` et `Copier l'image`.

---

### E. Cohérence Temporelle & Unicité du Lauréat TGA

1. **Suppression des Limites Arbitraires :**
   - Suppression du plafond `nominees.length < 6` dans le script d'ingestion Wikipédia, garantissant l'évolutivité si l'académie venait à élargir le nombre de nommés.
2. **Filtrage des Faux Positifs Temporels :**
   - Rejet systématique de tout nominé dont la date de sortie est postérieure à l'année de la cérémonie (`releaseYear > targetYear`), à l'exception légitime de la catégorie "Jeu le plus attendu" (*Most Anticipated Game*).
3. **Unicité Inviolable du Lauréat :**
   - L'interface et le script garantissent qu'une catégorie officielle ne peut posséder qu'un seul et unique lauréat (`winner: true`), éliminant tout doublon de badges "LAURÉAT TGA".

---

## 🛡️ 2. Revue Qualité & DevSecOps

- **Compilation TypeScript Strict :** `tsc -b && vite build` validé avec succès (0 erreur).
- **Analyse Statique ESLint :** `npm run lint` validé avec 0 warning et 0 erreur.
- **Étanchéité des Secrets :** Aucun secret Twitch/IGDB présent côté client.
- **Local-First & Souveraineté :** Toutes les données proviennent d'IndexedDB via Dexie.js sans dépendance à un serveur cloud.


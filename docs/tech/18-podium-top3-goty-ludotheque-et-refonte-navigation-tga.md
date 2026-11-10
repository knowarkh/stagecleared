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

### C. Modale Interactive & Moteur d'Export "Mon Top 3 GOTY" (`Top3GotyModal`)

Plutôt que d'obliger le joueur à exporter une grille massive de 30 catégories qu'il n'a pas toutes jouées, le système propose désormais un **Podium GOTY personnalisé** :

```mermaid
flowchart TD
    A["Clic sur 'Mon Top 3 GOTY'"] --> B["Modale Top3GotyModal"]
    B --> C["Chargement des jeux de l'année (Dexie userGames)"]
    C --> D{"Nombre de candidats"}
    D -->|Jeux tagués isGotyCandidate| E["Pré-remplissage automatique des slots 1, 2, 3"]
    D -->|Aucun tagué| F["Suggestion des jeux les mieux notés de l'année"]
    E --> G["Interface d'ordonnancement (Interversion #1, #2, #3, Retrait)"]
    F --> G
    G --> H["Génération instantanée de la Carte Sociale HD (html-to-image)"]
    H --> I["Téléchargement PNG ou Copie Presse-Papier"]
```

#### Caractéristiques Clés du Moteur de Podium :
1. **Élévation Visuelle Hiérarchisée (16:9 / Retina 2x) :**
   - **Marche #1 (Centre) :** Tête de podium surélevée, lueur et bordure dorée, icône couronne `👑`, grande jaquette 3:4, note personnelle centésimale `★ 95/100`, badge Delta Critique $\Delta$ (+12 Coup de cœur).
   - **Marche #2 (Gauche) :** Médaille d'argent `🥈`, bordure argentée, note et delta critique.
   - **Marche #3 (Droite) :** Médaille de bronze `🥉`, bordure bronze, note et delta critique.
2. **Performance & Fiabilité Absolue :**
   - En réduisant la capture à seulement 3 jaquettes optimisées avec `crossOrigin="anonymous"`, le temps de rendu passe sous les 300 ms, sans dépassement mémoire ni timeout de rendu DOM.
3. **Persistance Locale :**
   - L'ordonnancement du podium de chaque année est conservé dans `localStorage` (`stagecleared_top3_goty_${year}`), assurant une reprise fluide sans ressaisie.

---

## 🛡️ 2. Revue Qualité & DevSecOps

- **Compilation TypeScript Strict :** `tsc -b && vite build` validé avec succès (0 erreur).
- **Analyse Statique ESLint :** `npm run lint` validé avec 0 warning et 0 erreur.
- **Étanchéité des Secrets :** Aucun secret Twitch/IGDB présent côté client.
- **Local-First & Souveraineté :** Toutes les données proviennent d'IndexedDB via Dexie.js sans dépendance à un serveur cloud.

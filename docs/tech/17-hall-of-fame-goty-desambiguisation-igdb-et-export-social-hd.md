# Fiche Technique 17 : Hall of Fame GOTY, Désambiguïsation IGDB & Export Social HD (16:9) 👑🏆

## 🎯 Contexte & Objectifs

The Game Awards (TGA) est l'événement planétaire majeur de l'industrie vidéoludique. Dans **StageCleared**, l'expérience TGA s'articule autour de 3 besoins utilisateurs fondamentaux :
1. **Consulter l'Histoire des GOTY ("Hall of Fame") :** Visualiser d'un coup d'œil l'ensemble des 12 jeux sacrés Jeu de l'Année depuis la création de la cérémonie en 2014, croisés avec la ludothèque personnelle du joueur (statut, note personnelle, ajout en 1 clic).
2. **Désambiguïsation Sémantique & Temporelle IGDB :** Éliminer définitivement les faux positifs de recherche (ex. *Super Mario Odyssey 64* au lieu de *Super Mario Odyssey*, *PUBG: Season 5* au lieu de *PUBG: Battlegrounds*, ou des jeux vidéo 2003 associés à des adaptations cinéma/séries télévisées).
3. **Partage Social Réseaux HD (16:9) :** Remplacer le rendu vertical monolithique de 10 000 px de haut (inadapté et illisible sur Discord/Twitter/Instagram) par un format compact, esthétique et parfaitement lisible mettant à l'honneur le GOTY et les 8 catégories maîtresses.

---

## 🏛️ 1. Architecture & Décisions Techniques

### A. Désambiguïsation Sémantique et Élimination des Mods / Romhacks
Lors d'une requête sur l'API IGDB v4, la recherche textuelle simple (`search "Super Mario Odyssey"`) renvoie de nombreux projets dérivés, romhacks et saisons de jeux service (*Super Mario Odyssey 64*, *Super Mario Odyssey F.L.U.D.D.*, *PUBG: Season 5*).

Pour garantir que le jeu officiel de l'année cible est systématiquement retenu, notre algorithme pondère le score de similarité de Dice avec 3 garde-fous :
- **Malus Mots Modificateurs (-1.5) :** Détection de mots clés suspects (`64`, `romhack`, `mod`, `demake`, `dlc`, `pack`, `bundle`, `season`, `expansion`, `f.l.u.d.d.`) s'ils sont absents du titre extrait de Wikipédia.
- **Bonus Identité Stricte (+1.5) :** Si le nom retourné par IGDB correspond exactement au titre Wikipédia nettoyé.
- **Bonus Temporel (+1.0 pour année exacte, +0.5 pour N±1) :** Récompense la sortie contemporaine de la cérémonie.

```typescript
// Extrait de l'algorithme de scoring dans scripts/sync-tga.ts
const modifierWords = ['64', 'romhack', 'mod', 'demake', 'dlc', 'pack', 'bundle', 'season'];
for (const word of modifierWords) {
  const wordRegex = new RegExp(`\\b${word}\\b`, 'i');
  if (wordRegex.test(candidateLower) && !wordRegex.test(queryLower)) {
    score -= 1.5; // Pénalité éliminatoire pour les mods et saisons
  }
}
```

### B. Traitement Spécialisé des Catégories Hors-Jeu (Adaptations & eSport)
La catégorie "Meilleure Adaptation" récompense des films, des séries télévisées ou des animes (*The Last of Us HBO*, *Arcane*, *Fallout*, *A Minecraft Movie*).
- **Problème initial :** L'envoi de ces titres à IGDB provoquait un matching aberrant avec des jeux vidéo homonymes (ex. *Tom Clancy's Splinter Cell 2003* pour la série anime *Deathwatch*), affichant des jaquettes de jeux et le bouton "+ Ajouter à ma ludothèque".
- **Solution mise en place :** Inclusion stricte de `catType === 'adaptation'` dans `isNonGameCategory()`. Pour ces catégories, aucun appel IGDB n'est émis, un identifiant déterministe synthétique est attribué, et le composant `NomineeVisual` affiche systématiquement la tuile stylisée avec icône `Tv` (Série / Film) sans bouton d'ajout à la ludothèque.

### C. Déterminisme du Lauréat Unique (Anti-Accumulation)
Sur Wikipédia, la mention du gagnant officiel s'appuie sur le symbole double obèle `‡` (`&Dagger;`, `&#8225;`).
Afin d'éviter toute accumulation de lauréats due à des balises `<b>` orphelines (notamment sur "Meilleure Performance d'Acteur"), l'ingestion respecte un ordre de priorité strict :
1. Présence d'un symbole `‡` : seul l'élément porteur de l'obèle est marqué `winner: true`.
2. Absence d'obèle : seul le tout premier élément balisé en gras est retenu.
3. Tous les autres nommés de la catégorie reçoivent obligatoirement `winner: false`.

---

## 👑 2. Le Hall of Fame GOTY (2014 - Aujourd'hui)

Le nouvel onglet **👑 Hall of Fame GOTY** agrège dynamiquement l'ensemble des archives depuis la fondation des Game Awards en 2014 :

- **Richesse visuelle :** Affichage en cartes Retina avec le macaron doré de l'année (`🏆 2024`, `🏆 2023`, etc.).
- **Croisement Local-First :** Si le jeu est présent dans la base IndexedDB locale, son statut actuel (*Terminé, En cours, 100%*) et sa note centésimale (*★ 96/100*) sont affichés en temps réel via `useLiveQuery`.
- **Ajout en 1 clic :** Si le chef-d'œuvre n'est pas encore dans la collection, un bouton direct permet de l'ajouter immédiatement à la ludothèque locale.
- **Passerelle temporelle :** Un bouton direct *"Explorer l'édition {année} →"* bascule instantanément vers la grille complète de la cérémonie correspondante.

---

## 🎨 3. Moteur d'Exportation Social HD (16:9 & Full Grid)

L'export d'une grille officielle de 30 catégories générait une image verticale de ~10 000 px de haut, illisible une fois compressée sur les réseaux sociaux.

Pour pallier ce problème, un **Modal de Sélection d'Export** a été conçu :

```
                  ┌──────────────────────────────────────────────┐
                  │          Exporter le Palmarès TGA            │
                  ├──────────────────────────────────────────────┤
                  │ 🌟 Palmarès Majeur HD (16:9) [Recommandé]     │
                  │    - Hero GOTY grand format                  │
                  │    - 8 Catégories reines en grille 2x4       │
                  │    - Idéal Twitter, Discord, Instagram, Post │
                  ├──────────────────────────────────────────────┤
                  │ 📜 Grille Complète HD                        │
                  │    - L'intégralité des 30+ catégories        │
                  │    - Archive exhaustive pour consultation    │
                  └──────────────────────────────────────────────┘
```

La carte `MajorAwardsExportCard` est rendue hors-champ (`fixed -left-[9999px]`) avec une largeur fixe de 1 200 px et capturée à `pixelRatio: 2` (2 400 × 1 350 px Retina), assurant une clarté typographique absolue.

---

## 📊 4. Invariants & Tests de Validation

| Critère de Validation | Résultat |
| :--- | :--- |
| **Désambiguïsation Mario Odyssey (2017)** | ✅ Résolu : `Super Mario Odyssey` (2017, `co1mxf.jpg`) sélectionné avec score 3.6 contre -1.21 pour le mod 64. |
| **Désambiguïsation PUBG (2017)** | ✅ Résolu : `PUBG: Battlegrounds` (2017, `coaam4.jpg`) sélectionné à la place des saisons. |
| **Catégorie Meilleure Adaptation** | ✅ Résolu : Aucun appel IGDB, tuile TV / Série affichée, pas de bouton d'ajout ludothèque. |
| **Lauréat Unique Performance** | ✅ Résolu : Exactement 1 lauréat par catégorie sur les 12 éditions. |
| **Compilation TypeScript & Lint** | ✅ `npm run build` & `npm run lint` passent avec **0 erreur et 0 warning**. |

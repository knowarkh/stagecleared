# Fiche Technique 20 : Pronostics Anticipés Option B (Double Slot), Radar Unifié des Prétendants & Modularité Rétrogaming 🎮🏆

## 🎯 Contexte & Enjeux Métier

Dans **StageCleared**, l'onglet The Game Awards accompagne le joueur tout au long de l'année. Entre janvier et la mi-novembre, la cérémonie officielle n'a pas encore dévoilé ses 6 nommés par catégorie.

Cette phase a révélé trois attentes fondamentales exprimées par les utilisateurs :
1. **Suppression des 6 fausses cartes de nommés par défaut :** Présenter 6 jeux arbitraires par catégorie avant les nominations officielles manquait de pertinence et alourdissait l'interface (60 cartes artificielles).
2. **Système de vote anticipé clair et séduisant (Option B - Double Slot) :** Permettre de voter sur les 10 grandes catégories permanentes selon deux intentions distinctes :
   - **❤️ Mon Coup de Cœur :** Le choix affectif personnel du joueur.
   - **🏆 Mon Pari du Jury :** Le pronostic lucide sur le jeu qui sera sacré par l'Académie.
3. **Correction des filtres et tris du Radar des Prétendants GOTY :** Permettre de filtrer sur *Dans ma ludothèque*, *À découvrir*, et *Mes Candidats GOTY* en incluant tous les jeux de l'année enregistrés localement, et rendre le tri *Ma Note* immédiatement opérationnel.
4. **Modularité & Prise en compte du Rétrogaming :** Permettre aux joueurs exclusivement orientés rétrogaming de masquer complètement l'onglet The Game Awards dans l'interface, tout en préparant la feuille de route pour un futur *Panthéon Rétro par Année & Décennie*.

---

## 🏛️ 1. Architecture & Décisions Techniques

### A. Pronostics Anticipés : L'Approche Option B (Double Slot)

Plutôt que d'extrapoler des nommés fictifs, chaque catégorie permanente de l'édition en cours (`isEarlyPredictionMode`) affiche exactement **deux slots interactifs** :

```
┌────────────────────────────────────────────────────────────────────────┐
│  Meilleure Réalisation (Best Game Direction)                           │
│  ❤️ Coup de Cœur & 🏆 Pari choisis                                      │
├───────────────────────────────────┬────────────────────────────────────┤
│  ❤️ MON COUP DE CŒUR PERSONNEL     │  🏆 MON PARI DU JURY TGA           │
│  ┌─────┐ Final Fantasy VII R.    │  ┌─────┐ Astro Bot                 │
│  │     │ 2024 • ★ 95             │  │     │ 2024 • ★ 92 • Note 94     │
│  └─────┘ Modifier: [ Dropdown ] ✕ │  └─────┘ Modifier: [ Dropdown ] ✕  │
└───────────────────────────────────┴────────────────────────────────────┘
```

#### Principes d'implémentation :
- **État vide invitant :** Si un slot n'est pas encore renseigné, un conteneur en tirets aux teintes douces (rose pour le cœur, ambre pour le pari) propose un `CustomSelect` intégré : `+ Choisir mon Coup de Cœur (❤️)...` ou `+ Choisir mon Pari (🏆)...`.
- **État renseigné valorisant :** Dès la sélection, une carte élégante avec jaquette 3/4, titre, note locale (ou note presse) s'affiche avec un mini-sélecteur de remplacement direct et un bouton `✕` pour effacer le vote en 1 clic.
- **Rapprochement automatique a posteriori (Novembre) :** Dès que l'Académie publie la liste officielle des 6 nommés, la vue bascule vers la grille officielle sans migration de base de données. Si le jeu choisi figure parmi les 6 nommés, le badge s'illumine automatiquement ; s'il n'a pas été retenu par le jury, une alerte discrète invite le joueur à reporter son vote.

---

### B. Fusion Unifiée du Pool de Candidats (`candidatePoolForYear`) & Tri Intelligent

#### Cause racine du dysfonctionnement initial :
Initialement, `pretenderCounts` et `displayedPretenders` filtraient uniquement sur la liste brute des 36 prétendants IGDB (`pretenders`). Les jeux de l'année ajoutés par le joueur dans sa ludothèque locale qui ne figuraient pas dans ce top 36 étaient invisibles, et le tri *Ma Note* retombait sur la note presse faute de notes renseignées sur les jeux non possédés.

#### Solution : Unification du Pool et Algorithme de Tri Déterministe
```typescript
// Fusion des jeux locaux (Dexie.js) et du flux IGDB
const candidatePoolForYear = useMemo<UnifiedPretenderGame[]>(() => {
  const map = new Map<number, UnifiedPretenderGame>();
  
  // 1. Jeux de l'année présents dans la ludothèque locale (Candidats GOTY et notés en tête)
  for (const g of libraryYearGames) {
    map.set(g.igdbId, { ...g, platforms: g.platform ? [g.platform] : [] });
  }

  // 2. Prétendants IGDB de l'année (enrichissement ou insertion)
  for (const p of pretenders) {
    if (!map.has(p.igdbId)) {
      map.set(p.igdbId, p);
    } else {
      // Complétion des métadonnées presse manquantes
      const existing = map.get(p.igdbId)!;
      if (!existing.criticRating && p.criticRating) existing.criticRating = p.criticRating;
      if (!existing.criticRatingCount && p.criticRatingCount) existing.criticRatingCount = p.criticRatingCount;
    }
  }
  return Array.from(map.values());
}, [userGames, pretenders, selectedYear]);
```

#### Tri intelligent pour "Ma Note" :
1. **Jeux notés par le joueur ($> 0$) :** classés de la plus haute note (100) à la plus basse (1).
2. **Jeux possédés en ludothèque mais non encore notés ($= 0$) :** placés immédiatement après les jeux notés.
3. **Jeux non possédés (hors collection) :** placés en fin de liste, départagés par la note presse IGDB.

---

### C. Modularité & Désactivation TGA (Alternative 1)

Pour répondre aux profils de joueurs orientés rétrogaming qui ne souhaitent pas voir les cérémonies contemporaines :
1. **Préférence Utilisateur dans `AppSettings` :**
   - Champ `enableTgaModule: boolean` ajouté à `src/lib/theme.ts` (valeur par défaut : `true`).
   - Interrupteur dans l'onglet *Préférences* de `SettingsView`.
2. **Navigation Réactive Sans Effet Secondaire (React 19) :**
   - Dans `App.tsx`, dérivation réactive propre :
     ```typescript
     const currentView: ActiveView =
       activeView === 'tga' && settings.enableTgaModule === false ? 'library' : activeView;
     ```
   - Suppression du `useEffect` avec `setState` direct, garantissant **zéro re-render cascading** et conformité absolue aux règles ESLint React 19.
3. **Bottom Dock Adaptatif :**
   - La grille mobile bascule dynamiquement de `grid-cols-5` à `grid-cols-4` lorsque le module TGA est masqué, conservant un espacement tactile parfait.

---

## 🗺️ 2. Évolution Future : Panthéon Rétro par Année & Décennie (Alternative 2)

Consignée en **Phase 9** de la feuille de route du projet :
- **Élection du GOTY Rétrospectif :** Permettre d'élire son jeu de l'année personnel pour n'importe quelle année historique de la ludothèque (ex: 1998 avec *Ocarina of Time* vs *Metal Gear Solid*, 2004 avec *Half-Life 2*, 2011 avec *Skyrim*).
- **Vue Panthéon Historique :** Une frise chronologique récapitulant les GOTY personnels par décennie (Génération 16-bit, 32-bit, HD).
- **Export "My Retro Hall of Fame" :** Génération de visuels HD Retina de ses titres de légende pour partage communautaire.

---

## 🛡️ 3. Métriques & Conformité (Definition of Done)

- **TypeScript Strict :** 0 erreur (`npm run build` code 0).
- **Linting & Bonnes Pratiques :** 0 warning, 0 erreur (`npm run lint` code 0).
- **Architecture Local-First :** Aucune requête cloud, persistance locale instantanée dans Dexie.js et `localStorage`.
- **Ergonomie Mobile-First :** Saisie fluide via `CustomSelect` et retour tactile haptique à chaque sélection.

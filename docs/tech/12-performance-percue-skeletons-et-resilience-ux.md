# Fiche Culture Tech 12 : Performance Perçue, Skeletons Shimmer & Résilience UX ⚡💀

Cette fiche détaille les principes d'optimisation de la **performance perçue**, l'éradication du **saut de mise en page (CLS)** et la résolution du piège du **Flash of Empty State (FOES)** dans l'architecture réactive de **StageCleared**.

---

## 🎯 1. Contexte & Problématique UX

Dans une application moderne, le temps de réponse physique d'un réseau ou d'un moteur de persistance n'est qu'une partie de l'équation : l'élément déterminant pour l'utilisateur est la **performance perçue** (*Perceived Performance*).

Avant cette optimisation, trois points de friction dégradaient l'expérience de StageCleared :
1. **Rupture d'écran sur le Radar Mondial :** Lors d'un scan IGDB (latence réseau de 500ms à 1500ms), toute la grille disparaissait au profit d'un spinner centré. À l'arrivée de la réponse, l'injection brutale de 50 jaquettes provoquait un saut de layout massif (**Cumulative Layout Shift - CLS**).
2. **Zone morte sur la Recherche de jeux :** Pendant la saisie et le débounce (350ms), seul un micro-loader s'activait dans l'input, laissant le conteneur de résultats vide et inerte.
3. **Le Flash of Empty State (FOES) en base locale :** Au premier montage de la ludothèque, le hook `useLiveQuery` de Dexie.js renvoie initialement `undefined` le temps que la promesse IndexedDB se résolve (10ms à 40ms). Une condition naïve `!games || games.length === 0` affichait brièvement le grand composant *"Votre ludothèque est vide"* avant de le remplacer par la liste des jeux.

---

## 🏛️ 2. Architecture & Choix Techniques

### A. Le Composant Primitif `Skeleton` (`src/components/ui/skeleton.tsx`)
Conçu selon les standards légers de shadcn/ui avec Tailwind CSS :
```tsx
import * as React from "react"
import { cn } from "cn"

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-muted/70", className)}
      {...props}
    />
  )
}
```
* **Zéro dépendance JS supplémentaire :** L'effet de pulsation (*shimmer pulse*) repose à 100% sur les accélérations matérielles CSS du navigateur (`opacity` via `@keyframes pulse`).
* **Respect du design system :** Utilisation de `bg-muted/70` qui s'adapte automatiquement aux thèmes clair et sombre sans surcharge.

---

### B. Stabilisation du Radar Mondial (`src/components/radar/radar-view.tsx`)
Pour éliminer le CLS et préserver la continuité visuelle :
- **Adaptabilité bivalente :** Les squelettes respectent strictement le mode d'affichage choisi par le joueur (`grid` avec ratio 3:4 ou `list` avec rangées denses).
- **Empreinte spatiale identique :** La grille de skeletons utilise exactement les mêmes classes CSS (`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4`) que les vraies cartes.
- **Bandeau d'état discret :** Un indicateur animé en tête de liste informe de la progression du scan IGDB sans jamais vider le viewport.

---

### C. Recherche Progressive & Optimiste (`src/components/game/game-search-dialog.tsx`)
- **Nouvelle requête :** Si `isPending && results.length === 0`, 4 cartes squelettes reproduisent la géométrie des résultats (miniatures 16×22, barres de titre, badges de plateformes, bouton d'ajout).
- **Raffinement de saisie :** Si des résultats existent déjà et que l'utilisateur modifie sa frappe, la liste existante reste affichée avec une légère transparence (`opacity-60 pointer-events-none transition-opacity duration-200`) pour une transition douce sans clignotement.

---

### D. Résolution du Flash of Empty State (`src/App.tsx`)
Dans une architecture Local-First réactive, il est crucial de séparer le cycle de vie de la requête locale en trois états distincts :

```tsx
// ❌ AVANT : Confusion entre "chargement en cours" et "base vide"
{!games || games.length === 0 ? <GameEmptyState /> : ...}

// ✅ APRÈS : Gestion tripartite rigoureuse
{games === undefined ? (
  /* 1. Résolution IndexedDB en cours -> Affichage Skeletons fluides */
  <LibrarySkeleton layoutMode={layoutMode} />
) : games.length === 0 ? (
  /* 2. Base résolue et réellement vide -> État d'accueil zéro jeu */
  <GameEmptyState />
) : displayedGames.length === 0 ? (
  /* 3. Jeux existants mais masqués par les filtres actifs */
  <FilteredEmptyState />
) : (
  /* 4. Rendu de la collection */
  <GamesList games={displayedGames} />
)}
```
Le même principe a été étendu aux compteurs de statistiques (`stats === undefined`), affichant des micro-rectangles pulsés avant l'apparition des vrais chiffres.

---

## ⚖️ 3. Compromis Techniques & Alternatives (Trade-offs)

| Solution Envisagée | Avantages | Inconvénients | Verdict |
| :--- | :--- | :--- | :---: |
| **1. Spinners Centrés Partout** | Zéro code UI additionnel | Rupture visuelle brutale, sensation de lenteur, CLS important. | ❌ Rejeté |
| **2. Skeletons Ciblés (Radar + Search + Fix Dexie)** | Élimination du CLS, perception d'instantanéité, fluidité native. | Légère maintenance de templates de cartes fantômes. | ✅ **Retenu** |
| **3. Shimmer Complexe avec Dégradés SVG / Canvas** | Effet visuel ultra-léché | Surcharge DOM, consommation CPU accrue sur mobiles modestes. | ❌ Sur-ingénierie |

---

## 🛡️ 4. Bilan & Conformité DevSecOps

- **TypeScript Strict :** Typage complet sans aucun recours à `any`.
- **Zéro fuite :** Aucun secret Twitch / Vercel dans le bundle client.
- **Validation CI/CD :** `npm run build` et `npm run lint` passent avec **0 erreur et 0 warning**.


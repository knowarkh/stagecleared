# Fiche Culture Tech #19 : Refonte du Bilan Annuel (Game Wrapped) & Harmonie Visuelle Olympique du Podium GOTY 🏆📊

## 🎯 Contexte & Objectifs

La rétrospective annuelle ("Game Wrapped") et le Podium GOTY ("Top 3 Personnel") constituent les deux vecteurs viraux majeurs de l'application **StageCleared**. Ces écrans sont conçus pour être exportés en cartes visuelles ultra-haute définition (formats Story 9:16 pour Instagram/TikTok et Post 1:1 pour Twitter/X et Discord).

Deux axes d'amélioration critiques ont été traités :
1. **Harmonisation Visuelle Olympique du Podium GOTY :**
   - Conservation du conteneur sombre unifié épuré (`bg-neutral-900/95`) pour éliminer tout effet terne de fond argent ou marron.
   - Restauration des distinctions olympiques authentiques sur les badges et les notes : **Or étincelant** (1ère place 🥇), **Blanc éclatant** (2ème place 🥈 en `bg-white text-neutral-950 font-black`) et **Bronze cuivré** (3ème place 🥉).
   - Épuration du footer de la carte exportée (suppression de la mention "Échelle Centésimale 0-100" pour alléger le filigrane).
2. **Refonte Métier du Bilan Annuel (Game Wrapped) :**
   - **Gabarit Story 9:16 (540x960) :** Affichage optimisé du **Top 5**, centré verticalement (`my-auto`) avec jaquettes généreuses pour combler harmonieusement l'espace sans laisser de vide.
   - **Gabarit Post 1:1 (540x540) :** Limitation stricte au **Top 3** pour préserver la lisibilité et éviter tout tassement dans le format carré.
   - **Sélecteur d'années dynamique :** Extraction en temps réel des années réelles de complétion depuis la base IndexedDB locale (`useUserGames()`), éliminant tout tableau statique codé en dur.
   - **Protection Anti-Rognage :** Affichage compact côte-à-côte des divergences critiques (*Totem & Désillusion*) pour garantir que le bas de la carte et le filigrane StageCleared ne soient jamais coupés.
   - **Épuration & Sobriété :** Retrait des titres honorifiques pour une présentation centrée strictement sur les jeux et les statistiques tangibles.
   - **Épuration des Paramètres :** Suppression de l'option obsolète « Nombre de jeux dans le Top » dans la section Bilan Annuel des Paramètres de l'application.
   - **Halo Cinématique :** Projection diffuse floutée de l'artwork du jeu champion en arrière-plan.

---

## 🏛️ Architecture & Compromis Techniques (Trade-offs)

### 1. Années Dynamiques vs État Réactif (React 19)

#### Problématique :
Auparavant, le ruban d'années proposait arbitrairement `[currentYear, currentYear - 1, currentYear - 2]`. Un utilisateur ayant terminé des jeux en 2021 ou 2018 ne pouvait pas générer leur rétrospective.

#### Compromis analysés :
- **Alternative A (Requête brute par scan SQL/NoSQL distant) :** Inapplicable sur une architecture Local-First.
- **Alternative B (`useEffect` pour forcer `setSelectedYear`) :** Déclenche un avertissement `react-hooks/set-state-in-effect` (cascading renders).
- **Alternative C (État dérivé sans cascading render - Solution adoptée) :**
  ```tsx
  const allUserGames = useUserGames();
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    yearsSet.add(currentYear);
    for (const g of allUserGames || []) {
      if (g.status === 'completed' || g.status === 'mastered') {
        const yr = g.completedAt ? new Date(g.completedAt).getFullYear() : g.releaseYear;
        if (yr && yr >= 1990 && yr <= currentYear + 1) yearsSet.add(yr);
      }
    }
    if (yearsSet.size === 1) yearsSet.add(currentYear - 1);
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [allUserGames, currentYear]);

  const [userSelectedYear, setUserSelectedYear] = useState<number | null>(null);
  const selectedYear =
    userSelectedYear !== null && availableYears.includes(userSelectedYear)
      ? userSelectedYear
      : availableYears[0] ?? currentYear;
  ```
  *Avantages :* Zéro `useEffect` redondant, pureté déclarative, adaptation instantanée lors de mutations IndexedDB.

---

### 2. Gabarits Graphiques et Règle Top 5 vs Top 3

| Format | Dimensions | Volume de Jeux | Justification Ergonomique & Sociale |
| :--- | :--- | :--- | :--- |
| **Story 9:16** | 540 × 960 px | **Top 5 Centré** | Exploite la verticalité des écrans smartphones. Les jaquettes $48 \times 64\text{ px}$ et les médailles olympiques occupent harmonieusement le centre sans zones vides. |
| **Post 1:1** | 540 × 540 px | **Top 3 Épuré** | Évite l'effet d'étouffement visuel sur Instagram/Twitter. Laisse l'espace nécessaire aux métriques, au totem et au filigrane. |

---

### 3. Protection Anti-Rognage (Totem & Désillusion)

En format Story 9:16, lorsque l'utilisateur possédait à la fois un *Jeu Totem* ($\Delta > 0$) et une *Désillusion* ($\Delta < -5$), l'empilement vertical de deux conteneurs volumineux repoussait le bas de la carte hors des 960px imposés par `html-to-image`, tronquant le second bloc et masquant le filigrane de marque.

**Solution :**
Mise en place d'une grille réactive à 2 colonnes (`grid grid-cols-2 gap-2`) dès que les deux éléments coexistent, limitant la hauteur de la section à un gabarit maîtrisé de 50px :
```tsx
{wrappedShowDelta && (stats.totemGame || stats.disillusionGame) && (
  <div className="relative z-10 my-1.5 shrink-0">
    {stats.totemGame && stats.disillusionGame ? (
      <div className="grid grid-cols-2 gap-2">
        {/* Totem & Letdown compacts côte-à-côte */}
      </div>
    ) : (
      /* Conteneur compact pleine largeur si un seul élément */
    )}
  </div>
)}
```

---

## 🎨 Propositions à Valeur Ajoutée Implémentées

1. **Halo Cinématique d'Arrière-Plan (Cover Blur Backdrop) :**
   L'artwork officiel du jeu classé #1 est projeté en arrière-plan flouté (`blur-3xl opacity-20 scale-125`) pour imprégner la carte de ses teintes chromatiques.
2. **Sobriété et Focus Jeu :**
   L'en-tête de la carte exportée et l'interface se concentrent exclusivement sur les métriques authentiques (heures, note moyenne, plateforme reine, sélection des jeux et divergences critiques).

---

## 🛡️ Vérification & Conformité DevSecOps

- **Compilation TypeScript Strict :** 0 erreur (`tsc -b`).
- **Audit Qualité ESLint :** 0 erreur, 0 warning (`eslint .`).
- **Local-First & Zéro Cloud :** Calculs 100% exécutés dans le runtime du navigateur.

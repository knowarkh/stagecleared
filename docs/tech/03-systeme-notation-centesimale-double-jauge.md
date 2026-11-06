# Fiche Culture Tech 03 : Notation Centésimale & Double Jauge Comparative 🎯📊

## 🎯 1. Contexte & Problématique Métier
Dans la majorité des plateformes de jeux vidéo ou de films, la notation repose sur :
- Les **étoiles sur 5** : excessivement réductrices (un jeu à 4/5 peut valoir entre 70% et 85%).
- La **note sur 10 avec demi-points** : crée des distorsions d'arrondi avec les agrégateurs mondiaux (Metacritic, OpenCritic, IGDB) qui calculent tous leurs scores sur **100**.
- L'**absence de perspective critique** : une note isolée ne renseigne pas sur le positionnement du joueur par rapport au consensus mondial.

StageCleared introduit une mécanique signature : l'**Échelle Centésimale (0 à 100)** couplée à une **Double Jauge Comparative** et un calcul d'**Indice de Divergence Critique ($\Delta$)**.

---

## 📐 2. L'Indice de Divergence Critique ($\Delta$)

L'indice est calculé dynamiquement selon la formule :

$$\Delta = \text{Note Joueur} - \text{Note Presse IGDB}$$

Cet écart devient le reflet de la personnalité critique et des sensibilités du joueur :

| Intervalle de $\Delta$ | Typologie Produit | Signification Émotionnelle |
|---|---|---|
| **$\Delta > +10$** | **Coup de Cœur Marginal** | Pépite de niche ou jeu boudé par les grands médias que le joueur a adoré. |
| **$+6 \le \Delta \le +10$** | **Regard Favorable** | Le joueur a été plus enthousiaste que le consensus critique. |
| **$-5 \le \Delta \le +5$** | **Alignement Parfait** | Accord total entre le joueur et la critique internationale. |
| **$-10 \le \Delta \le -6$** | **Regard Sévère** | Le joueur a perçu des défauts négligés par la presse. |
| **$\Delta < -10$** | **La Désillusion** | Blockbuster encensé par le marketing qui a profondément déçu le joueur. |

Cet indicateur alimente directement :
1. Le badge immédiat sur chaque carte de la ludothèque.
2. La section totem du Bilan Annuel Wrapped : *« Le jeu que j'ai défendu envers et contre tous »* ($\Delta$ positif maximal).

---

## 🎨 3. Paliers de Couleur & Double Jauge

Les deux jauges partagent un barème chromatique unifié dans [`src/lib/rating-utils.ts`](file:///home/admin/PERSO/stagecleared/src/lib/rating-utils.ts) :

- **75 à 100 (Vert Émeraude) :** Jeu acclamé, recommandation prioritaire, prétendant naturel au titre de GOTY.
- **50 à 74 (Ambre / Doré) :** Accueil mitigé ou réservé aux connaisseurs du genre.
- **0 à 49 (Rose / Rouge) :** Déception critique, problèmes techniques majeurs ou désintérêt prononcé.

Le composant réutilisable [`GameRatingGauge`](file:///home/admin/PERSO/stagecleared/src/components/game/game-rating-gauge.tsx) affiche les deux barres de progression au sein d'un même panneau sombre et intègre un slider horizontal tactile.

---

## 📱 4. Ergonomie Mobile & Retour Haptique

Lors de la manipulation du slider de notation :
- Le composant déclenche une vibration haptique ultra-courte de 10 ms via l'API Web Vibration :
  ```typescript
  export function triggerHapticFeedback(durationMs = 10): void {
    if (typeof window !== 'undefined' && 'navigator' in window && navigator.vibrate) {
      try {
        navigator.vibrate(durationMs);
      } catch {
        // Bloqué gracieusement si non supporté
      }
    }
  }
  ```
- Cela confère une sensation physique tactile de « cran de molette » lors du glissement de la note sur smartphone.

---

## ⚡ 5. Pattern d'Architecture React 19 sans `useEffect`

Dans les formulaires d'édition modaux avec pré-remplissage ([`GameDetailDialog`](file:///home/admin/PERSO/stagecleared/src/components/game/game-detail-dialog.tsx)), un anti-pattern courant consiste à synchroniser les props vers le state local via un `useEffect` :

```typescript
// ❌ ANTI-PATTERN : Déclenche des cascades de re-renders et des erreurs React 19
useEffect(() => {
  setRating(game.rating);
  setStatus(game.status);
}, [game]);
```

Nous appliquons le pattern recommandé par l'équipe React : **le découplage par la clé `key`** :
```typescript
// ✅ BONNE PRATIQUE : Initialisation directe et remontage automatique
<GameDetailContent
  key={game.id}
  game={game}
  onOpenChange={onOpenChange}
/>
```
Lorsque l'utilisateur clique sur un jeu différent, la valeur de `key` change. React démonte l'ancien composant et instancie le nouveau avec son état initialisé directement dans `useState(game.rating)`. Zéro `useEffect`, zéro état stale et conformité totale avec les règles strictes de React 19.

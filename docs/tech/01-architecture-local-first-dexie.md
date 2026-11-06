# Fiche Culture Tech 01 : Architecture Local-First avec Dexie.js (IndexedDB) 💾⚡

## 🎯 1. Contexte & Problématique Métier
StageCleared est conçu comme un **tracker ludique souverain**, sans frais d'infrastructure serveur et utilisable instantanément sans création de compte. Contrairement aux solutions traditionnelles qui synchronisent chaque action vers une base de données cloud (PostgreSQL, Supabase, Firebase) au prix d'une latence réseau et d'une dépendance permanente à Internet, nous adoptons une architecture **Local-First**.

Toutes les données utilisateur (bibliothèque de jeux, notes centésimales, dates de complétion, pronostics The Game Awards) résident physiquement dans le navigateur via **IndexedDB**.

---

## ⚖️ 2. Analyse Comparative & Trade-offs

Lors du choix du moteur de persistance local, trois approches ont été comparées :

| Critère | Alternative A : LocalStorage / Zustand Persist | Alternative B : IndexedDB Natif (`idb`) | Alternative C : Dexie.js + `dexie-react-hooks` (Retenue) |
|---|---|---|---|
| **Plafond de stockage** | Bloqué à ~5 Mo par domaine | Plusieurs Go (quota disque du navigateur) | Plusieurs Go (quota disque du navigateur) |
| **Performance I/O** | Synchrone (bloque le thread principal) | Asynchrone non bloquant | Asynchrone haute performance |
| **Capacités d'indexation** | Aucune (recherche par scan séquentiel de tout le JSON) | Index B-Tree manuels, curseurs complexes | Indexation déclarative, index uniques et composés |
| **Réactivité React** | Manuelle ou via store Zustand | Nécessite un système d'écoute / observers sur mesure | Réactivité native instantanée via `useLiveQuery` |
| **Gestion des migrations** | Artisanale (parsing et fallback manuel) | Verbeuse (`onupgradeneeded` bas niveau) | Versionnage déclaratif de schémas (`db.version(x)`) |
| **Complexité de maintenance** | Faible au début, ingérable à l'échelle | Élevée (API W3C très verbeuse) | Équilibrée, syntaxe expressive et typée |

### 🏆 Verdict d'Architecture :
L'**Alternative C (Dexie.js)** est retenue. Elle élimine la barrière des 5 Mo de `localStorage`, offre des requêtes indexées à haute performance pour les filtres complexes du backlog et du radar de sorties, et garantit une synchronisation réactive instantanée de l'UI React 19 sans avoir à gérer manuellement des `useEffect` ou des stores redondants.

---

## 🏛️ 3. Schéma de Données & Indexation Stratégique

Le schéma est centralisé dans [`src/db/index.ts`](file:///home/admin/PERSO/stagecleared/src/db/index.ts) :

```typescript
export class StageClearedDB extends Dexie {
  games!: Table<UserGame, number>;
  predictions!: Table<TgaPrediction, [string, number]>;

  constructor() {
    super('StageClearedLocalDB');

    this.version(1).stores({
      games: '++id, &igdbId, status, rating, completedAt, platform, releaseDateUnix, isGotyCandidate, [status+rating]',
      predictions: '[categorySlug+year], year',
    });
  }
}
```

### Rôle des Index Spécifiques :
1. `++id` : Clé primaire numérique auto-incrémentée pour les opérations internes.
2. `&igdbId` : Index unique garantissant qu'un jeu du catalogue IGDB ne peut être ajouté qu'une seule fois dans la bibliothèque.
3. `status`, `rating`, `platform`, `completedAt`, `releaseDateUnix` : Index simples accélérant le filtrage des listes (*Playing, Wishlist, Backlog*) et le calcul du Bilan Annuel.
4. `[status+rating]` : Index composé optimisant les classements par note au sein d'un statut donné (ex. Top jeux terminés).
5. `[categorySlug+year]` : Clé composite primaire pour la table `predictions` permettant d'identifier un vote unique par catégorie et par millésime des Game Awards.

---

## ⚡ 4. Réactivité Déclarative avec `useLiveQuery`

Plutôt que d'orchestrer manuellement des souscriptions ou d'alimenter un state React à chaque mutation en base, les composants s'abonnent directement aux requêtes Dexie via `useLiveQuery` ([`src/db/hooks.ts`](file:///home/admin/PERSO/stagecleared/src/db/hooks.ts)) :

```typescript
export function useUserGames(statusFilter?: GameStatus) {
  return useLiveQuery(async () => {
    if (statusFilter) {
      return await db.games.where('status').equals(statusFilter).reverse().sortBy('updatedAt');
    }
    return await db.games.orderBy('updatedAt').reverse().toArray();
  }, [statusFilter]);
}
```

Dès qu'un appel à `addGame()`, `updateGame()` ou `deleteGame()` modifie la table `games`, IndexedDB émet un événement interne capté par `useLiveQuery`, déclenchant immédiatement un re-render React du composant abonné avec les données fraîches.

---

## 🛡️ 5. Sauvegarde Souveraine & Transactions ACID

Pour prévenir toute perte de données en cas de nettoyage du cache par le navigateur ou de changement d'appareil, un module complet d'export / import JSON est implémenté dans [`src/db/backup.ts`](file:///home/admin/PERSO/stagecleared/src/db/backup.ts) :

### Pièges évités lors de l'import :
1. **Atomicité via Transaction ACID :** Les écritures des jeux et des pronostics sont encapsulées dans `db.transaction('rw', db.games, db.predictions, async () => { ... })`. Si le parsing ou l'un des enregistrements échoue, l'ensemble des modifications est automatiquement annulé (rollback).
2. **Neutralisation des collisions d'ID :** Si l'utilisateur restaure une sauvegarde avec un mode `merge`, les jeux déjà présents sont mis à jour par leur identifiant unique `igdbId`. Pour les nouveaux jeux, l'attribut `id` d'origine est retiré avant insertion pour permettre à Dexie d'attribuer un nouvel identifiant auto-incrémenté sans risquer de collision de clé primaire.

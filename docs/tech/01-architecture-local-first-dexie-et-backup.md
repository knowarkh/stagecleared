# 01 — Architecture Local-First avec Dexie.js & Sauvegarde Souveraine

## 1. Principes & Invariants

**StageCleared** repose sur une architecture **Local-First** stricte :
- La base **IndexedDB** du navigateur est l’unique source de vérité pour la ludothèque (`UserGame`) et les pronostics The Game Awards (`TgaPrediction`).
- Aucun compte utilisateur, aucune base de données cloud et aucun traceur tiers ne sont requis pour utiliser l’application.
- Les préférences d’interface légères (`AppSettings`) sont stockées séparément dans `localStorage` (`stagecleared-settings-v1`).

## 2. Compromis d’architecture (*Trade-offs*)

| Approche | Avantages | Inconvénients | Choix |
| :--- | :--- | :--- | :---: |
| **`localStorage` uniquement** | API synchrone simple. | Quota limité (~5 Mo), sérialisation JSON bloquante, pas d’indexation ni de requêtes filtrées. | ❌ Rejeté |
| **Base cloud (Supabase / Firebase)** | Sync native multi-appareils. | Coûts serveur, création de compte obligatoire, dépendance réseau, rupture de souveraineté. | ❌ Rejeté (hors scope) |
| **IndexedDB via Dexie.js + `dexie-react-hooks`** | Capacité élevée, requêtes indexées, transactions ACID, réactivité automatique via `useLiveQuery`. | Migrations de schéma à versionner explicitement (`version(n)`). | ✅ **Retenu** |

## 3. Schéma de données & migrations (`src/db/index.ts`)

La base `StageClearedLocalDB` ([`src/db/index.ts`](../../src/db/index.ts)) déclare deux tables typées via [`src/types/game.ts`](../../src/types/game.ts) :

- **Version 1 :**
  - `games`: `++id, &igdbId, status, rating, completedAt, platform, releaseDateUnix, isGotyCandidate, [status+rating]`
  - `predictions`: `[categorySlug+year], year`
- **Version 2 :**
  - Ajout de l’index `updatedAt` sur `games` pour le tri chronologique par dernière modification (`orderBy('updatedAt').reverse()`), évitant tout `SchemaError` lors des lectures triées.

### Rôle des index principaux
- `&igdbId` : contrainte d’unicité empêchant les doublons d’un même titre IGDB lors des ajouts ou imports.
- `status` et `[status+rating]` : filtrage instantané des onglets (*En cours*, *Terminés*, *Platine / 100 %*, *Backlog*, *Wishlist*, *Abandonnés*).
- `[categorySlug+year]` : clé composite permettant de stocker simultanément les pronostics 2014–2026 et le podium Top 3 GOTY (`personal-goty-podium`).

## 4. Réactivité déclarative (`src/db/hooks.ts`)

Les composants s’abonnent aux données locales via `useLiveQuery` dans [`src/db/hooks.ts`](../../src/db/hooks.ts) :
- `useUserGames(statusFilter?)` : liste triée par `updatedAt` décroissant.
- `useCompletedGamesForYear(year)` : jeux en statut `completed` ou `mastered` rattachés à l’année via `completedAt` (ou `releaseYear` en repli).
- `useLibraryStats()` : agrégation réactive (volume total, répartition par statut, heures cumulées, moyenne des notes > 0).
- `useTgaPredictions(year)` : pronostics et podium GOTY de l’édition sélectionnée.

Toute écriture via [`src/db/operations.ts`](../../src/db/operations.ts) déclenche automatiquement le recalcul des composants abonnés sans gestion manuelle de cache React.

## 5. Sauvegarde & Restauration JSON (`src/db/backup.ts`)

Pour garantir la portabilité et la souveraineté entre appareils ([`src/db/backup.ts`](../../src/db/backup.ts)) :
- **Export :** `downloadBackupFile()` génère un snapshot `stagecleared-backup-YYYY-MM-DD.json` (`StageClearedBackup`) contenant `version`, `exportedAt`, `games` et `predictions`.
- **Import transactionnel (`importBackupJson`) :** encapsulé dans `db.transaction('rw', db.games, db.predictions, ...)` afin d’assurer l’atomicité (aucune écriture partielle en cas de JSON invalide).
- **Modes :**
  - `merge` : *upsert* par `igdbId` (suppression d’un éventuel `id` auto-incrémenté externe pour éviter les collisions de clé primaire) et fusion par clé composite `[categorySlug+year]`.
  - `replace` : purge explicite (`clear()`) avec double confirmation utilisateur dans [`SettingsView`](../../src/components/settings/settings-view.tsx) avant réinjection.


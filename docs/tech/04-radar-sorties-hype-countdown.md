# Fiche Culture Tech 04 : Radar de Sorties & Calculateur de Compte à Rebours Hype 📡⏱️

## 🎯 1. Contexte & Problématique Métier
La plupart des trackers vidéoludiques sont purement rétrospectifs (journaux de sessions passées, notation après coup). Or, pour un joueur passionné, l'**anticipation des lancements majeurs** est un moment d'engagement tout aussi intense que la complétion d'un titre.

Dans StageCleared, le module **Radar de Sorties** remplit une double mission :
1. **Découverte prospective (Radar Global) :** Explorer les sorties mondiales calées sur les 30, 60 ou 90 jours à venir, avec filtres par plateforme et tri par popularité d'attente (*hypes*).
2. **Surveillance personnalisée (Mon Radar Perso) :** Ordonnancer automatiquement les jeux non encore parus ajoutés à sa *Wishlist* locale avec des comptes à rebours dynamiques.

---

## 🛰️ 2. Architecture & Double Flux de Données

Le Radar réconcilie les données mondiales distantes avec la base de données locale souveraine :

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Radar de Sorties (PWA)                          │
├──────────────────────────────────┬─────────────────────────────────────┤
│   Mode 1 : Radar Global          │   Mode 2 : Mon Radar Perso          │
│   (Catalogue Mondial IGDB)       │   (Wishlist Locale Dexie.js)        │
└─────────────────┬────────────────┴──────────────────┬──────────────────┘
                  │                                   │
      (Recherche /api/games?type=upcoming)     (Requête locale instantanée)
                  ▼                                   ▼
┌──────────────────────────────────┐  ┌──────────────────────────────────┐
│  Proxy Serverless + Cache IGDB   │  │   IndexedDB (Table 'games')      │
│  - first_release_date (30-90j)   │  │   - status = 'wishlist'          │
│  - hypes (score de popularité)   │  │   - releaseDateUnix > now        │
└──────────────────────────────────┘  └──────────────────────────────────┘
```

---

## ⏱️ 3. Algorithme de Compte à Rebours Dynamique

Dans [`src/lib/date-utils.ts`](file:///home/admin/PERSO/stagecleared/src/lib/date-utils.ts), la fonction pure `getReleaseCountdown()` calcule le différentiel en jours :

$$\text{diffDays} = \left\lceil \frac{\text{releaseDateUnix} - \text{now}}{1000 \times 60 \times 60 \times 24} \right\rceil$$

### Paliers d'Urgence Temporelle :
- **$\text{diffDays} = 0$ :** `Sortie aujourd’hui !` (Badge Vert Émeraude clignotant / pulsé).
- **$\text{diffDays} = 1$ :** `Sortie demain !` (Badge Indigo vif).
- **$2 \le \text{diffDays} \le 7$ :** `Dans X jours` (Badge Indigo accentué).
- **$8 \le \text{diffDays} \le 30$ :** `Dans X jours` (Badge neutre discret).
- **$\text{diffDays} > 30$ :** `Dans ~X mois` (Badge estompé).
- **$\text{diffDays} < 0$ :** `Disponible` (Titre déjà paru).

---

## 🛡️ 4. Résolution d'Incidents & Migration Dexie Version 2

### Le Piège du Tri Dexie (`SchemaError`) :
Lors du premier chargement, une erreur est survenue en console :
> `DexieError: KeyPath updatedAt on object store games is not indexed`

Dans IndexedDB, les méthodes `.orderBy(key)` et `.sortBy(key)` de Dexie exigent formellement que la clé ciblée soit déclarée comme un **index** dans le schéma du store.

### La Solution par Versionnage Déclaratif :
Pour corriger l'erreur sans forcer l'utilisateur à vider manuellement son stockage local, nous avons déclaré la version 2 du schéma dans [`src/db/index.ts`](file:///home/admin/PERSO/stagecleared/src/db/index.ts) :

```typescript
// Version 1 initiale
this.version(1).stores({
  games: '++id, &igdbId, status, rating, completedAt, platform, releaseDateUnix, isGotyCandidate, [status+rating]',
  predictions: '[categorySlug+year], year',
});

// Version 2 : migration automatique sans perte de données
this.version(2).stores({
  games: '++id, &igdbId, status, rating, completedAt, platform, releaseDateUnix, isGotyCandidate, updatedAt, [status+rating]',
});
```
Au rechargement de la page, le moteur de migration de Dexie crée automatiquement le nouvel index `updatedAt` dans le navigateur de l'utilisateur, restaurant un affichage fluide et immédiat.

---

## 🎛️ 5. Refonte Ergonomique du Panneau de Contrôle & Double Affichage (Grille ↔ Liste)

### Problématique UX Initiale :
La barre supérieure du Radar présentait deux défauts majeurs identifiés lors des tests d'usage :
1. **Contrôles cryptiques et non qualifiés :** Deux groupes de boutons segmentés nus `[30j 60j 90j]` et `[📅 Date | 🔥 Hype]` flottaient sans libellé explicite, côte à côte avec l'onglet principal, tandis que les plateformes formaient une 3e rangée dispersée.
2. **Absence de densité d'information :** Seul l'affichage en cartes/posters était proposé, limitant la lecture rapide pour les utilisateurs souhaitant auditer de longues listes de sorties futures.

### Solution Appliquée :
1. **Panneau unifié à 2 niveaux (philosophie miroir de la Ludothèque) :**
   - **Niveau 1 (Univers primaire) :** Deux onglets lisibles `Sorties Mondiales (Découverte)` vs `Mon Radar Perso ({count})`.
   - **Niveau 2 (Filtres fins & densité) :**
     - Fenêtre temporelle par **boutons segmentés tactiles 1-clic** `[30j | 60j | 90j]` avec retour haptique et mise en valeur active.
     - Sélecteur de tri explicite (`🔥 Plus attendus (Hype)` vs `📅 Chronologique`).
     - Sélecteur de plateforme unifié (`🎮 Toutes les plateformes`, `PS5`, `Switch 2`, `PC`, `Xbox`, `Switch`).
     - Boutons de bascule **Grille ↔ Liste** avec persistance locale dans `AppSettings.radarLayout`.
     - Compteur de titres dynamique.
2. **Composants dédiés `RadarGlobalListItem` et `RadarPersonalListItem` :**
   - Mini-cover ratio 3:4 avec badge Hype ou GOTY.
   - Titre, badge countdown dynamique coloré, date formatée, plateformes abrégées et genres.
   - Bouton d'action directe "Ajouter Wishlist" ou badge "Dans la Wishlist" en un clic.

---

## 🎨 6. Résolution des Contextes d'Empilement CSS (Stacking Context & z-index)

### Problème Identifié :
Lors de l'ouverture d'un menu déroulant `CustomSelect`, la liste des options passait **sous** les jaquettes des jeux situés sur la rangée immédiatement inférieure.

### Analyse Technique :
Chaque carte de jeu possède des styles tels que `relative`, `overflow-hidden`, `hover:-translate-y-1` (`transform`) et `backdrop-filter`. En CSS, ces propriétés créent automatiquement un nouveau **Stacking Context**. Comme la grille de cartes est déclarée *après* la barre d'outils dans le flux DOM, elle était peinte *au-dessus* de tout élément débordant de la barre d'outils ne possédant pas de `z-index` supérieur explicite.

### Correctif Appliqué :
- **Barre d'outils / panneau de filtres :** Application de `relative z-20` (au-dessus du flux normal `z-0`, mais en dessous du header sticky `z-30` et du dock mobile `z-40`).
- **Conteneur `CustomSelect` :** Élévation dynamique à `z-50` lors de l'ouverture (`isOpen ? 'z-50' : 'z-10'`) pour garantir la priorité sur les sélecteurs voisins.
- **Grille et Liste de jeux :** Encapsulation dans `relative z-0` pour confiner son contexte d'empilement.

---

## 📡 7. Stratégie de Tri Hybride du Radar IGDB (Attente vs Chronologie)

### Diagnostic de l'Anomalie "Tri Date" :
Lorsque le tri chronologique était activé, IGDB exécutait :
```
where first_release_date >= now & first_release_date <= target; sort first_release_date asc; limit 50;
```
L'API IGDB indexant des dizaines de milliers d'entrées (démos itch.io, prototypes PC, homebrews sans jaquette ni attente), les **50 résultats de la limite** étaient saturés par des jeux inconnus calés au tout premier jour (`now + 1j`), tous sans hype. Des titres majeurs très attendus comme *Grand Theft Auto VI* (prévu 10 jours plus tard) étaient systématiquement refoulés hors du top 50, donnant l'impression d'un tri inopérant.

### Solution Architecturale (Dataset Identique & Tri Instantané 0ms) :
1. **Un Seul Jeu de Données de Référence :** La requête IGDB extrait le top des titres les plus attendus sur la période demandée (`cover != null & hypes != null & version_parent = null`, limite 50).
2. **Invariant UX fondamental (Filtre vs Tri) :** Un filtre (période 30/60/90j, plateforme) modifie le sous-ensemble de données, mais un **tri** ne doit **jamais** faire apparaître ou disparaître des jeux. Il ne fait que réordonner les mêmes éléments.
3. **Tri Instantané Côté Client :**
   - En mode **🔥 Plus attendus (Hype)** : le jeu de données est ordonné par popularité décroissante (*GTA VI* #1, etc.).
   - En mode **📅 Chronologique (Date)** : **les mêmes 50 jeux** sont instantanément ordonnés selon leur date de sortie (de demain jusqu'à la fin de la fenêtre), avec 0ms de latence et sans réinterrogation réseau.
4. **Résultat :** L'utilisateur retrouve exactement les mêmes jeux, qu'il les consulte par ordre d'attente ou sur la frise temporelle, avec une fluidité maximale.

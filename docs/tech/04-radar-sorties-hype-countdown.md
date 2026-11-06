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

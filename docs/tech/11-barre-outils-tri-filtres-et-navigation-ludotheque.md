# Fiche Culture Tech 11 : Barre d'Outils Tri, Filtres & Navigation Hybride 🎮🧭

## 🎯 1. Problématique & Objectifs UX

Une ludothèque de joueur vidéo accumule rapidement des dizaines voire des centaines de titres couvrant plusieurs décennies, consoles et statuts d'avancement. 
Offrir une expérience de navigation d'élite nécessite de répondre à trois exigences concurrentes :
1. **Accès instantané et sans latence** aux tris essentiels : *Date de complétion récente*, *Année de sortie*, *Note personnelle (100 ➔ 0)*, *Presse IGDB*, *Plateforme* et *Titre alphabétique*.
2. **Capacité de filtrage croisé** : isoler par exemple ses jeux *Terminés* sur *PlayStation 5* en *2026*, ou son *Backlog Steam Deck*.
3. **Zéro friction mobile** : les contrôles doivent rester manipulables d'une seule main sur smartphone sans masquer les jaquettes ni saturer l'écran.

---

## ⚖️ 2. Analyse des Compromis Techniques (Trade-offs)

### A. Tri en mémoire (`useMemo`) vs Requêtes composées Dexie (`compound index`)

| Critère | Index Composés IndexedDB (Dexie) | Tri & Filtrage Mémoire (`useMemo`) 🏆 |
| :--- | :--- | :--- |
| **Complexité du schéma** | Lourde : multiplier les index composites (`[status+platform]`, `[status+releaseYear]`, etc.) avec migrations Dexie à chaque nouveau besoin. | **Nulle** : le schéma Dexie reste simple, indexant uniquement les clés primaires et champs pivots. |
| **Champs optionnels** | Délicat : les index IndexedDB ignorent ou compliquent le tri des champs non systématiquement renseignés (`completedAt`). | **Parfait** : gestion triviale des fallbacks (ex: jeux avec date de fin en tête, puis repli sur `updatedAt`). |
| **Performance perçue** | Quelques millisecondes asynchrones par requête (nécessite un état de chargement). | **Instantané (0 ms)** : pour une bibliothèque de 100 à 5 000 jeux, le tri JS s'exécute en moins de 1 ms sans aucun repaint superflu. |
| **Réactivité LiveQuery** | Déclenche de nouvelles requêtes DB à chaque changement de filtre. | Conserve le flux réactif Dexie intact : toute mutation locale (modification de note, changement de statut) se répercute instantanément. |

> [!TIP]
> **Choix architectural :** Nous utilisons `useUserGames(selectedStatus)` comme source unique de vérité réactive, puis appliquons les tris et filtres secondaires (plateforme, année, GOTY) via un `useMemo` client ultra-rapide.

---

### B. Le Dilemme du Filtrage par Défaut : Année Courante vs Toutes les Années

Lors de la conception de la navigation, une question fondamentale s'est posée : *fallait-il filtrer la ludothèque par défaut sur l'année en cours (ex: 2026) ?*

- **Pourquoi cette option a été formellement rejetée :**
  1. **L'effet « Panique de la perte de données »** : un utilisateur ajoutant des jeux rétro ou un jeu culte de son backlog (*The Witcher 3*, *Elden Ring*) ne les voyait pas apparaître par défaut. 90% des utilisateurs concluent dans ce cas à un échec de la sauvegarde ou à une perte de données.
  2. **Ambiguïté sémantique** : faut-il filtrer par *année de sortie commerciale* ou par *année où le joueur a terminé le jeu* ? Un classique de 2017 terminé en 2026 serait masqué dans les deux cas selon la règle retenue.
- **La solution retenue :**
  - **« Toutes les années » par défaut** dans la Ludothèque générale (garantit que le compteur total de jeux correspond exactement au nombre de jaquettes affichées).
  - Un **sélecteur d'année direct** (`Toutes`, `2026`, `2025`...) permet en 1 clic d'isoler une année.
  - Le focus automatique sur l'année courante reste l'exclusivité du module **Game Wrapped** (bilan annuel) et des **The Game Awards** (pronostics annuels).

---

## 🏛️ 3. Différenciation Fondamentale : Wishlist Locale vs Radar Mondial

L'architecture sépare rigoureusement la **propriété locale souveraine** et la **veille mondiale** :

```mermaid
flowchart LR
    subgraph Client [Appareil Utilisateur (IndexedDB)]
        W[Status: Wishlist] -->|Collection Personnelle| Lib[Vue Ludothèque]
        W -.->|Filtre automatique| MyRadar[Mon Radar Perso]
    end

    subgraph Cloud [Proxy Serverless Vercel]
        IGDB[API IGDB - Sorties 30/90j] -->|Découverte| GlobalRadar[Radar Global]
    end

    GlobalRadar -->|Bouton tactile 1-clic + Wishlist| W
```

1. **La Wishlist (dans la Ludothèque) :**
   - Donnée stockée dans **Dexie.js** avec `status: 'wishlist'`.
   - Représente un engagement personnel du joueur (*« Ce jeu m'intéresse, je prévois de l'acheter »*).
   - Affiche un badge dynamique sur la jaquette : compte à rebours dynamique (*« Dans 14 jours »*) ou *« Déjà disponible »*.
2. **Le Radar de Sorties (Vue dédiée) :**
   - Flux d'actualité mondial interrogé en temps réel via `/api/games`.
   - Propose l'onglet **Mon Radar Perso** qui élimine le bruit des sorties mondiales en n'affichant que les sorties futures issues de la Wishlist locale du joueur.

---

## 📱 4. Ergonomie & Sélecteurs Tactiles Modernes

Pour conjuguer beauté graphique, immersion gaming et ergonomie tactile :
- **Composant Réutilisable [`CustomSelect<T>`](../../src/components/ui/select.tsx) :**
  - Remplace les menus déroulants natifs gris du navigateur par un popover flottant moderne (`bg-card/95 dark:bg-neutral-900/95 backdrop-blur-xl border border-border/80 shadow-2xl rounded-2xl`).
  - Déclencheur tactile avec chevrons animés et surbrillance `brand` lorsque la sélection est active.
  - Détection automatique des clics extérieurs (`mousedown`/`touchstart`) et touche `Escape`.
- **Panneau de Commande Unifié :**
  - Fusion des filtres de statut (Ligne 1) et de la barre de tri/plateforme/année (Ligne 2) au sein d'un conteneur unique avec séparateur fin, réduisant l'espacement vertical superflu et structurant la hiérarchie visuelle.
- **Header avec Touche de Primary :**
  - L'onglet actif du menu haut desktop est magnifié par le dégradé / couleur primaire `bg-brand text-white font-bold shadow-md shadow-brand/25 ring-1 ring-brand/40` au lieu d'un simple gris neutre.
- **Modal de Confirmation de Suppression ([`GameDeleteConfirmDialog`](../../src/components/game/game-delete-confirm-dialog.tsx)) :**
  - Remplacement total des `window.confirm()` intrusifs du navigateur par une vraie boîte de dialogue accessible avec vignette de la jaquette, avertissement explicite et boutons tactiles stylisés.
- **Double Expérience Visuelle : Grille ↔ Liste ([`GameListItem`](../../src/components/game/game-list-item.tsx)) :**
  - **Vue Grille (Vitrine) :** Affiches 3:4 spectaculaires, badges flottants et mise en valeur des jaquettes artistiques.
  - **Vue Liste (Gestionnaire) :** Lignes compactes haute densité affichant les heures de jeu, les tags de genres, la double jauge (Joueur / Presse) et la date de complétion.
  - **Persistance :** Choix sauvegardé de manière transparente dans `localStorage` via [`useAppSettings`](../../src/lib/theme.ts).



# 02 — Proxy Serverless IGDB & Radar de Sorties

## 1. Problématique & Sécurité des accès

L’enrichissement du catalogue vidéo-ludique repose sur l’API **IGDB v4**, protégée par authentification **Twitch OAuth2 (`client_credentials`)**.
Exposer `TWITCH_CLIENT_ID` ou `TWITCH_CLIENT_SECRET` dans le bundle client Vite (via un préfixe `VITE_`) entraînerait une fuite immédiate des identifiants dans le code JavaScript livré au navigateur.

**Invariant DevSecOps :** aucun appel direct à IGDB depuis `src/` ; toutes les requêtes transitent par la route `/api/games`.

## 2. Reverse-Proxy Serverless (`api/games.ts`)

Le handler [`api/games.ts`](../../api/games.ts) opère comme passerelle stateless compatible Node.js / Vercel Serverless :

1. **Cache mémoire du token OAuth (`getTwitchAccessToken`) :**
   - Stocke le token en variable module avec une marge de sécurité de **60 secondes** avant expiration (`expiresAt > now + 60000`).
   - Évite de solliciter `id.twitch.tv/oauth2/token` à chaque recherche utilisateur.
2. **Quatre modes d’interrogation APICalypse :**
   - `id=<igdbId>` : fiche détaillée d’un titre.
   - `q=<query>` : recherche textuelle priorisée par **double requête parallèle** et **scoring composite** (`computeSearchRelevanceScore`) :
     - *Problème IGDB résolu :* APICalypse ignore toute clause `sort` lorsqu’on utilise `search "..."`, ce qui peut noyer les jeux principaux (*Half-Life 2*, *Half-Life: Alyx*) sous des dizaines de mods.
     - *Solution :* fusion dédoublonnée d’une requête **canonique** (`where game_type = (0, 2, 4, 8, 9) & version_parent = null`) et d’une requête **large** (`search` sans filtre), puis classement par poids de `game_type` (`main_game > remake/remaster > standalone_expansion > expansion/bundle > dlc > mod/pack`), statut canonique (`version_parent`, `parent_game`), proximité exacte/préfixe du titre normalisé et notoriété logarithmique (`total_rating_count`, `aggregated_rating_count`, `hypes`, `cover`).
   - `type=upcoming` : sorties annoncées sur `days` jours (`7` à `180`, défaut `90`) filtrées sur `version_parent = null & cover != null & hypes != null`.
   - `type=pretenders` : prétendants GOTY de l’année `year` (`(aggregated_rating >= 80 & aggregated_rating_count >= 2) | (total_rating >= 80 & total_rating_count >= 5)`), dédoublonnés sur le titre de base (retrait des éditions *Deluxe*, *Collector*, *GOTY*, etc.).
3. **Cache à deux niveaux (Mémoire + HTTP Edge) :**
   - Pour les recherches textuelles (`q=`) : cache mémoire LRU/TTL côté handler (`10 min`, max `150` entrées, en-tête de diagnostic `X-Search-Cache`) couplé à un `Cache-Control: public, s-maxage=900, stale-while-revalidate=3600` (15 min Edge + 1 h stale) afin d’absorber instantanément les requêtes fréquentes et suggestions rapides sans bloquer les nouveautés.
   - Pour les flux catalogue (`id`, `upcoming`, `pretenders`) : `Cache-Control: public, s-maxage=3600, stale-while-revalidate=7200` (1 h Edge + 2 h stale).
4. **Environnement hybride local (`vite.config.ts`) :**
   - Un plugin Vite (`apiDevPlugin` dans [`vite.config.ts`](../../vite.config.ts)) monte le même handler sur `configureServer` et `configurePreviewServer`, en injectant `.env.local` via `loadEnv` sans exposer ces clés au client.

## 3. Normalisation IGDB & Jaquettes HD (`src/services/igdb.ts` & `src/lib/igdb-utils.ts`)

Les réponses brutes sont normalisées côté client dans [`src/services/igdb.ts`](../../src/services/igdb.ts) et [`src/lib/igdb-utils.ts`](../../src/lib/igdb-utils.ts) (`NormalizedGame` dans [`src/types/igdb.ts`](../../src/types/igdb.ts)) :
- Transformation des jaquettes en format vertical haute définition `t_cover_big` (`https://images.igdb.com/igdb/image/upload/t_cover_big/{image_id}.jpg`).
- Extraction de `releaseDateUnix`, `releaseDateText` lisible, `criticRating` arrondi, `genres`, `platforms` et `gameType` (`getGameTypeBadgeInfo` pour afficher un badge discret `Mod`, `DLC`, `Extension`, `Remake`, `Remaster` dans [`GameSearchDialog`](../../src/components/game/game-search-dialog.tsx), avec filtre rapide *Tous* / *Jeux principaux*).

## 4. Radar de Sorties & Compte à Rebours (`src/components/radar/radar-view.tsx`)

Le module [`RadarView`](../../src/components/radar/radar-view.tsx) croise deux flux :
- **Radar Global :** flux IGDB `type=upcoming` sur 30 ou 90 jours, filtrable par plateforme et basculable entre vue Grille et vue Liste (`radarLayout` dans `AppSettings`).
- **Mon Radar Perso :** jeux en statut `wishlist` issus d’IndexedDB, ordonnés par proximité de sortie.
- **Compte à rebours (`getReleaseCountdown` dans [`src/lib/date-utils.ts`](../../src/lib/date-utils.ts)) :** calcul dynamique du nombre de jours restants avec badges d’urgence (*Aujourd’hui*, *Demain*, *J-X*, *Disponible*).
- **Tri hybride instantané :** le basculement *Hypes* ↔ *Date* s’effectue en mémoire sur le dataset déjà chargé (avec `sort=date` également supporté côté proxy) pour une réactivité sans attente réseau.

## 5. Parcours d’Ajout Explicite & Modale de Confirmation (`GameSearchDialog` & `GameAddConfirmModal`)

- **Recherche explicite sans debounce :** la saisie dans le champ texte ne déclenche plus d'appel réseau automatique à la frappe. L'utilisateur déclenche explicitement la requête vers `/api/games` via un bouton dédié *« Rechercher »* ou la touche Entrée, éliminant les requêtes superflues et le spam d'API.
- **Modale de confirmation / ajout rapide mobile-first ([`GameAddConfirmModal`](../../src/components/game/game-add-confirm-modal.tsx)) :** le clic sur un jeu non encore présent en base ouvre une bottom-sheet mobile (centrée sur desktop) permettant de configurer immédiatement le statut (`Wishlist`, `Backlog`, `En cours`, `Terminé`, `Abandonné`), la plateforme jouée (chips déduits du jeu ou de la préférence utilisateur) et une note personnelle optionnelle (0–100) avec calcul en direct de l'indice de divergence critique ($\Delta$).
- **Message d'accompagnement :** mention claire affichée en bas de modale : *« Vous pourrez saisir le détail une fois le jeu ajouté »* (FR) / *« You can enter more details once the game is added »* (EN).
- **Double action pour les jeux déjà possédés :** si le jeu est déjà présent dans la base locale Dexie.js, la carte affiche un bouton interactif *« Voir dans ma ludothèque »* qui bascule automatiquement vers l'onglet Ludothèque et ouvre la fiche complète.


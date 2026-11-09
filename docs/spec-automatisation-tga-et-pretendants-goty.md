# Spécification Technique : Automatisation TGA, Ingestion des Nominés & Radar Prétendants GOTY 🏆🤖

## 🎯 1. Vision et Objectifs Métier

L'onglet **The Game Awards (TGA)** de **StageCleared** est l'un des piliers majeurs d'acquisition virale et d'engagement annuel. Actuellement, les catégories et nominés sont consignés dans un fichier statique [`src/data/tga-nominees.json`](file:///home/admin/PERSO/stagecleared/src/data/tga-nominees.json).

L'objectif de cette étape (positionnée immédiatement avant la finalisation PWA offline) est de **rendre ce module vivant toute l'année et 100% automatisable le jour des annonces officielles** :
1. **Pendant l'année (Janvier à Mi-Novembre) :** Proposer un **Radar dynamique des Prétendants GOTY** alimenté en temps réel par l'API IGDB (les jeux les mieux notés de l'année par la presse).
2. **Le jour de l'annonce officielle (Mi-Novembre) :** Disposer d'un **pipeline d'ingestion automatisé** qui extrait les catégories et jeux nommés, les réconcilie avec l'API IGDB (`igdbId`, jaquette HD), et publie la mise à jour pour tous les utilisateurs sans saisie manuelle.
3. **Le soir de la cérémonie (Mi-Décembre) :** Dévoiler les vainqueurs (`"winner": true`) et calculer le score de pronostic de chaque utilisateur.

---

## 📅 2. Le Cycle de Vie Annuel de l'Onglet TGA

```mermaid
flowchart TD
    A["Janvier ➔ Mi-Novembre<br/><b>Mode 'Prétendants GOTY'</b>"] -->|"Mi-Novembre (Annonce officielle)"| B["Mi-Novembre ➔ Soirée TGA<br/><b>Mode 'Grille Officielle & Pronostics'</b>"]
    B -->|"Soirée de Cérémonie"| C["Soirée & Post-Événement<br/><b>Mode 'Palmarès en Direct'</b>"]

    subgraph A_Detail ["Fonctionnalités Mode Prétendants"]
        A1["Requête IGDB temps réel (aggregated_rating >= 82)"]
        A2["Vote anticipé du joueur (Mon GOTY de cœur)"]
        A3["Comparaison avec le Delta (Δ) critique"]
    end
    A -.-> A_Detail

    subgraph B_Detail ["Fonctionnalités Mode Grille"]
        B1["Catégories officielles (GOTY, Direction, Musique...)"]
        B2["Double vote : Vote de Cœur + Pronostic Gagnant"]
        B3["Export visuel HD de la grille (9:16 Story / 1:1 Post)"]
    end
    B -.-> B_Detail

    subgraph C_Detail ["Fonctionnalités Mode Palmarès"]
        C1["Révélation des gagnants avec badges dorés"]
        C2["Calcul automatique des points du joueur (Taux de réussite)"]
        C3["Carte bilan TGA partageable"]
    end
    C -.-> C_Detail
```

---

## 🔍 3. Moteur des Prétendants GOTY (API IGDB)

Tout au long de l'année, l'onglet TGA interroge notre proxy sécurisé `/api/games` avec les filtres suivants :

```text
fields name, cover.image_id, aggregated_rating, aggregated_rating_count, first_release_date, genres.name, platforms.abbreviation, summary;
where first_release_date >= [1er Janvier de l'année en cours]
  & first_release_date <= [Date du jour]
  & aggregated_rating >= 82
  & aggregated_rating_count >= 5
  & category = (0, 8, 9);
sort aggregated_rating desc;
limit 30;
```

### Règle d'éligibilité :
- `category = (0, 8, 9)` : Jeux originaux (`0`), Remakes (`8`) et Remasters majeurs (`9`).
- `aggregated_rating_count >= 5` : Élimine les faux positifs (jeux confidentiels ayant une seule note à 100).
- Le joueur peut marquer son favori de l'année parmi cette sélection avant même l'annonce officielle des 6 nommés.

---

## 🤖 4. Pipeline d'Ingestion Automatisé des Nominés Officiels

Lors de l'annonce officielle des nominations (mi-novembre), un script TypeScript dédié `scripts/sync-tga.ts` orchestre l'extraction et l'enrichissement.

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Développeur / CI (GitHub Action)
    participant Scraper as Scraper Multi-Sources
    participant TGA as thegameawards.com (GraphQL)
    participant Wiki as Wikipedia API (MediaWiki)
    participant IGDB as API IGDB (Proxy Twitch)
    participant File as src/data/tga-nominees.json

    Dev->>Scraper: Lance 'npm run sync-tga'
    Scraper->>TGA: Tentative récupération GraphQL / Next.js __NEXT_DATA__
    alt TGA accessible
        TGA-->>Scraper: Catégories & Titres des jeux
    else TGA inaccessible ou bloqué Cloudflare
        Scraper->>Wiki: Requête API MediaWiki (page The_Game_Awards_YYYY)
        Wiki-->>Scraper: Tableau HTML des catégories & nommés
    end

    loop Pour chaque jeu nommé
        Scraper->>IGDB: Recherche exacte ou floue par titre (search "{titre}")
        IGDB-->>Scraper: igdbId, cover.image_id HD, releaseYear
    end

    Scraper->>File: Génération du JSON structuré & validé
    File-->>Dev: Rapport de matching (ex. 32 catégories, 100% résolu)
```

### 1. Source Principale : `thegameawards.com`
- Interrogation de l'endpoint GraphQL interne `https://api.thegameawards.com/graphql` ou extraction des props initiales Next.js (`__NEXT_DATA__`).
- Extraction des catégories (`slug`, `name`, `description`) et des listes de nommés.

### 2. Source de Secours : Wikipedia MediaWiki REST API
- URL : `https://en.wikipedia.org/api/rest_v1/page/html/The_Game_Awards_2026`
- Avantages majeurs :
  - **100% public, gratuit, sans clé d'API.**
  - **Zéro blocage Cloudflare**, résilient aux surcharges du site officiel.
  - Mis à jour en temps réel (minute par minute) par les éditeurs de la communauté gaming pendant le stream.
  - Tableaux HTML standardisés `<table class="wikitable">` faciles à parser avec `cheerio` ou regex.

### 3. Réconciliation & Matching IGDB :
Pour chaque jeu extrait, le script :
1. Nettoie le titre (retrait des mentions d'éditeurs/studios entre parenthèses).
2. Interroge IGDB via l'endpoint de recherche :
   ```text
   fields id, name, cover.image_id, first_release_date;
   search "Nom du Jeu";
   limit 5;
   ```
3. Calcule un score de similarité textuelle (Levenshtein / Dice coefficient).
4. Construit l'objet conforme au contrat StageCleared :
   ```json
   {
     "igdbId": 250616,
     "title": "Astro Bot",
     "coverUrl": "https://images.igdb.com/igdb/image/upload/t_cover_big/co8b3r.jpg",
     "releaseYear": 2024
   }
   ```

---

## 🛠️ 5. Intégration dans la PWA & Distribution

1. **Option Statique (Build-time) :** Le script met à jour `src/data/tga-nominees.json`, validé en local puis déployé via Vercel.
2. **Option Dynamique (Edge Cache) :** Mise à disposition d'un endpoint Vercel `/api/tga` avec en-tête `Cache-Control: s-maxage=86400, stale-while-revalidate` pour servir le JSON à chaud sans nécessiter de recompilation complète de l'application cliente.

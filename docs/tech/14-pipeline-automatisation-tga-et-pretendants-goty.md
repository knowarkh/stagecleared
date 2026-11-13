# Fiche Culture Tech 14 : Pipeline d'Automatisation TGA, Ingestion des Nominés & Radar Prétendants GOTY 🏆🤖

## 🎯 1. Contexte & Problématique Métier
La cérémonie annuelle de **The Game Awards (TGA)** est le pic d'audience et d'engagement viral le plus intense de l'industrie du jeu vidéo (plus de 150 millions de spectateurs en direct). Pour un tracker de jeux vidéo comme **StageCleared**, cet événement constitue un vecteur d'acquisition et de rétention d'une puissance exceptionnelle.

Cependant, la gestion classique des Game Awards pose **trois défis techniques majeurs** :
1. **L'écueil de la saisonnalité :** Un onglet TGA basé uniquement sur les 6 nominés officiels est "mort" 10 mois sur 12 (de janvier à mi-novembre).
2. **Le goulot d'étranglement de l'actualisation le soir de l'annonce :** Saisir à la main 30 catégories et plus de 120 jeux nommés (avec recherche d'identifiants IGDB et jaquettes HD) est une tâche chronophage et source d'erreurs en plein pic de buzz.
3. **Le risque de blacklisting et de panne réseau :** Scraper en direct le site officiel le soir de l'événement expose l'infrastructure aux anti-bots (Cloudflare Turnstile / reCAPTCHA) ou à des crashs de serveurs sous la charge.

Pour relever ces défis, nous avons conçu une architecture combinant **un cycle de vie temporel à 3 temps**, un **radar de prétendants en temps réel**, et un **pipeline d'ingestion automatisé multi-sources résilient**.

---

## 📅 2. Le Cycle de Vie Annuel de l'Onglet TGA

L'application adapte dynamiquement son expérience en fonction de la période de l'année :

```mermaid
flowchart TD
    A["Janvier ➔ Mi-Novembre<br/><b>Mode 'Prétendants GOTY'</b>"] -->|"Mi-Novembre (Annonce officielle)"| B["Mi-Novembre ➔ Soirée TGA<br/><b>Mode 'Grille Officielle & Pronostics'</b>"]
    B -->|"Soirée de Cérémonie"| C["Soirée & Post-Événement<br/><b>Mode 'Palmarès en Direct'</b>"]

    subgraph A_Detail ["1. Radar Prétendants Temps Réel"]
        A1["Requête IGDB temps réel (note presse ≥ 82)"]
        A2["Vote anticipé du joueur ('Mon GOTY de cœur')"]
        A3["Comparaison automatique du Delta (Δ) critique"]
    end
    A -.-> A_Detail

    subgraph B_Detail ["2. Grille Officielle & Pronostics"]
        B1["Catégories officielles et nominés résolus"]
        B2["Double vote : Coup de Cœur + Pronostic Vainqueur"]
        B3["Export HD Canvas Retina (9:16 Story / 1:1 Post)"]
    end
    B -.-> B_Detail

    subgraph C_Detail ["3. Palmarès en Direct"]
        C1["Badges dorés pour les lauréats officiels"]
        C2["Calcul instantané du taux de précision (%)"]
        C3["Filigrane et carte bilan certifiée"]
    end
    C -.-> C_Detail
```

- **Janvier à Mi-Novembre :** L'onglet met en vedette la course au GOTY de l'année en cours avec les jeux les plus acclamés par la critique mondiale.
- **Mi-Novembre à Mi-Décembre :** Dès la révélation officielle, l'onglet bascule sur la grille de vote interactive. L'utilisateur peut toutefois revenir au radar des prétendants en un clic grâce au sélecteur de sous-vues.
- **Soir de Cérémonie & Après :** Le mode Cérémonie révèle les vainqueurs et calcule le score de voyance ludique du joueur.

---

## ⚖️ 3. Arbitrage d'Architecture : Pourquoi l'Approche Hybride ?

| Approche évaluée | Fonctionnement | Avantages | Inconvénients majeurs |
| :--- | :--- | :--- | :--- |
| **1. Scraping Runtime à la volée** | Le client appelle `/api/tga` qui scrape le web à chaque chargement de page. | Données à la seconde près sans script CLI. | 🔴 Temps de chargement lent (2 à 5 s), risque critique de bannissement IP par Cloudflare lors des pics de trafic, vulnérabilité totale aux pannes. |
| **2. Purement Manuel Statique** | Le développeur édite manuellement un JSON lors des nominations. | Zéro dépendance réseau côté utilisateur. | 🔴 Énorme pénibilité (30 catégories, 120+ jaquettes à chercher), risque d'incohérences de titres. |
| **3. Hybride Build-time + Live Feed (Retenue)** | **Live Feed IGDB** pour les Prétendants + **Script CLI d'Ingestion** (`scripts/sync-tga.ts`) pour la grille officielle. | 🟢 **Le meilleur des deux mondes** : Radar 100% vivant toute l'année, grille officielle ultra-rapide (< 10 ms), 100% offline-ready dans la PWA, contrôle qualité préalable. | Nécessite le lancement d'un script CLI (`npm run sync:tga`) au moment des nominations. |

---

## 📡 4. Pipeline Multi-Sources Résilient (`scripts/sync-tga.ts`)

Pour extraire les nominés sans risque de blocage anti-bot, nous exploitons une source méconnue mais exceptionnellement robuste : l'**API REST MediaWiki de Wikipédia**.

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Développeur / CI
    participant Script as scripts/sync-tga.ts
    participant Wiki as Wikipedia REST API
    participant IGDB as Proxy Twitch / IGDB v4
    participant File as src/data/tga-nominees.json

    Dev->>Script: npm run sync:tga --year=2026
    Script->>Wiki: GET /page/html/The_Game_Awards_2026
    Note over Wiki: HTML propre, zéro Cloudflare, <br/>mis à jour en temps réel par la communauté
    Wiki-->>Script: Tables HTML standardisées (.wikitable)
    
    loop Pour chaque jeu extrait (titre brut)
        Script->>IGDB: Recherche floue + Dice Coefficient
        IGDB-->>Script: igdbId, cover HD Retina, releaseYear
    end

    Script->>File: Écriture atomique du JSON validé
    File-->>Dev: Rapport d'ingestion (30 catégories, 89-100% résolu)
```

### Pourquoi l'API MediaWiki Wikipédia est-elle la source idéale ?
1. **Zéro barrière anti-bot :** Contrairement aux sites de médias ou au portail officiel protégés par Cloudflare Turnstile, l'API MediaWiki (`https://en.wikipedia.org/api/rest_v1/page/html/...`) est 100% publique, sans clé requise et conçue pour les outils automatisés (en fournissant un `User-Agent` descriptif).
2. **Réactivité communautaire :** Pendant le livestream officiel des Game Awards, des dizaines d'éditeurs chevronnés mettent à jour la page minute par minute.
3. **Structure HTML standardisée :** Les catégories sont encapsulées dans des tables `<table class="wikitable">` où chaque cellule `<td>` contient le lauréat en gras avec l'obèle (`‡`) et les autres nommés dans une liste à puces `<ul><li>`.

---

## 🔍 5. Algorithme de Réconciliation & Fuzzy Matching IGDB

Les titres de jeux extraits du web comportent fréquemment des mentions parasites :
- `"Silent Hill 2 (2024 video game)"` au lieu de `"Silent Hill 2"`
- `"Astro Bot – Team Asobi / Sony Interactive"` au lieu de `"Astro Bot"`
- `"Metaphor: ReFantazio"` vs `"Metaphor ReFantazio"`

Pour automatiser la réconciliation sans intervention manuelle, le script applique une chaîne de normalisation en 3 étapes :

### Étape 1 : Nettoyage regex
```ts
function cleanExtractedTitle(rawTitle: string): string {
  return rawTitle
    .replace(/<[^>]+>/g, '') // Supprime les balises HTML
    .replace(/\s*–\s*.*$/, '') // Supprime studio/éditeur après tiret cadratin
    .replace(/\s*-\s*.*$/, '') // Supprime studio/éditeur après tiret classique
    .replace(/\s*\([^)]*video game[^)]*\)/i, '') // Supprime suffixes Wikipédia
    .replace(/\s*\([^)]*remake[^)]*\)/i, '')
    .trim();
}
```

### Étape 2 : Coefficient de Sørensen-Dice, Pondération Temporelle & Désambiguïsation
Pour départager les résultats retournés par la recherche textuelle IGDB (souvent polluée par des remakes, des DLCs ou des déclinaisons), nous combinons le coefficient de Dice avec une triple pondération :

$$s = \frac{2 |X \cap Y|}{|X| + |Y|} + \text{Bonus}_{\text{Titre}} + \text{Bonus}_{\text{Année}}$$

1. **Similarité textuelle (Dice) :** Analyse des bigrammes de caractères pour tolérer les variations mineures de ponctuation.
2. **Priorité au titre exact ($+0.8$) :** Si le nom retourné par IGDB correspond exactement au titre recherché (ex: `Super Smash Bros. Ultimate`), un bonus décisif évite de sélectionner un pack de DLC sorti plus tard (ex: `Challenger Pack 2`).
3. **Pondération par l'année cible :**
   - Année exacte ($N$) : $+0.6$
   - Année adjacente ($N \pm 1$) : $+0.35$
   - Éloignement critique ($|N - \text{GameYear}| > 4$) : $-0.6$ (élimine le piège des remakes, ex: sélectionner le Resident Evil 2 de 2019 et non le jeu original PS1 de 1998).

### Étape 3 : Gestion Spécifique de la "Meilleure Performance d'Acteur"
Dans la catégorie *Best Performance*, la structure HTML de Wikipédia imbrique le lauréat et les nommés sous la forme `Acteur as Rôle – Titre du Jeu` (ex: `Jennifer English as Maelle – Clair Obscur: Expedition 33`).
- **Extraction complète :** Un parser dédié extrait l'acteur, le rôle et le jeu sans tronquer après le tiret cadratin (`–`).
- **Recherche de la jaquette par le nom du jeu :** Pour interroger IGDB, le script extrait automatiquement la sous-chaîne après `–`, récupère la jaquette HD du jeu en question, et l'associe à l'acteur.
- **Rendu double-ligne :** L'UI affiche l'acteur et son rôle en titre principal gras, et le nom du jeu en sous-titre ambré, avec raccourci vers la fiche détaillée et ajout en ludothèque.

### Étape 3 : Respect des quotas d'API
L'API IGDB impose une limite stricte de **4 requêtes par seconde** en authentification Twitch OAuth. Le script insère systématiquement une temporisation de 260 ms entre chaque requête de réconciliation pour garantir une ingestion 100% stable sans HTTP 429 (*Too Many Requests*).

---

## 🌟 6. Le Radar des Prétendants GOTY & Gestion Multi-Éditions

### A. Requête IGDB APICalypse Optimisée
Tout au long de l'année, notre proxy sécurisé [`api/games.ts`](file:///home/admin/PERSO/stagecleared/api/games.ts) expose le type `type=pretenders` qui exécute la requête APICalypse suivante :

```text
fields id, name, cover.image_id, cover.url, first_release_date,
       aggregated_rating, total_rating, aggregated_rating_count, genres.name, platforms.name, summary;
where first_release_date >= [1er Janvier 00:00:00 UTC]
  & first_release_date <= [Timestamp Actuel]
  & (aggregated_rating >= 80 | total_rating >= 80)
  & cover != null;
sort aggregated_rating desc;
limit 30;
```

> [!NOTE]
> **Piège évité sur APICalypse IGDB v4 :** La clause `category = (0, 8, 9)` initialement envisagée bloque silencieusement les résultats sur certains endpoints IGDB car les parenthèses d'ensemble numérique provoquent une erreur d'évaluation côté backend Twitch. Le filtrage s'appuie désormais sur la combinaison robuste des notes presse (`aggregated_rating`) et globales (`total_rating`) avec présence obligatoire d'une jaquette (`cover != null`).

### B. Archives Multi-Éditions & Dictionnaire Bilingue
Pour permettre la consultation et le vote rétrospectif sur les cérémonies passées :
1. **Dépôt Multi-Annuel (`src/data/tga/{year}.json`) :** Les éditions 2024, 2025 et 2026 sont isolées dans des fichiers JSON dédiés exportés par un registre central [`src/data/tga/index.ts`](file:///home/admin/PERSO/stagecleared/src/data/tga/index.ts) (`AVAILABLE_TGA_YEARS = [2026, 2025, 2024]`).
2. **Localisation des Catégories (`src/lib/tga-constants.ts`) :** Les 30+ catégories officielles (Best Game Direction, Best Narrative, Best Indie...) disposent d'un dictionnaire français complet avec description pédagogique, tout en assurant un repli dynamique en anglais.
3. **Intégration de la Ludothèque Personnelle (`isGotyCandidate`) :**
   - L'utilisateur peut marquer n'importe quel jeu de sa bibliothèque comme "Candidat GOTY" (étoile dorée).
   - Un onglet dédié "Mes Candidats GOTY" regroupe cette shortlist personnelle.
   - Les jeux nominés officiellement qui figurent dans les coups de cœur du joueur reçoivent un badge "⭐ Mon GOTY".
   - Une section dédiée **"Mes Oubliés des TGA"** (Snubbed) valorise les chefs-d'œuvre personnels du joueur ignorés par le jury de la cérémonie.

---

## 🔒 7. Intégration Local-First & Invariants DevSecOps

1. **Persistance Souveraine du Vote Anticipé :**
   Lorsque le joueur sélectionne son prétendant favori ("Mon GOTY de cœur"), ce choix est stocké dans la table IndexedDB `predictions` sous la clé composite `['goty-pretender', 2026]`. Aucun compte distant ni identifiant cloud n'est requis.
2. **Double Jauge & Delta Critique Instantané :**
   Grâce au hook `useUserGames()`, l'interface compare immédiatement la note personnelle attribuée par le joueur avec la note presse du prétendant ($\Delta = \text{Note Joueur} - \text{Note Presse}$), mettant en lumière ses coups de cœur marginaux (+10) ou ses déceptions critiques (-10).
3. **Étanchéité des Secrets :**
   Les clés privées `TWITCH_CLIENT_ID` et `TWITCH_CLIENT_SECRET` ne sont jamais compilées dans le bundle client Vite. Le script CLI les lit depuis le fichier `.env.local` du poste développeur, et l'application en production interroge le reverse-proxy Vercel Serverless.

---

## 🚀 8. Commandes Utiles

```bash
# Ingestion des nominés en mode simulation (sans écriture de fichier)
npm run sync:tga -- --dry-run

# Ingestion et réconciliation complète pour l'édition courante
npm run sync:tga

# Ingestion ciblée sur une année spécifique
npm run sync:tga -- --year=2024
```

---

## ⏰ 9. Automatisation Planifiée via GitHub Actions Cron (`.github/workflows/sync-tga.yml`)

Pour garantir une actualisation sans intervention humaine pendant la période critique des Game Awards :
1. **Période active (15 novembre au 15 décembre) :**
   Un workflow GitHub Actions s'exécute automatiquement tous les jours à 03h00 UTC :
   - `0 3 15-30 11 *` (du 15 au 30 novembre).
   - `0 3 1-15 12 *` (du 1er au 15 décembre).
2. **Exécution & Push Git :**
   Le runner GitHub Actions installe l'environnement Node.js, lance `npm run sync:tga` avec les secrets `TWITCH_CLIENT_ID` et `TWITCH_CLIENT_SECRET`. Si de nouveaux nominés ou les lauréats de la soirée sont détectés dans `src/data/tga/`, le bot committe et pousse les modifications sur Git.
3. **Déploiement Continu Automatique :**
   Vercel détecte le commit sur le dépôt et déclenche instantanément un nouveau build de production, mettant à jour la PWA en moins de 40 secondes, sans qu'aucune base de données distante ne soit requise.
4. **Déclenchement Manuel (`workflow_dispatch`) :**
   L'administrateur peut également forcer la synchronisation en 1 clic depuis l'interface GitHub Actions (par exemple en direct le soir de la cérémonie).

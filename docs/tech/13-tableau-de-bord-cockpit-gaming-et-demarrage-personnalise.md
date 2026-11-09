# Fiche Tech 13 : Tableau de Bord Cockpit Gaming & Démarrage Personnalisé 🚀🎮

## 🎯 Problématique Métier & Ergonomie
Avant cette évolution, l'utilisateur arrivait systématiquement sur la vue linéaire de sa **Ludothèque** lors de l'ouverture de l'application.

Si ce comportement convenait à la consultation du catalogue, il présentait deux limites :
1. **Absence de hiérarchisation quotidienne :** Le joueur devait chercher manuellement dans sa collection le jeu qu'il est en train de parcourir pour mettre à jour ses heures.
2. **Effet « catalogue statique » :** L'application manquait d'un sentiment d'accueil chaleureux (« Cockpit Gaming ») synthétisant ses parties actives, ses attentes imminentes et sa progression annuelle.

---

## 🏛️ Invariants d'Architecture (Local-First & Zéro Latence)

Le Tableau de Bord respecte scrupuleusement les règles d'or de StageCleared :
- **0 ms de latence réseau :** Toutes les données agrégées proviennent exclusivement d'**IndexedDB** via **Dexie.js**.
- **Réactivité totale avec `dexie-react-hooks` (`useLiveQuery`) :**
  - Modifier un statut de jeu, ajouter une heure ou modifier une note met à jour le cockpit instantanément sans aucun rechargement ni état asynchrone complexe.
- **Zéro appel serveur superflu :** Les prochaines sorties affichées proviennent exclusivement de la **Wishlist personnelle** de l'utilisateur (`status === 'wishlist'`), préservant les quotas de l'API IGDB et l'intimité du joueur.

---

## 🧩 Les Composants Clés du Cockpit

### 🔍 Grand Bouton de Recherche Épuré (Hero Trigger)
- Hauteur compacte et moderne (`py-3 sm:py-3.5 px-4 sm:px-5 rounded-2xl`) agissant comme une barre de commande centrale.
- Titre sobre et direct : *« Rechercher un titre »*.
- **Animation originale Sonar Radar :**
  - Anneau d'onde sonar en arrière-plan (`group-hover:scale-125`).
  - Balayage lumineux Shimmer traversant l'icône de recherche.
  - Loupe gaming inclinée à -12° avec zoom dynamique.
  - Raccourci clavier `⌘K` / `Ctrl+K` et flèche animée vers la droite.

### 1. Module « En ce moment » (Now Playing Centré)
- Répertorie les jeux en statut `playing`.
- **Alignement centré & Équilibrage :**
  - Si l'utilisateur n'a qu'une seule partie en cours (cas fréquent), la carte est centrée horizontalement avec un gabarit généreux (`max-w-lg`) pour éviter l'effet d'espace vide asymétrique.
  - Si plusieurs jeux sont en cours, ils s'alignent et s'équilibrent au centre (`flex flex-wrap justify-center`).
- Affiche la jaquette HD, la plateforme, le temps de jeu cumulé et la note si renseignée.
- **Micro-interactions rapides :**
  - Bouton direct `+1 h` avec retour haptique et toast discret.
  - **Action rapide « Terminé 🏆 » :** Ouvre la micro-modale fluide `QuickCompleteModal` pour attribuer sa note centésimale (avec jauge et delta critique), ajuster ses heures finales, choisir son statut GOTY, et clore la partie en 1 clic.
- **État vide prévenant :** Si aucune partie n'est en cours, conteneur centré proposant un accès au Backlog ou à la Recherche.

### 2. Historique & Suggestions Top Metascore (Modal IGDB)
- Mémorisation locale (`localStorage: stagecleared-recent-searches-v1`, jusqu'à 6 requêtes sans aucun tracking distant).
- À l'ouverture de la modale quand le champ est vide, affichage sous forme de tags cliquables avec bouton de suppression individuel ou global.
- **Suggestions Top Metascore (Presse Internationale) :** 5 propositions issues des jeux les mieux notés de l'histoire (*Zelda: Ocarina of Time (99), Tony Hawk's Pro Skater 2 (98), GTA IV (98), Soulcalibur (98), Super Mario Galaxy (97)*), également reportées dans le placeholder de l'input.

### 2. Module « Mon Radar Wishlist » (Prochaines sorties de souhaits)
- Filtre les jeux en statut `wishlist` disposant d'une date de sortie future (`releaseDateUnix` ou `releaseDateText`).
- **Jeu Vedette :** Le lancement le plus proche bénéficie d'une carte vedette avec le compte à rebours dynamique (`getReleaseCountdown`).
- **Suivants imminents :** Liste condensée des 2 sorties suivantes.
- **État vide :** Invite à explorer le Radar général si la Wishlist ne contient aucune sortie datée.

### 3. Module « Progression & Bilan Annuel »
- Synthèse des accomplissements de l'année civile en cours (`useCompletedGamesForYear`) : jeux terminés, heures totales, note moyenne.
- Compteurs de collection globale (taille totale, Backlog, Wishlist).
- **Accès direct en 1 clic au Bilan Game Wrapped**.

---

## ⚙️ Personnalisation de l'Écran de Démarrage

Pour satisfaire à la fois les joueurs souhaitant un cockpit d'accueil et les puristes préférant un accès immédiat au catalogue complet :
- Nouveau réglage dans `AppSettings` :
  ```typescript
  export type DefaultStartView = 'home' | 'library';
  ```
- Sélecteur segmenté dans l'onglet **Paramètres > Préférences** permettant de choisir la vue d'ouverture par défaut.
- Mémorisation locale dans `stagecleared-settings-v1`.

---

## 📱 Navigation & Bottom Dock Mobile

- Le dock mobile s'articule désormais autour de **5 onglets ergonomiques** :
  1. 🏠 **Accueil** (`home`)
  2. 🎮 **Ludothèque** (`library`, avec badge du total de jeux)
  3. 🧭 **Radar** (`radar`)
  4. 🏆 **TGA 2026** (`tga`)
  5. ✨ **Wrapped** (`wrapped`)
- Sur Desktop, la barre supérieure intègre l'onglet **Accueil** en tête de navigation avec mise en valeur de la couleur primaire active.

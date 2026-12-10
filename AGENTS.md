# Directives & Standards pour Agents IA : StageCleared 🎮

> **Classification Écosystème ArkhWorks :** Projet **destiné à être public** (`stagecleared.arkhworks.com`, référencé sur `arkhworks.com` et `status.arkhworks.com`, SEO ouvert, formulaire Web3Forms sans donnée personnelle dans le code, passage du dépôt GitHub en Public à la MEP v1).

Ce document définit les règles, conventions et invariants d'architecture que tout agent d'assistance ou de développement automatisé doit scrupuleusement respecter sur le projet **StageCleared**.

---

## 🏛️ 1. Invariants d'Architecture (Règles d'Or)

1. **Local-First & Zéro-Cloud Database :**
   - Toutes les données utilisateur (jeux, statuts, notes, pronostics, préférences) doivent résider exclusivement dans **IndexedDB** via l'ORM client **Dexie.js**.
   - Aucun compte utilisateur n'est requis. Aucune base de données cloud (PostgreSQL, Firebase, Supabase) ne doit être introduite pour stocker les profils ou les bibliothèques.
   - Les données restent la propriété absolue de l'utilisateur sur son appareil.

2. **Étanchéité des Secrets & Proxy IGDB :**
   - Le catalogue de jeux vidéo provient de l'API IGDB via Twitch OAuth.
   - **INTERDICTION FORMELLE** d'embarquer les identifiants `TWITCH_CLIENT_ID` ou `TWITCH_CLIENT_SECRET` dans le bundle client Vite (aucun préfixe `VITE_` sur ces secrets).
   - Tout appel vers IGDB doit transiter par la Serverless Function Vercel `/api/games` agissant en tant que reverse-proxy sécurisé avec mise en cache mémoire/en-têtes HTTP.

3. **Échelle Centésimale & Double Jauge :**
   - La notation des jeux par l'utilisateur se fait obligatoirement sur une échelle de **0 à 100** (nombres entiers).
   - Les calculs de divergence critique ($\Delta = \text{Note Joueur} - \text{Note Presse IGDB}$) doivent être systématiquement appliqués (+10 = Coup de cœur marginal, -10 = Désillusion, $|\Delta| \le 5$ = Alignement parfait).

4. **Exports Visuels Côté Client :**
   - La génération des cartes de partage social (Bilan "Game Wrapped", Top 10 GOTY, Grille TGA) doit être effectuée **à 100% côté client** via `html-to-image` / Canvas HTML5.
   - Zéro dépendance à un moteur de rendu serveur ou Chromium headless (Puppeteer).

---

## 💻 2. Standards de Code & Bonnes Pratiques

- **TypeScript Strict :** Typage strict obligatoire sur l'intégralité du projet. Zéro `any`. Tout modèle externe (IGDB, Dexie, Canvas) doit faire l'objet d'une interface ou d'un type explicite.
- **React 19 & Hooks :**
  - Utiliser `dexie-react-hooks` (`useLiveQuery`) pour une réactivité automatique de l'interface lors des mutations de la base locale.
  - Privilégier des composants fonctionnels découplés, clairs et modulaires.
- **Styling :**
  - Utiliser Tailwind CSS avec le design system shadcn/ui.
  - Palette sombre "Gaming Premium" basée sur des variables CSS cohérentes et le mode sombre par défaut.
- **Ergonomie Mobile & PWA :**
  - Concevoir en priorité pour un usage smartphone à une main.
  - Respecter les `safe-area-inset-*` pour l'évitement du notch et de la barre de navigation système.
  - Prise en charge des retours haptiques (`navigator.vibrate`) sur les actions clés (sélection de note, validation de vote).

---

## 📦 3. Commandes Usuelles

```bash
# Lancement de l'environnement de développement
npm run dev

# Vérification du typage et build de production
npm run build

# Analyse statique et qualité du code
npm run lint

# Prévisualisation du bundle de production
npm run preview
```

---

## 📝 4. Conventions de Commit (Conventional Commits)

Chaque commit doit respecter le formalisme :
`<type>(<scope>): <description en français ou anglais clair>`

Exemples :
- `feat(db): mise en place du schéma Dexie.js pour UserGame et TgaPrediction`
- `feat(rating): implémentation de la double jauge et du calcul du delta critique`
- `fix(pwa): correction du scope dans le manifest pour stagecleared.arkhworks.com`
- `docs(tech): ajout de la fiche 01 sur l'architecture Local-First`


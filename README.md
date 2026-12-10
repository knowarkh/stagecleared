# StageCleared 🎮🏆

> **Le tracker ludique Local-First nouvelle génération : Cockpit de suivi, Ludothèque sur 100, Radar de sorties IGDB, Bilan Annuel & The Game Awards.**  
> Répertoriez votre ludothèque, comparez vos notes à la presse internationale avec la double jauge critique, anticipez les sorties majeures et exportez vos rétrospectives en haute résolution — sans compte utilisateur ni base cloud.

[![Version](https://img.shields.io/badge/Version-1.0.0--beta.4-amber?style=flat-square)](package.json)
[![CI](https://github.com/knowarkh/stagecleared/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/knowarkh/stagecleared/actions/workflows/ci.yml)
[![React 19](https://img.shields.io/badge/React-19-blue?style=flat-square&logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Dexie.js](https://img.shields.io/badge/Dexie.js-IndexedDB%20Local--First-emerald?style=flat-square)](https://dexie.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38bdf8?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-Base%20UI-black?style=flat-square)](https://ui.shadcn.com/)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline%20First-purple?style=flat-square)](https://web.dev/progressive-web-apps/)
[![Vercel](https://img.shields.io/badge/Vercel-Serverless-black?style=flat-square&logo=vercel)](https://vercel.com/)
[![License: All Rights Reserved](https://img.shields.io/badge/License-Tous%20droits%20r%C3%A9serv%C3%A9s-red?style=flat-square)](LICENSE)

---

## ✨ Fonctionnalités Clés

### 💾 Architecture Local-First & Zéro Compte Requis
- **Souveraineté Totale des Données :** Aucune base de données cloud centralisée, aucun traceur tiers et aucune création de compte requise. Vos jeux, notes et pronostics résident exclusivement dans **IndexedDB** sur votre appareil via **Dexie.js** (`StageClearedLocalDB`).
- **Mode Hors-Ligne PWA :** Service Worker Workbox précachant le bundle applicatif et les polices locales, avec mise en cache *Stale-While-Revalidate* des jaquettes IGDB.
- **Sauvegarde & Restauration JSON :** Export (`stagecleared-backup-YYYY-MM-DD.json`) et réimport transactionnel en mode **Fusionner** ou **Écraser**.

### 🏠 Cockpit d’Accueil & Navigation Rapide
- **Suivi Actif en 1 Clic :** Liste des jeux *En cours* avec bouton `+1h` instantané et modale de complétion rapide (*Quick Complete*).
- **Aperçu Radar & KPIs Express :** Prochaines sorties issues de votre *Wishlist*, compteur de jeux finis sur l’année courante et état du *Backlog*.
- **Recherche Universelle (`⌘K` / `Ctrl+K`) :** Autocomplétion instantanée IGDB avec jaquettes HD et pré-remplissage de la plateforme favorite.

### 🎯 Notation Centésimale (0 à 100) & Double Jauge Critique
- **Barème Entier sur 100 :** Saisie tactile fluide avec retour haptique léger (`navigator.vibrate`), alignée sur les agrégateurs internationaux (IGDB / Metacritic / OpenCritic).
- **Double Jauge & Indice de Divergence ($\Delta = \text{Note Joueur} - \text{Note Presse}$) :**
  - **$\Delta > +10$ (Coup de Cœur Marginal) :** Valorise les titres que vous avez nettement plus appréciés que la presse.
  - **$\Delta < -10$ (La Désillusion) :** Met en évidence les jeux acclamés qui ne vous ont pas convaincu.
  - **$|\Delta| \le 5$ (Alignement Parfait) :** Accord avec le consensus critique.
- **Ludothèque Complète :** 6 statuts (*En cours, Terminé, 100 % / Platine, Backlog, Wishlist, Abandonné*), 8 modes de tri, filtres par plateforme / année / candidat GOTY, vue Grille ou Liste.

### 📡 Radar de Sorties & Compte à Rebours
- **Flux Chronologique IGDB (30 à 90 jours) :** Découverte des prochaines sorties triables par popularité d’attente (*Hypes*) ou par date, avec filtre par plateforme (PC, PS5, Nintendo Switch 2, Nintendo Switch, Xbox Series).
- **Mon Radar Perso :** Consolidation automatique de vos jeux en *Wishlist* avec badges de compte à rebours (*Aujourd’hui*, *Demain*, *J-X*, *Disponible*).

### 🏆 Module The Game Awards (2014–2026) & Podium GOTY
- **Archives Historiques (2014–2026) & Hall of Fame :** Exploration des palmarès officiels complets depuis 2014 et tableau d’honneur de tous les GOTY avec export social 16:9.
- **Radar des Prétendants & Pronostics Anticipés :** Avant l’annonce de novembre, votez en double slot (*❤️ Coup de Cœur Personnel* & *🏆 Pari du Jury*) sur les grandes catégories permanentes avec rapprochement automatique dès la révélation officielle.
- **Podium Top 3 GOTY Personnel :** Sélection de 1 à 3 jeux réorganisable par glisser-déposer et exportable en carte HD olympique (Or / Argent / Bronze).
- **Synchronisation Automatisée :** Pipeline [`scripts/sync-tga.ts`](scripts/sync-tga.ts) orchestré par GitHub Actions (`.github/workflows/sync-tga.yml`).
- **Modularité Rétrogaming :** Interrupteur dans les préférences permettant de masquer l’onglet TGA pour un usage 100 % tracker personnel / rétro.

### 📊 Bilan Annuel (« Game Wrapped »), Mode Stories & Export Visuel HD
- **Rétrospective Dynamique par Année :** Calcul automatique à partir de vos jeux terminés/platinés (total achevé, heures estimées, note moyenne, archétypes gamer, top genres, plateforme reine, jeu Totem, Désillusion, GOTY TGA et jeux en cours).
- **Mode Stories Interactif :** Navigation slide par slide plein écran retraçant votre année vidéoludique.
- **Export PNG Retina 100 % Client-Side (`html-to-image`, `pixelRatio: 2`) :**
  - **Story 9:16 (`540 × 960` → `1080 × 1920`) :** Top 5 centré.
  - **Post 1:1 (`540 × 540` → `1080 × 1080`) :** Top 3 épuré.
  - Ambiance *Obsidian Sombre* ou *Couleur Thème* avec halo flouté de votre #1, toggles de confidentialité et copie directe dans le presse-papier.

### 🎨 Personnalisation & Bilinguisme
- **Thèmes :** Modes *Sombre OLED*, *Clair* ou *Système*, combinés à **6 palettes de couleurs primaires** (*Indigo RPG, Cyber Matrix, Cobalt PlayStation, Ruby Arcade, Trophy Hunter, Synthwave Neon*).
- **Internationalisation (FR / EN / Système) :** Dictionnaire bilingue natif strictement typé sans dépendance externe.

---

## 🚀 Stack Technique

| Composant | Technologie | Rôle |
| :--- | :--- | :--- |
| **Framework Client** | React 19 + Vite 8 | Interface réactive et build optimisé. |
| **Langage** | TypeScript (Strict) | Typage strict intégral (`tsc -b`), zéro `any`. |
| **Base Locale** | Dexie.js + `dexie-react-hooks` | IndexedDB indexée et réactivité temps réel via `useLiveQuery`. |
| **Design System** | Tailwind CSS + shadcn/ui (`@base-ui/react`, Lucide) | Composants accessibles, thème sombre/clair et ergonomie mobile. |
| **Proxy Serverless** | Vercel Serverless (`/api/games`) | Authentification Twitch OAuth2, cache token mémoire & cache HTTP Edge. |
| **Export Graphique** | `html-to-image` | Capture DOM haute définition côté navigateur. |
| **PWA & Télémétrie** | `vite-plugin-pwa` (Workbox), Vercel Analytics & Speed Insights | Manifest, raccourcis applicatifs, support hors-ligne et mesures anonymes sans cookies. |

---

## 🏗️ Architecture & Topologie

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        Navigateur Client (PWA)                         │
│   React 19  •  Tailwind / shadcn/ui  •  i18n FR/EN  •  Export PNG 2x   │
└──────────────────┬─────────────────────────────────┬───────────────────┘
                   │                                 │
     (Lectures / Écritures locales)         (Recherches, Radar, Prétendants)
                   ▼                                 ▼
┌──────────────────────────────────────┐  ┌──────────────────────────────┐
│     IndexedDB (Dexie.js v2)          │  │ Serverless /api/games        │
│  - Table 'games' (UserGame)          │  │  - Auth Twitch OAuth2        │
│  - Table 'predictions' (TGA/Podium)  │  │  - Cache token & Edge HTTP   │
│  - Export / Import JSON local        │  │  - Zéro secret côté client   │
└──────────────────────────────────────┘  └──────────────┬───────────────┘
                                                         │
                                                         ▼
                                          ┌──────────────────────────────┐
                                          │      API IGDB v4 (Twitch)    │
                                          └──────────────────────────────┘
```

Pour approfondir chaque brique technique, consultez [l’index de la documentation technique](docs/README.md).

---

## 📊 Schéma de Données Local (Dexie.js)

```typescript
export interface UserGame {
  id?: number;                  // Clé primaire auto-incrémentée
  igdbId: number;               // Identifiant unique IGDB
  title: string;
  coverUrl: string;
  releaseYear: number;
  releaseDateUnix?: number;     // Timestamp prévisionnel (pivot du Radar)
  releaseDateText?: string;     // Ex: 'Novembre 2026', 'Q1 2027'
  status: 'playing' | 'completed' | 'mastered' | 'backlog' | 'wishlist' | 'dropped';
  rating: number;               // Entier de 0 à 100
  criticRating?: number;        // Note agrégée presse IGDB (0 à 100)
  platform: string;             // 'PC', 'PlayStation 5', 'Nintendo Switch 2', etc.
  hoursPlayed: number;
  completedAt?: string;         // Format YYYY-MM-DD (pivot du Game Wrapped)
  userReview?: string;
  genres?: string[];
  isGotyCandidate?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TgaPrediction {
  categorySlug: string;         // Ex: 'game-of-the-year', 'personal-goty-podium'
  year: number;                 // Ex: 2026
  predictedGameId?: number;     // Pari du jury
  favoriteGameId?: number;      // Coup de cœur personnel
  podiumGameIds?: [number | null, number | null, number | null];
  updatedAt: number;
}
```

---

## 🛠️ Démarrage Local

### 1. Prérequis
- [Node.js](https://nodejs.org/) v20+ ou v22+
- Une application développeur sur la [Console Twitch](https://dev.twitch.tv/console/apps) pour obtenir `TWITCH_CLIENT_ID` et `TWITCH_CLIENT_SECRET`.

### 2. Installation
```bash
git clone https://github.com/knowarkh/stagecleared.git
cd stagecleared
npm install
```

### 3. Variables d’Environnement
Copiez [`.env.example`](.env.example) vers `.env.local` :
```bash
cp .env.example .env.local
```

Renseignez vos clés dans `.env.local` :
```env
TWITCH_CLIENT_ID=votre_twitch_client_id
TWITCH_CLIENT_SECRET=votre_twitch_client_secret
VITE_APP_URL=http://localhost:5173
# Optionnel : clé publique Web3Forms pour le formulaire de contact privé
VITE_WEB3FORMS_ACCESS_KEY=
```

### 4. Commandes Utiles
```bash
npm run dev       # Serveur Vite + middleware local /api/games
npm run build     # Vérification TypeScript strict (tsc -b) + build PWA
npm run lint      # Analyse statique ESLint
npm run preview   # Prévisualisation du build de production avec /api/games
npm run sync:tga  # Synchronisation manuelle des nominés/lauréats TGA
```

---

## 🗺️ Roadmap

- [x] **Phase 0 :** Cadrage produit et architecture Local-First.
- [x] **Phase 1 :** Schéma IndexedDB (Dexie.js v2), hooks réactifs (`useLiveQuery`) et sauvegarde JSON transactionnelle.
- [x] **Phase 2 :** Proxy Serverless (`/api/games`), intégration Twitch/IGDB et autocomplétion des jaquettes HD.
- [x] **Phase 3 :** Cockpit d’accueil, Ludothèque complète, notation centésimale double jauge et indice $\Delta$.
- [x] **Phase 4 :** Radar de sorties IGDB (30–90 jours), filtres plateformes et Mon Radar Perso.
- [x] **Phase 5 :** Module The Game Awards, Game Wrapped et moteur d’export PNG Retina (`html-to-image`).
- [x] **Phase 6 :** Pipeline automatisé `sync-tga.ts` + GitHub Actions, archives TGA 2014–2026, Hall of Fame, Podium Top 3 GOTY, pronostics anticipés double-slot et modularité rétrogaming.
- [x] **Phase 7 :** Finitions ergonomie mobile, pertinence recherche IGDB, socle SEO/OpenGraph, migration de domaine Local-First (`?migrate=import`) et déploiement continu sur `stagecleared.arkhworks.com`.
- [ ] **Phase 8 :** Synchronisation Cloud souveraine optionnelle (Google Drive REST `drive.appdata` client-side & Web Share API).
- [ ] **Phase 9 :** Panthéon Rétro historique par année et génération de consoles.

---

## 🤝 Contact, Anomalies & Soutien

- **Formulaire de contact privé :** Accessible directement dans l’application via **Paramètres → À propos** (relais Web3Forms sans serveur, protégé par honeypot, contrôle de vélocité et temporisation locale).
- **Signaler un bug ou proposer une idée :** via GitHub Issues (modèles prêts dans `.github/ISSUE_TEMPLATE/`, activés dans l’interface via `FEATURE_FLAGS.publicRepoLinks` au passage en dépôt public).
- **Soutenir le projet :** carte Ko-fi pilotée par `FEATURE_FLAGS.kofiEnabled` *(activée dès l’ouverture de la page Ko-fi)*.

---

## 📄 Propriété Intellectuelle

**Pas de licence libre (Tous droits réservés) — © 2026 ArkhWorks.**  
Ce dépôt est publié à code source visible à des fins de transparence et d’audit de confidentialité. Aucune licence open-source n’est accordée : consultez le fichier [LICENSE](LICENSE) pour le détail des usages autorisés et interdits.

# StageCleared 🎮🏆

> **Le tracker ludique nouvelle génération : Suivi de backlog, Radar de sorties, Bilan Annuel & Pronostics The Game Awards.**  
> Répertoriez votre ludothèque, notez vos jeux sur 100 avec double jauge critique, anticipez les sorties majeures et partagez vos rétrospectives et pronostics en haute résolution — le tout dans une architecture 100% Local-First, privée et sans compte requis.

[![React 19](https://img.shields.io/badge/React-19-blue?style=flat-square&logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Dexie.js](https://img.shields.io/badge/Dexie.js-IndexedDB%20Local--First-emerald?style=flat-square)](https://dexie.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38bdf8?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-Base%20Nova-black?style=flat-square)](https://ui.shadcn.com/)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline%20First-purple?style=flat-square)](https://web.dev/progressive-web-apps/)
[![Vercel](https://img.shields.io/badge/Vercel-Serverless%20Edge-black?style=flat-square&logo=vercel)](https://vercel.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-amber?style=flat-square)](LICENSE)

---

## ✨ Fonctionnalités Clés

### 💾 Architecture Local-First & Zéro Compte Requis
- **Souveraineté Totale des Données :** Aucune base de données cloud centralisée, aucun tracking intrusif, aucune création de compte obligatoire. Vos données de jeu vous appartiennent et résident directement sur votre appareil dans **IndexedDB** via **Dexie.js**.
- **Mode Hors-Ligne Instantané :** L'application fonctionne sans latence, même dans les transports ou en zone blanche, grâce à la mise en cache locale et au Service Worker PWA.
- **Sauvegarde & Restauration JSON :** Export et réimport en un clic de l'intégralité de votre bibliothèque sous format `stagecleared-backup.json`. Synchronisation optionnelle directe vers votre Google Drive personnel (côté client, zéro serveur intermédiaire).

### 🎯 Système de Notation Centésimale & Double Jauge (0 à 100)
- **Barème Entier sur 100 :** Fini le manque de granularité des notes sur 10 ou 5 étoiles. Le barème centésimal s'aligne fidèlement sur les standards internationaux des agrégateurs de presse (Metacritic, OpenCritic, IGDB).
- **Double Jauge Comparative :** Confrontation visuelle directe entre « Mon Avis » et le « Consensus Presse Internationale » (agrégat IGDB) sur la fiche de chaque jeu.
- **Indice de Divergence Critique ($\Delta$) :** Calcul automatique de l'écart $\Delta = \text{Note Joueur} - \text{Note Presse}$ :
  - **$\Delta > +10$ (Le Coup de Cœur Marginal) :** Valorise les pépites méconnues ou sous-notées par les grands médias que vous avez adorées.
  - **$\Delta < -10$ (La Désillusion / Le Regard Sévère) :** Met en exergue les blockbusters survendus par le marketing qui n'ont pas su vous convaincre.
  - **$|\Delta| \le 5$ (L'Alignement Parfait) :** Consacre votre accord total avec les critiques professionnels.

### 📡 Radar de Sorties & Hype Countdown
- **Flux Chronologique des Lancements (30 à 90 jours) :** Découverte des sorties prévues enrichies des métadonnées temporelles de l'API IGDB, triables par popularité d'attente (*hypes*) et par plateforme (PC, PS5, Xbox Series, Nintendo Switch, Steam Deck).
- **Mon Radar Perso :** Vue synthétique ordonnant automatiquement les jeux non encore parus ajoutés à votre *Wishlist* locale selon leur date précise ou leur fenêtre prévisionnelle (*Q1, Novembre, TBD*).
- **Compte à Rebours Dynamique :** Badges immersifs en temps réel (ex. *« Sortie dans 4 jours »*).

### 🏆 Module Événementiel The Game Awards & Élection du GOTY
- **Grille de Double Vote TGA :** Dès la mi-novembre, votez sur plus de 30 catégories officielles avec deux indicateurs distincts : *« Mon Favori de Cœur »* et *« Mon Pronostic du Vainqueur »*.
- **Mode Cérémonie en Direct :** Comparatif automatique en temps réel lors de l'annonce officielle des lauréats en décembre avec calcul de votre score de réussite (ex. *24/31 pronostics corrects*).
- **Élection du GOTY Personnel :** Composition de votre podium personnel (Top 1 à Top 10) pré-rempli intelligemment avec les titres les mieux notés de votre bibliothèque sortis durant l'année civile.

### 📊 Bilan Annuel Automatisé ("Game Wrapped")
- **Rétrospective Analytique Complète :** Synthèse instantanée générée à partir des titres terminés au cours de l'année : volume de jeux achevés, temps de jeu cumulé estimé, radar de répartition des genres (RPG, Action, Indé, etc.), plateforme reine et note moyenne attribuée.
- **Titre Totem de l'Année :** Mise en avant du jeu que vous avez défendu avec le plus d'enthousiasme envers et contre la critique (+$\Delta$ le plus élevé).

### 🎨 Moteur d'Export Visuel Partageable HD
- **Zéro Dépendance Serveur :** Moteur de capture DOM haute résolution basé sur `html-to-image` et HTML5 Canvas.
- **Formats Réseaux Sociaux :** Export instantané en PNG Retina aux ratios Story (9:16 pour Instagram / TikTok) et Post (1:1 / 16:9 pour Twitter/X et Discord) avec filigrane discret.

---

## 🚀 Stack Technique Officielle

| Composant | Technologie | Rôle & Justification |
|---|---|---|
| **Framework Client** | React 19 + Vite | Performances de compilation extrêmes, réactivité native et typage strict. |
| **Langage** | TypeScript (Mode Strict) | Zéro `any`, contrats de données explicites pour les tables locales et l'API IGDB. |
| **Base Locale (Local-First)** | Dexie.js (IndexedDB) | Persistance locale ultra-rapide, requêtes indexées, réactivité via `dexie-react-hooks`. |
| **Design System** | Tailwind CSS + shadcn/ui | Esthétique sombre « Gaming Premium », composants accessibles Radix UI / Base UI. |
| **Proxy Serverless** | Vercel Serverless Function (`/api/games`) | Masquage sécurisé des identifiants Twitch OAuth, renouvellement de token et mise en cache. |
| **Génération Graphique** | `html-to-image` / Canvas 2D | Rendu haute définition côté client sans coût de calcul serveur. |
| **PWA & Installation** | `vite-plugin-pwa` | Prêt pour installation sur smartphone et PC, gestion des safe areas et mode hors-ligne. |

---

## 🏗️ Architecture & Topologie Serverless

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Navigateur Client (PWA)                         │
│   React 19  •  shadcn/ui  •  Tailwind CSS  •  Export Canvas HD        │
└──────────────────┬─────────────────────────────────┬───────────────────┘
                   │                                 │
     (Lectures / Écritures locales)         (Recherches & Fiches IGDB)
                   ▼                                 ▼
┌──────────────────────────────────────┐  ┌──────────────────────────────┐
│        IndexedDB (Dexie.js)          │  │ Vercel Serverless /api/games │
│  - Table 'games' (UserGame)          │  │  - Auth OAuth Twitch         │
│  - Table 'predictions' (TGA)         │  │  - Cache mémoire & quotas    │
│  - Export / Import JSON local        │  │  - Masquage des secrets      │
└──────────────────────────────────────┘  └──────────────┬───────────────┘
                                                         │
                                                         ▼
                                          ┌──────────────────────────────┐
                                          │      API IGDB v4 (Twitch)    │
                                          └──────────────────────────────┘
```

---

## 📊 Schéma de Données Local (Dexie.js)

```typescript
export interface UserGame {
  id?: number;                  // Clé primaire auto-incrémentée
  igdbId: number;              // Identifiant unique IGDB
  title: string;
  coverUrl: string;
  releaseYear: number;
  releaseDateUnix?: number;    // Timestamp prévisionnel (pivot du Radar)
  releaseDateText?: string;    // Précision humaine (ex: 'Novembre 2026', 'Q1 2027')
  status: 'playing' | 'completed' | 'mastered' | 'backlog' | 'wishlist' | 'dropped';
  rating: number;              // Note entière de 0 à 100
  criticRating?: number;       // Note agrégée de la presse internationale (IGDB)
  platform: string;            // 'PC', 'PS5', 'Switch', 'Xbox Series', 'Steam Deck', etc.
  hoursPlayed: number;
  completedAt?: string;        // Format YYYY-MM-DD (pivot du Bilan Wrapped)
  userReview?: string;         // Micro-critique personnelle
  isGotyCandidate?: boolean;   // Présélection pour le podium annuel
}

export interface TgaPrediction {
  categorySlug: string;        // Ex: 'game-of-the-year', 'best-narrative'
  year: number;                // Ex: 2026
  predictedGameId: number;     // Pronostic du vainqueur officiel
  favoriteGameId: number;      // Choix de cœur personnel
}
```

---

## 🛠️ Démarrage Local

### 1. Prérequis
- [Node.js](https://nodejs.org/) v20+ ou v22+
- Un compte développeur [Twitch Console](https://dev.twitch.tv/console/apps) gratuit (pour générer votre `TWITCH_CLIENT_ID` et `TWITCH_CLIENT_SECRET`).

### 2. Cloner le Dépôt & Installer les Dépendances
```bash
git clone github-perso:knowarkh/stagecleared.git
cd stagecleared
npm install
```

### 3. Variables d'Environnement
Copiez le modèle `.env.example` vers `.env.local` :
```bash
cp .env.example .env.local
```

Renseignez vos clés Twitch dans `.env.local` :
```env
TWITCH_CLIENT_ID=votre_twitch_client_id
TWITCH_CLIENT_SECRET=votre_twitch_client_secret
VITE_APP_URL=http://localhost:5173
```

### 4. Lancer le Serveur de Développement
```bash
npm run dev
```

L'application est accessible sur [http://localhost:5173](http://localhost:5173).

---

## 🗺️ Roadmap de Développement

- [x] **Phase 0 :** Cadrage produit, architecture Local-First, maquettage des flux et documentation complète.
- [x] **Phase 1 :** Schéma IndexedDB (Dexie.js), typage TypeScript strict, hooks réactifs (`useLiveQuery`) et sauvegarde JSON.
- [x] **Phase 2 :** Proxy Serverless Vercel Edge (`/api/games`), intégration Twitch/IGDB et autocomplétion des jaquettes.
- [x] **Phase 3 :** Interface Watchlist, cycle de vie des statuts de jeu et slider centésimal à double jauge avec indice $\Delta$.
- [x] **Phase 4 :** Module Radar de Sorties chronologique (30-90 jours) avec filtres de plateformes et comptes à rebours.
- [x] **Phase 5 :** Module Pronostics The Game Awards, Bilan Annuel "Game Wrapped" et moteur d'export visuel HD (Stories / Posts).
- [ ] **Phase 6 :** Automatisation TGA, Ingestion des Nominés & Radar Dynamique des Prétendants GOTY (Pipeline de réconciliation IGDB, extraction multi-sources et cycle de vie annuel de l'onglet).
- [ ] **Phase 7 :** Finalisation PWA offline, configuration de domaine `stagecleared.com` et déploiement continu sur Vercel.
- [ ] **Phase 8 :** Synchronisation Cloud Souveraine (Google Drive API client-side, synchronisation multi-appareils & export via Web Share API).

---

## 📄 Licence

Ce projet est sous licence [MIT](LICENSE).

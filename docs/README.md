# Documentation Technique & Spécifications StageCleared 📚🎮

Bienvenue dans l'espace documentaire de **StageCleared**, le tracker ludique nouvelle génération (Backlog, Radar de sorties, Bilan Annuel & Pronostics The Game Awards).

Cet espace consigne l'ensemble des spécifications métier, des décisions d'architecture et de la base de connaissances techniques du projet.

---

## 🗂️ 1. Spécifications & Conception Métier

Les documents de cadrage stratégique et fonctionnel sont archivés dans ce dossier :

- 📄 **[Cahier des Charges - StageCleared PWA.pdf](./Cahier%20des%20Charges%20-%20StageCleared%20PWA.pdf)** : Spécifications complètes du produit, architecture Local-First, flux de données, modules Watchlist, Radar, TGA & Wrapped, et schéma Dexie.js.
- 🎯 **[Spécification - Système de Notation StageCleared.pdf](./Spécification%20-%20Système%20de%20Notation%20StageCleared.pdf)** : Définition du barème centésimal (0 à 100), rendu de la double jauge (Joueur vs Presse IGDB) et formule de l'Indice de Divergence Critique ($\Delta$).
- 📊 **[Benchmark Concurrentiel et Stratégie d'Acquisition.pdf](./Benchmark%20Concurrentiel%20et%20Stratégie%20d'Acquisition.pdf)** : Analyse comparative des concurrents (Backloggd, Stash, GG, GameTrack), positionnement océan bleu et leviers d'acquisition viraux à 0 € de budget marketing.
- 🌐 **[Guide Architecture DNS et Comptes Vercel.pdf](./Guide%20Architecture%20DNS%20et%20Comptes%20Vercel.pdf)** : Analyse d'isolation technique des sous-domaines, Same-Origin Policy (SOP), règles de sécurité des cookies et gestion mono-compte Vercel.
- 🛒 **[Guide Achat Domaine Vercel - stagecleared.com](./Guide%20Achat%20Domaine%20Vercel%20-%20stagecleared.com)** : Fiche décisionnelle pour la réservation du domaine racine sur Vercel Domains et checklist technique post-achat.
- 💎 **[Mémo Stratégique : Monétisation Future, Supporter Pass & Badge Donateur](./strategie-monetisation-supporter-pass-et-badge-donateur.md)** : Cadrage éthique Local-First, Sceau Mécène / Badge Donateur, packs cosmétiques artistiques et validation par clé cryptographique hors-ligne.
- 🏆 **[Spécification : Automatisation TGA, Ingestion des Nominés & Radar Prétendants GOTY](./spec-automatisation-tga-et-pretendants-goty.md)** : Pipeline d'extraction multi-sources (`thegameawards.com` / Wikipedia), réconciliation automatique IGDB et cycle de vie annuel de l'onglet TGA.

---

## 🛠️ 2. Fiches « Culture Tech » & Architecture (`docs/tech/`)

Ces fiches détaillent les concepts clés de notre stack, les compromis techniques (*trade-offs*) et les pièges évités au fur et à mesure du développement incrémental :

| N° | Fiche Technique | Thématique | Statut |
| :---: | :--- | :--- | :---: |
| **01** | [Architecture Local-First avec Dexie.js (IndexedDB réactif)](./tech/01-architecture-local-first-dexie.md) | Base de données locale | ✅ Terminé |
| **02** | [Proxy Serverless Vercel Edge & Sécurisation Token Twitch/IGDB](./tech/02-proxy-serverless-igdb-twitch.md) | Backend Serverless / Sécurité | ✅ Terminé |
| **03** | [Système de Notation Centésimale & Calcul du Delta Critique ($\Delta$)](./tech/03-systeme-notation-centesimale-double-jauge.md) | UX / Algorithme | ✅ Terminé |
| **04** | [Radar de Sorties & Calculateur de Compte à Rebours Hype](./tech/04-radar-sorties-hype-countdown.md) | Intégration API / UX | ✅ Terminé |
| **05** | [Moteur d'Export Visuel HD Canvas (9:16 & 1:1) sans Serveur](./tech/05-moteur-export-visuel-canvas-hd.md) | Partage Social / Canvas | ✅ Terminé |
| **06** | [PWA Offline-First, Web App Manifest & Service Worker](./tech/06-pwa-offline-first-web-app-manifest-et-service-worker.md) | PWA & Mobile | ✅ Terminé |
| **07** | [Ergonomie Mobile-First, Dock Flottant, Retours Haptiques & Restauration JSON](./tech/07-ergonomie-mobile-dock-haptique-et-restauration-json.md) | UX / Ergonomie & Souveraineté | ✅ Terminé |
| **08** | [Gouvernance des Dépendances & DevSecOps avec Dependabot](./tech/08-gouvernance-dependances-dependabot-devsecops.md) | Sécurité & CI/CD | ✅ Terminé |
| **09** | [Moteur de Thèmes Bivalent, Switch Joystick & Ergonomie Adaptative](./tech/09-theme-moteur-joystick-et-adaptabilite-claire-sombre.md) | Design System & Accessibilité | ✅ Terminé |
| **10** | [Micro-Interactions, Toasts Gaming & Ergonomie des Contrôles](./tech/10-micro-interactions-toasts-et-composants-tactiles.md) | Design System & Micro-Interactions | ✅ Terminé |
| **11** | [Barre d'Outils Tri, Filtres & Navigation Hybride](./tech/11-barre-outils-tri-filtres-et-navigation-ludotheque.md) | Ergonomie & Architecture Données | ✅ Terminé |
| **12** | [Performance Perçue, Skeletons Shimmer & Résilience UX](./tech/12-performance-percue-skeletons-et-resilience-ux.md) | Performance & Ergonomie | ✅ Terminé |
| **13** | [Tableau de Bord Cockpit Gaming & Démarrage Personnalisé](./tech/13-tableau-de-bord-cockpit-gaming-et-demarrage-personnalise.md) | Dashboard & Ergonomie | ✅ Terminé |
| **14** | [Pipeline d'Automatisation TGA, Ingestion des Nominés & Radar Prétendants GOTY](./tech/14-pipeline-automatisation-tga-et-pretendants-goty.md) | Automatisation & Ingestion | ✅ Terminé |
| **15** | Synchronisation Cloud Souveraine (Google Drive REST & Multi-Appareils) | Souveraineté & Cross-Device | ⏳ Prévu |
| **16** | [Système d'Internationalisation Bilingue (FR/EN) Type-Safe & Zéro-Dépendance](./tech/16-systeme-internationalisation-bilingue-fr-en.md) | i18n & Architecture Type-Safe | ✅ Terminé |
| **17** | [Hall of Fame GOTY, Désambiguïsation IGDB & Export Social HD (16:9)](./tech/17-hall-of-fame-goty-desambiguisation-igdb-et-export-social-hd.md) | TGA / IGDB & Partage Social | ✅ Terminé |
| **18** | [Podium Top 3 GOTY Personnel, Refonte Navigation TGA & Préservation des Titres](./tech/18-podium-top3-goty-ludotheque-et-refonte-navigation-tga.md) | TGA / Ergonomie & Export Personnel | ✅ Terminé |
| **19** | [Refonte Game Wrapped Dynamique, Centrage Story & Harmonie Visuelle Olympique](./tech/19-refonte-game-wrapped-dynamique-et-harmonie-podium.md) | Bilan Annuel & Partage Social | ✅ Terminé |
| **20** | [Pronostics Anticipés Option B (Double Slot), Radar Unifié & Modularité Rétrogaming](./tech/20-pronostics-anticipes-double-slot-radar-pretendants-et-retrogaming.md) | TGA / UX & Rétrogaming | ✅ Terminé |

